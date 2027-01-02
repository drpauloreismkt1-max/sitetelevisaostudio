<?php
/* =========================================================
   TELEVISÃO STUDIO — servidor do portal (PHP 8)
   Guarda o conteúdo do painel e entrega ao site.
   Os dados ficam na pasta "dados" em arquivos .php que não
   podem ser lidos pelo navegador.
   ========================================================= */
declare(strict_types=1);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

$D  = is_dir(dirname(__DIR__) . '/dados') ? dirname(__DIR__) . '/dados' : __DIR__ . '/dados'; // dados fora da pasta pública, quando existir
$UP = __DIR__ . '/uploads';
foreach ([$D, $UP] as $dir) {
  if (!is_dir($dir)) @mkdir($dir, 0755, true);
  if (!file_exists("$dir/index.html")) @file_put_contents("$dir/index.html", '');
}
if (!file_exists("$D/.htaccess")) @file_put_contents("$D/.htaccess", "Require all denied\n");

const AGENT_KEY_HASH = '13065a6d37194bbe2b3567ff93640ce42b335d3cba3fd21d7807eb3df758542f'; // chave dos agentes de IA (só o resumo fica aqui)
const BIG_MAX = 2147483648; // 2 GB por arquivo enviado em partes
const HEAD = "<?php http_response_code(404); exit; ?>\n";
const VID = ['video/mp4' => 'mp4', 'video/quicktime' => 'mov', 'video/webm' => 'webm', 'video/x-m4v' => 'm4v', 'video/3gpp' => '3gp'];
const IMG = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];

/* tira do texto que o agente mandou qualquer aviso de IA (o portal coloca o aviso uma única vez, no fim, depois das Fontes) */
function semAvisoIA(string $t): string {
  $t = preg_replace('/^[ \t]*[*_]*(texto|conte[uú]do|mat[eé]ria)[^\n]{0,120}?(com )?(o )?apoio de (ferramentas de )?intelig[eê]ncia artificial[^\n]{0,140}$\n?/imu', '', $t);
  return trim(preg_replace("/\n{3,}/", "\n\n", (string)$t));
}

function out(array $a, int $code = 200): never { if (!empty($GLOBALS['SO_EQUIPE'])) { foreach (['log', 'feed', 'agentes'] as $k) if (isset($a[$k])) $a[$k] = []; foreach (['regras', 'regra', 'regraDoDono'] as $k) unset($a[$k]); } http_response_code($code); sendJson((string)json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); }
function sendJson(string $j): never {
  // velocidade: o servidor não comprime JSON sozinho; comprime aqui quando o navegador aceita (o conteúdo público tem ~2 MB)
  if (strlen($j) > 2048 && !headers_sent() && !ini_get('zlib.output_compression') && function_exists('gzencode') && str_contains((string)($_SERVER['HTTP_ACCEPT_ENCODING'] ?? ''), 'gzip')) { $z = gzencode($j, 6); if ($z !== false) { header('Content-Encoding: gzip'); header('Vary: Accept-Encoding'); $j = $z; } }
  header('Content-Length: ' . strlen($j)); echo $j; exit;
}
function fail(string $m, int $code = 400): never { out(['ok' => false, 'error' => $m], $code); }
function rd(string $n) {
  global $D; $f = "$D/$n.php";
  if (!is_file($f)) return null;
  $s = (string)file_get_contents($f); $p = strpos($s, "\n");
  return $p === false ? null : json_decode(substr($s, $p + 1), true);
}
function rdRaw(string $n): ?string {
  global $D; $f = "$D/$n.php";
  if (!is_file($f)) return null;
  $s = (string)file_get_contents($f); $p = strpos($s, "\n");
  return $p === false ? null : substr($s, $p + 1);
}
/* conteúdo público sem o texto completo das notícias (o texto vem por pub_body ao abrir); guardado em cache até o conteúdo mudar */
function pubLight(): ?string {
  global $D; $f = "$D/publico.php";
  if (!is_file($f)) return null;
  $c = sys_get_temp_dir() . '/tvs-pub-' . md5($f . '|' . filemtime($f) . '|' . filesize($f)) . '.json';
  if (is_file($c)) { $s = file_get_contents($c); if ($s !== false && $s !== '') return $s; }
  $raw = rdRaw('publico'); if ($raw === null) return null;
  $P = json_decode($raw);
  if (!is_object($P)) return $raw;
  if (isset($P->news) && is_array($P->news)) foreach ($P->news as $n) if (is_object($n) && isset($n->body)) { if ((string)$n->body !== '') $n->nb = 1; unset($n->body); }
  $s = json_encode($P, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  if ($s === false) return $raw;
  foreach (glob(sys_get_temp_dir() . '/tvs-pub-*.json') ?: [] as $o) @unlink($o);
  @file_put_contents($c, $s, LOCK_EX);
  return $s;
}
function wrRaw(string $n, string $json): void {
  global $D; $f = "$D/$n.php"; $t = "$D/.tmp-" . bin2hex(random_bytes(6)) . '.php';
  if (file_put_contents($t, HEAD . $json) === false) fail('Não foi possível gravar no servidor. Verifique a permissão da pasta "dados".', 500);
  rename($t, $f);
  if ($n === 'publico' || $n === 'meta') snapAgendar();
}
/* conteúdo inicial do site num arquivo estático (/conteudo-inicial.js; .js para o Apache comprimir):
   o celular começa a baixar junto com a página, sem esperar o PHP, e a tela abre mais rápido */
function snapAgendar(): void { static $ag = false; if ($ag) return; $ag = true; register_shutdown_function('snapGravar'); }
function snapGravar(): void {
  try {
    clearstatcache(); $raw = pubLight(); if ($raw === null) return;
    $j = '{"ok":true,"snap":1,"rev":' . rev() . ',"votes":{},"content":' . $raw . '}';
    $f = __DIR__ . '/conteudo-inicial.js'; $t = __DIR__ . '/.ci-' . bin2hex(random_bytes(5)) . '.json';
    if (@file_put_contents($t, $j) !== false) { @chmod($t, 0644); @rename($t, $f); } @unlink(__DIR__ . '/conteudo-inicial.json');
  } catch (Throwable $e) {}
}
function wr(string $n, $v): void { wrRaw($n, json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); }
function locked(callable $fn) {
  global $D; $h = fopen("$D/.lock", 'c'); flock($h, LOCK_EX);
  try { return $fn(); } finally { flock($h, LOCK_UN); fclose($h); }
}
function p(string $k, int $max = 300): string { return mb_substr(trim(strip_tags((string)($_POST[$k] ?? ''))), 0, $max); }
function ip(): string { return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0'), 0, 64); }
function limit(string $kind, int $max, int $secs): void {
  locked(function () use ($kind, $max, $secs) {
    $l = rd('limites') ?: []; $t = time(); $k = $kind . '|' . ip();
    foreach ($l as $kk => $v) { $l[$kk] = array_values(array_filter($v, fn($x) => $x > $t - 3600)); if (!$l[$kk]) unset($l[$kk]); }
    $mine = array_filter($l[$k] ?? [], fn($x) => $x > $t - $secs);
    if (count($mine) >= $max) { wr('limites', $l); fail('Muitas tentativas. Aguarde alguns minutos e tente de novo.', 429); }
    $l[$k][] = $t; wr('limites', $l);
  });
}
function strong(string $p): bool { return strlen($p) >= 10 && preg_match('/[A-Za-z]/', $p) && preg_match('/\d/', $p); }
function users(): array { return rd('usuarios') ?: []; }
function acct(array $u): array { return ['id' => $u['id'], 'user' => $u['user'], 'name' => $u['name'], 'role' => $u['role'], 'mustChange' => !empty($u['must']), 'prevLogin' => $u['prev'] ?? null, 'prevIp' => $u['prevIp'] ?? '']; }
function newSession(string $key): string {
  $tok = bin2hex(random_bytes(32));
  locked(function () use ($tok, $key) {
    $s = rd('sessoes') ?: []; $t = time();
    foreach ($s as $h => $v) if (($v['exp'] ?? 0) < $t) unset($s[$h]);
    $s[hash('sha256', $tok)] = ['u' => $key, 'exp' => $t + 7 * 86400];
    wr('sessoes', $s);
  });
  return $tok;
}
function me(bool $need = true): ?array {
  $tok = (string)($_SERVER['HTTP_X_TVS_TOKEN'] ?? $_POST['tok'] ?? '');
  if ($tok === '') { if ($need) fail('Entre com seu usuário e senha.', 401); return null; }
  $h = hash('sha256', $tok);
  $r = locked(function () use ($h) {
    $s = rd('sessoes') ?: []; $v = $s[$h] ?? null;
    if (!$v || $v['exp'] < time()) return null;
    if ($v['exp'] < time() + 6 * 86400) { $s[$h]['exp'] = time() + 7 * 86400; wr('sessoes', $s); }
    return $v['u'];
  });
  $u = $r ? (users()[$r] ?? null) : null;
  if (!$u || empty($u['active'])) { if ($need) fail('Sua sessão terminou. Entre de novo.', 401); return null; }
  return $u;
}
function owner(): array { $u = me(); if ($u['role'] !== 'owner') fail('Só o dono do painel pode fazer isso.', 403); return $u; }
function rev(): int { $m = rd('meta') ?: []; return (int)($m['rev'] ?? 0); }
function bump(): int { $m = rd('meta') ?: []; $m['rev'] = (int)($m['rev'] ?? 0) + 1; $m['at'] = time(); wr('meta', $m); return $m['rev']; }
function killSessions(string $key): void {
  locked(function () use ($key) { $s = rd('sessoes') ?: []; foreach ($s as $h => $v) if (($v['u'] ?? '') === $key) unset($s[$h]); wr('sessoes', $s); });
}
function uploadMax(): int {
  $c = function ($v) { $v = trim((string)$v); $n = (int)$v; $u = strtolower(substr($v, -1)); return $u === 'g' ? $n << 30 : ($u === 'm' ? $n << 20 : ($u === 'k' ? $n << 10 : $n)); };
  return min($c(ini_get('upload_max_filesize')), $c(ini_get('post_max_size')));
}

/* ---------- Atividade da equipe: registra o que os colaboradores fazem no painel (o dono fica de fora) ---------- */
const ATV_CHAVES = ['settings' => 'Configurações do site', 'stories' => 'Stories da página inicial', 'commercials' => 'Comerciais da TV', 'programs' => 'Cortes da TV / programas', 'videos' => 'Vídeos', 'studios' => 'Studios', 'galeria' => 'Galeria de fotos',
  'socials' => 'Redes sociais', 'grade' => 'Grade da TV', 'gradeWeek' => 'Grade semanal da TV', 'highlights' => 'Destaques', 'poll' => 'Enquete', 'comments' => 'Comentários (moderação)', 'tv' => 'TV ao vivo / STUDIO+',
  'institucional' => 'Quem somos e Política editorial', 'advertisers' => 'Anunciantes'];
const ATV_SENS = ['settings', 'socials', 'tv', 'institucional', 'advertisers'];
function atvDisp(): string {
  $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
  $so = preg_match('/iPhone/i', $ua) ? 'iPhone' : (preg_match('/iPad/i', $ua) ? 'iPad' : (preg_match('/Android/i', $ua) ? 'Android' : (preg_match('/Macintosh/i', $ua) ? 'Mac' : (preg_match('/Windows/i', $ua) ? 'Windows' : 'outro aparelho'))));
  $nv = preg_match('/Edg\//', $ua) ? 'Edge' : (preg_match('/CriOS|Chrome\//', $ua) ? 'Chrome' : (preg_match('/FxiOS|Firefox\//', $ua) ? 'Firefox' : (preg_match('/Safari\//', $ua) ? 'Safari' : '')));
  return $so . ($nv ? ' · ' . $nv : '');
}
/** grava uma ação; $nivel ('medio'/'alto') também vira alerta no painel e no relatório da Administração */
function atvAdd(array $u, string $tipo, string $txt, string $nivel = ''): void {
  if (($u['role'] ?? '') === 'owner' || $txt === '') return;
  $mes = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m');
  $quem = (string)($u['name'] ?? '') ?: (string)($u['user'] ?? '?'); $usr = (string)($u['user'] ?? '');
  $massa = 0;
  stEdit('atv-' . $mes, function ($L) use ($tipo, $txt, $nivel, $quem, $usr, &$massa) {
    $L[] = ['t' => time(), 'u' => $usr, 'n' => $quem, 'tp' => $tipo, 'm' => mb_substr($txt, 0, 240), 'd' => atvDisp(), 's' => $nivel !== '' ? 1 : 0];
    if ($tipo === 'publicou') {
      $lim = time() - 600; $n = 0; $ja = false;
      foreach ($L as $x) if (($x['u'] ?? '') === $usr && $x['t'] >= $lim) { if ($x['tp'] === 'publicou') $n++; if ($x['tp'] === 'massa') $ja = true; }
      if ($n >= 5 && !$ja) { $massa = $n; $L[] = ['t' => time(), 'u' => $usr, 'n' => $quem, 'tp' => 'massa', 'm' => "Aprovou/publicou $n matérias em menos de 10 minutos", 'd' => atvDisp(), 's' => 1]; }
    }
    return count($L) > 6000 ? array_slice($L, -6000) : $L;
  });
  $al = [];
  if ($nivel !== '') $al[] = [$nivel, "Equipe · $quem: $txt"];
  if ($massa) $al[] = ['medio', "Equipe · $quem aprovou/publicou $massa matérias em menos de 10 minutos (aprovação em massa)."];
  if ($al) locked(function () use ($al) { $A = admdep(); foreach ($al as $x) admAlert($A, $x[0], $x[1], 13); wr('admdep', $A); });
}
/** ações a partir de um momento (lê o mês atual e o anterior) */
function atvLer(int $desde, string $usr = ''): array {
  $tz = new DateTimeZone('America/Sao_Paulo'); $now = new DateTime('now', $tz); $out = [];
  foreach ([(clone $now)->modify('first day of last month')->format('Y-m'), $now->format('Y-m')] as $m)
    foreach (stRead('atv-' . $m) as $x) if (($x['t'] ?? 0) >= $desde && ($usr === '' || ($x['u'] ?? '') === $usr)) $out[] = $x;
  return $out;
}
/** compara o estado do painel antes e depois de salvar e descreve o que mudou */
function atvDiff($old, $new): array {
  $o = json_decode(json_encode($old), true) ?: []; $n = json_decode(json_encode($new), true) ?: [];
  $oc = $o['content'] ?? []; $nc = $n['content'] ?? []; $r = [];
  $tit = fn($x) => mb_substr(trim((string)($x['title'] ?? $x['snap']['title'] ?? '(sem título)')), 0, 120);
  $idx = function ($L) { $m = []; foreach ((array)$L as $x) if (is_array($x) && isset($x['id'])) $m[(string)$x['id']] = $x; return $m; };
  $on = $idx($oc['news'] ?? []); $nn = $idx($nc['news'] ?? []);
  $pubT = [];
  foreach ($nn as $id => $x) if (!isset($on[$id])) { $r[] = ['publicou', 'Publicou matéria: ' . $tit($x), '']; $pubT[$tit($x)] = 1; }
  foreach ($on as $id => $x) {
    if (!isset($nn[$id])) { $r[] = ['apagou', 'Tirou do ar / apagou matéria: ' . $tit($x), 'medio']; continue; }
    $y = $nn[$id]; $mud = [];
    foreach (['title' => 'título', 'description' => 'linha fina', 'body' => 'texto', 'file' => 'imagem', 'video' => 'vídeo', 'ed' => 'editoria', 'head' => 'manchete', 'plantao' => 'plantão'] as $k => $lb)
      if (json_encode($x[$k] ?? null) !== json_encode($y[$k] ?? null)) $mud[] = $lb;
    if ($mud) $r[] = ['editou', 'Editou matéria (' . implode(', ', $mud) . '): ' . $tit($y), ''];
  }
  $od = $idx($oc['drafts'] ?? []); $nd = $idx($nc['drafts'] ?? []);
  foreach ($od as $id => $x) if (!isset($nd[$id]) && !isset($pubT[$tit($x)])) $r[] = ['descartou', 'Tirou rascunho da fila (recusou ou arquivou): ' . $tit($x), ''];
  foreach ($nd as $id => $x) if (!isset($od[$id])) $r[] = ['rascunho', 'Criou rascunho: ' . $tit($x), ''];
  foreach (ATV_CHAVES as $k => $lb) if (json_encode($oc[$k] ?? null) !== json_encode($nc[$k] ?? null)) $r[] = [in_array($k, ATV_SENS, true) ? 'config' : 'alterou', 'Alterou: ' . $lb, in_array($k, ATV_SENS, true) ? 'medio' : ''];
  return $r;
}
/* ---------- Audiência (contagem anônima, sem cookie: o visitante vira um código que muda todo dia) ---------- */
function stDir(): string { global $D; $d = "$D/stats"; if (!is_dir($d)) { @mkdir($d, 0755, true); @file_put_contents("$d/index.html", ''); } return $d; }
/** abre um arquivo de estatística com trava própria (não usa a trava geral do portal) e aplica a mudança */
function stEdit(string $name, callable $fn): void {
  $f = stDir() . "/$name.php"; $h = @fopen($f, 'c+'); if (!$h) return;
  if (flock($h, LOCK_EX)) {
    $raw = stream_get_contents($h); $p = strpos((string)$raw, "\n"); $d = $p === false ? [] : (json_decode(substr($raw, $p + 1), true) ?: []);
    $d = $fn($d); $out = HEAD . json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    ftruncate($h, 0); rewind($h); fwrite($h, $out); fflush($h); flock($h, LOCK_UN);
  }
  fclose($h);
}
/* ---------- Dashboard 2 (27/12/2026): conversões, idioma, país/região pelo fuso, tempo na página, taxa de saída, comparação de períodos ---------- */
const DASH_CV = ['whatsapp', 'canalwa', 'instagram', 'youtube', 'tiktok', 'facebook', 'prtv', 'drpaulo', 'metabolicos', 'telefone'];
function dashLocal(string $z): array {
  $z = preg_replace('~[^A-Za-z_/+-]~', '', $z); if ($z === '') return ['Desconhecido', ''];
  $br = ['America/Sao_Paulo' => 'GO, DF, SP, RJ, MG, ES, PR, SC e RS', 'America/Manaus' => 'AM', 'America/Recife' => 'PE e PB', 'America/Fortaleza' => 'CE, RN, PI e MA', 'America/Belem' => 'PA e AP', 'America/Bahia' => 'BA',
    'America/Cuiaba' => 'MT', 'America/Campo_Grande' => 'MS', 'America/Porto_Velho' => 'RO', 'America/Boa_Vista' => 'RR', 'America/Rio_Branco' => 'AC', 'America/Araguaina' => 'TO', 'America/Maceio' => 'AL e SE', 'America/Noronha' => 'Fernando de Noronha', 'America/Santarem' => 'PA (oeste)', 'America/Eirunepe' => 'AM (oeste)'];
  if (isset($br[$z])) return ['Brasil', $br[$z]];
  $m = ['Europe/Lisbon' => 'Portugal', 'Europe/Madrid' => 'Espanha', 'Europe/London' => 'Reino Unido', 'Europe/Paris' => 'França', 'Europe/Rome' => 'Itália', 'Europe/Berlin' => 'Alemanha', 'America/Argentina/Buenos_Aires' => 'Argentina', 'America/Buenos_Aires' => 'Argentina', 'America/Asuncion' => 'Paraguai', 'America/Montevideo' => 'Uruguai', 'America/Santiago' => 'Chile', 'America/Bogota' => 'Colômbia', 'America/Lima' => 'Peru', 'America/Mexico_City' => 'México', 'Asia/Tokyo' => 'Japão', 'America/Toronto' => 'Canadá'];
  if (isset($m[$z])) return [$m[$z], ''];
  if (preg_match('~^America/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Kentucky|Boise|Adak)~', $z) || $z === 'Pacific/Honolulu') return ['Estados Unidos', ''];
  return ['Outros países', ''];
}
function dashAgg(array $days): array {
  $A = ['pv' => 0, 'uv' => 0, 'v2uv' => 0, 'v2pv' => 0, 'single' => 0, 'tm' => 0, 'tmn' => 0, 'cv' => [], 'ref' => [], 'lg' => [], 'ct' => [], 'rg' => [], 'dev' => [], 'h' => array_fill(0, 24, 0), 'wd' => array_fill(0, 7, 0), 'nw' => [], 'vd' => [], 'pg' => [], 'serie' => []];
  foreach ($days as $k) {
    $d = stRead('d-' . $k); $pv = (int)($d['pv'] ?? 0); $uv = count($d['uv'] ?? []);
    $A['pv'] += $pv; $A['uv'] += $uv; $A['serie'][] = ['d' => $k, 'pv' => $pv, 'uv' => $uv];
    $A['wd'][(int)(new DateTime($k))->format('w')] += $pv;
    if (!empty($d['v2'])) { // dias com o contador novo: páginas por visitante e saída depois de uma página
      $nv = $d['uvn'] ?? []; foreach (($d['uv'] ?? []) as $vk => $c) if (isset($nv[$vk])) { $A['v2uv']++; $A['v2pv'] += (int)$c; if ((int)$c <= 1) $A['single']++; }
    }
    $A['tm'] += (int)($d['tm'] ?? 0); $A['tmn'] += (int)($d['tmn'] ?? 0);
    foreach (['cv', 'ref', 'lg', 'ct', 'rg', 'dev', 'nw', 'vd', 'pg'] as $f) foreach (($d[$f] ?? []) as $x => $v) $A[$f][$x] = ($A[$f][$x] ?? 0) + (int)$v;
    foreach (($d['h'] ?? []) as $i => $v) $A['h'][$i] += (int)$v;
  }
  foreach (['cv', 'ref', 'lg', 'ct', 'rg', 'nw', 'vd', 'pg'] as $f) arsort($A[$f]);
  $A['nw'] = array_slice($A['nw'], 0, 15, true); $A['vd'] = array_slice($A['vd'], 0, 15, true);
  return $A;
}
function stRead(string $name): array {
  $f = stDir() . "/$name.php"; if (!is_file($f)) return [];
  $raw = (string)@file_get_contents($f); $p = strpos($raw, "\n");
  return $p === false ? [] : (json_decode(substr($raw, $p + 1), true) ?: []);
}
function stLive(): int { $L = stRead('live'); $t = time() - 300; $n = 0; foreach ($L as $v) if ($v >= $t) $n++; return $n; }

/* ---------- Publicação automática da Redação e do Brasília e Mundo ---------- */
const AUTO_DEPS = ['rd' => 'Redação', 'bm' => 'Brasília e Mundo'];
const AUTO_EDS = ['cidade' => 'Cidade', 'politica' => 'Política', 'economia' => 'Economia', 'esportes' => 'Esportes', 'entretenimento' => 'Entretenimento', 'saude' => 'Saúde', 'internacional' => 'Internacional', 'horoscopo' => 'Horóscopo', 'sertanejo' => 'Sertanejo'];
function autoCfg(): array {
  $A = rd('autopub') ?: [];
  $A['cfg'] = ($A['cfg'] ?? []) + ['rd' => ['on' => true, 'perDay' => 20], 'bm' => ['on' => true, 'perDay' => 8]];
  foreach (['pub', 'done', 'log'] as $k) $A[$k] = $A[$k] ?? [];
  return $A;
}
function autoToday(array $A, string $dep): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($A['pub'] as $x) if (($x['dep'] ?? '') === $dep && empty($x['pl']) && (new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
/** assunto sensível (crime, acusação, investigação, Justiça): sempre vai para aprovação manual */
function autoSens(array $d): bool {
  $t = mb_strtolower(($d['title'] ?? '') . ' ' . ($d['description'] ?? '')); // só título e linha fina: o texto pode citar a polícia ou um disque-denúncia sem ser matéria policial
  return (bool)preg_match('/\b(crime|criminos|homic[ií]d|assassin|latroc[ií]n|feminic[ií]d|estupr|abuso sexual|tr[aá]fico|fac[cç][aã]o|pres[oa]s?\b|pris[aã]o|detid[oa]|flagrante|investiga|inqu[eé]rito|indiciad|den[uú]ncia|denunciad|acusad|acusa[cç]|r[eé]u\b|condenad|processad|processo (judicial|criminal)|a[cç][aã]o (civil|penal)|opera[cç][aã]o (policial|da pol[ií]cia)|pol[ií]cia (civil|federal|militar)|mandado|busca e apreens|corrup[cç]|propina|lavagem de dinheiro|fraude|golpe|furto|roubo|assalt|sequestr|tiroteio|baleado|esfaquead|agress|viol[eê]ncia|stf|stj|tribunal|juiz|ju[ií]za|julgament|liminar|minist[eé]rio p[uú]blico|mp-go|mpf|delegad|pf\b|cpi\b|improbidade|cassa[cç])/u', $t);
}
/** arte própria (sem foto): fundo da marca, editoria e título */
/* ---------- Capas das matérias com a cor de cada departamento (aprovado pelo dono em 30/12/2026); a marca TELEVISÃO STUDIO continua laranja em todas ---------- */
// dep => [fundo A, fundo B, brilho, faixa cor 1, faixa cor 2, texto da faixa]
const ART_TEMAS = [
  'rd'  => ['#221308', '#080605', '#ff7a00', '#ffb300', '#ff7a00', '#160700'],
  'pl'  => ['#280806', '#0a0404', '#ff2d14', '#ff5a28', '#dc1414', '#ffffff'],
  'bm'  => ['#0a1028', '#04060e', '#285adc', '#e9c46a', '#c9a227', '#0e0a00'],
  'sj'  => ['#241408', '#0a0704', '#c87828', '#f0be6e', '#a05c1e', '#ffffff'],
  'pr'  => ['#180e2c', '#07050e', '#8b6bff', '#beaaff', '#6e50f0', '#ffffff'],
  'dm2' => ['#08162e', '#04070e', '#2f8cff', '#5fd3ff', '#0b4fd6', '#ffffff'],
  'sb'  => ['#062218', '#040a08', '#19c37d', '#7cf0b9', '#067a4a', '#ffffff'],
  'fm'  => ['#1e0824', '#0a0512', '#ff2d87', '#ff2d87', '#b43cff', '#ffffff'],
  'cul' => ['#061e20', '#04090a', '#14b8a6', '#6ee7d2', '#0d8076', '#ffffff'],
];
/** departamento de uma matéria publicada (para a cor da capa) */
function artDep(array $n): string {
  if (!empty($n['plantao'])) return 'pl';
  $d = (string)($n['dep'] ?? '');
  if (in_array($d, ['pr', 'sj', 'dm2', 'sb', 'fm', 'cul'], true)) return $d;
  if ($d === 'bm' || ($n['auto'] ?? '') === 'bm' || !empty($n['bm'])) return 'bm';
  if (($n['ed'] ?? '') === 'sertanejo') return 'sj';
  return 'rd';
}
/** SVG 1200×675 da capa: fundo, brilho, faixa e linha de rodapé na cor do departamento */
function artSvg(string $title, string $tag, string $linha, string $dep): string {
  $T = ART_TEMAS[$dep] ?? ART_TEMAS['rd'];
  $e = fn($t) => htmlspecialchars($t, ENT_QUOTES | ENT_XML1, 'UTF-8');
  $w = []; $l = '';
  foreach (preg_split('/\s+/u', trim($title)) as $p) { if (mb_strlen($l . ' ' . $p) > 26 && $l !== '') { $w[] = $l; $l = $p; } else $l = trim($l . ' ' . $p); }
  if ($l !== '') $w[] = $l; $w = array_slice($w, 0, 4);
  $y = 330 - (count($w) - 1) * 34; $t = '';
  foreach ($w as $i => $x) $t .= '<text x="70" y="' . ($y + $i * 70) . '" font-family="Arial, Helvetica, sans-serif" font-size="58" font-weight="700" fill="#ffffff">' . $e($x) . '</text>';
  $tag = mb_strtoupper($tag); $tw = max(220, 40 + mb_strlen($tag) * 17);
  $deco = $dep === 'sj' ? '<g opacity=".16" fill="none" stroke="' . $T[3] . '" stroke-width="10"><path d="M930 470c40-120 140-170 200-150"/><path d="M890 560c60-170 200-240 280-210"/><circle cx="1040" cy="190" r="70"/></g>' : '';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675"><defs>' .
    '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' . $T[0] . '"/><stop offset="1" stop-color="' . $T[1] . '"/></linearGradient>' .
    '<radialGradient id="s" cx=".92" cy="0" r=".75"><stop offset="0" stop-color="' . $T[2] . '" stop-opacity=".62"/><stop offset="1" stop-color="' . $T[2] . '" stop-opacity="0"/></radialGradient>' .
    '<linearGradient id="f" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' . $T[3] . '"/><stop offset="1" stop-color="' . $T[4] . '"/></linearGradient></defs>' .
    '<rect width="1200" height="675" fill="url(#g)"/><rect width="1200" height="675" fill="url(#s)"/>' . $deco . '<rect x="0" y="655" width="1200" height="20" fill="url(#f)"/>' .
    '<rect x="70" y="80" width="' . $tw . '" height="56" rx="28" fill="url(#f)"/><text x="' . (70 + $tw / 2) . '" y="117" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="24" font-weight="700" letter-spacing="2" fill="' . $T[5] . '">' . $e($tag) . '</text>' .
    $t . ($linha !== '' ? '<text x="70" y="600" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="#ffb300">' . $e(mb_substr($linha, 0, 60)) . '</text>' : '') .
    '<text x="1130" y="625" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="26" letter-spacing="4" fill="#ff9a1f">TELEVISÃO STUDIO</text></svg>';
}
function autoArte(string $title, string $tag, string $linha = '', string $pre = 'au', string $dep = ''): string {
  global $UP;
  if ($dep === '') $dep = ['Saúde & Bem-estar' => 'sb', 'Famosos & TV' => 'fm', 'DM2 em foco' => 'dm2', 'Dr. Paulo Reis' => 'pr', 'Saúde' => 'pr', 'Agenda Cultural' => 'cul', 'Cinema & Teatro' => 'cul'][$tag] ?? 'rd';
  $svg = artSvg($title, $tag, $linha, $dep);
  $sub = date('Y-m'); if (!is_dir("$UP/$sub")) { @mkdir("$UP/$sub", 0755, true); @file_put_contents("$UP/$sub/index.html", ''); }
  $name = $pre . '-' . bin2hex(random_bytes(6)) . '.svg';
  if (file_put_contents("$UP/$sub/$name", $svg) === false) return '';
  @chmod("$UP/$sub/$name", 0644);
  return "uploads/$sub/$name";
}
/** roda de tempos em tempos (puxado pelas visitas ao site): publica 1 rascunho por departamento quando chega a vez */
/* ---------- Grade de publicação (aprovada pelo dono em 27/12/2026): cada departamento publica em horários fixos, como na TV.
   Plantão continua saindo na hora. Horário perdido pode ser recuperado mais tarde no mesmo dia (até 23h). ---------- */
const GRADE_BASE = ['rd' => [7, 10, 13, 16, 19], 'bm' => [8, 12, 18], 'sj' => [9, 15, 20], 'pr' => [11, 17], 'dm2' => [14, 21], 'sb' => [9, 13, 20], 'fm' => [11, 16, 21]];
const GRADE_COL = ['rd' => 2, 'bm' => 3, 'sj' => 4, 'pr' => 5, 'dm2' => 6, 'sb' => 7, 'fm' => 8]; // coluna do PLANO
const GRADE_EDICOES = [[0, 9, 'Edição da Manhã'], [10, 13, 'Edição do Meio-dia'], [14, 17, 'Edição da Tarde'], [18, 23, 'Edição da Noite']];
function gradeQuota(string $dep): int { try { $I = planoInfo(); return max(1, (int)($I['atual'][GRADE_COL[$dep]] ?? count(GRADE_BASE[$dep]))); } catch (Throwable $e) { return count(GRADE_BASE[$dep]); } }
function gradeHoras(string $dep, ?int $n = null): array {
  $b = GRADE_BASE[$dep] ?? [9]; $n = $n ?? gradeQuota($dep);
  if ($n === count($b)) return $b;
  $h = []; for ($i = 0; $i < $n; $i++) $h[] = $n === 1 ? 12 : (int)round(7 + $i * 14 / ($n - 1)); // espalha de 7h a 21h quando o plano cresce
  return array_values(array_unique($h));
}
function gradeHora(): int { return (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G'); }
/** horário da grade da próxima matéria ($feitas = matérias já feitas ou agendadas hoje): devolve o horário (timestamp) se já chegou
    ou se faltam até 2h30 (a matéria é escrita antes e entra no ar no horário exato); null quando ainda não é a vez */
const GRADE_ANTES = 150 * 60;
function gradeJanela(string $dep, int $feitas): ?int {
  $hs = gradeHoras($dep); if ($feitas >= count($hs) || gradeHora() >= 23) return null;
  $d = new DateTime('today', new DateTimeZone('America/Sao_Paulo')); $d->setTime($hs[$feitas], 0); $slot = $d->getTimestamp();
  return $slot - time() <= GRADE_ANTES ? $slot : null;
}
function gradeLivre(string $dep, int $feitas): bool { return gradeJanela($dep, $feitas) !== null; }
/** matéria pronta antes do horário: fica guardada e entra no ar sozinha no horário da grade */
function gradeAgendar(string $dep, array $n, int $slot, array $extra = []): void {
  $G = rd('gradeagenda') ?: []; $G[] = ['dep' => $dep, 'slot' => $slot, 'n' => $n, 'at' => time()] + $extra; wr('gradeagenda', $G);
}
function gradeHHMM(int $t): string { return (new DateTime('@' . $t))->setTimezone(new DateTimeZone('America/Sao_Paulo'))->format('H\hi'); }
/** publica o que chegou ao horário (roda a cada poucos minutos, junto com a publicação automática) */
function gradeTick(): void {
  $G0 = rd('gradeagenda') ?: []; $tem = false; foreach ($G0 as $x) if ((int)$x['slot'] <= time()) $tem = true; if (!$tem) return;
  locked(function () {
    $G = rd('gradeagenda') ?: []; $fica = []; $vai = [];
    foreach ($G as $x) { if ((int)$x['slot'] <= time()) $vai[] = $x; else $fica[] = $x; }
    if (!$vai) return;
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: []; if (!is_array($st) || !isset($st['content'])) return;
    $ids = []; foreach (($st['content']['news'] ?? []) as $o) $ids[(string)($o['id'] ?? '')] = 1;
    foreach ($vai as $x) {
      $n = $x['n']; if (isset($ids[(string)$n['id']])) continue; $n['created'] = time();
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      $dep = $x['dep']; $store = ['sj' => 'sjdep', 'dm2' => 'dm2dep', 'pr' => 'prdep', 'sb' => 'sbdep', 'fm' => 'fmdep'][$dep] ?? null;
      if ($store) { $P = rd($store) ?: []; if (isset($P['log'])) { array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Entrou no ar no horário da grade (' . gradeHHMM((int)$x['slot']) . '): “' . mb_substr((string)$n['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80); }
        foreach (($P['pub'] ?? []) as $k => $q) if (($q['id'] ?? '') === $n['id']) { unset($P['pub'][$k]['agendada']); $P['pub'][$k]['noAr'] = time(); }
        if ($dep === 'pr') foreach (($P['pautas'] ?? []) as $k => $q) if (($q['news'] ?? '') === $n['id']) $P['pautas'][$k]['st'] = 'publicada';
        wr($store, $P); }
      if ($dep === 'sj' && !empty($x['evs'])) { $A = rd('sjagenda') ?: []; foreach ($A as &$o) if (in_array($o['id'] ?? '', $x['evs'], true)) $o['news'] = $n['id']; unset($o); wr('sjagenda', $A); }
    }
    wr('estado', $st); wr('publico', $pb); wr('gradeagenda', $fica); bump();
  });
}
function gradeMotivo(string $dep, int $feitas): string {
  $hs = gradeHoras($dep); $prox = null; foreach ($hs as $x) if ($x > gradeHora()) { $prox = $x; break; }
  return 'Fora do horário da grade (' . implode('h, ', $hs) . 'h)' . ($prox !== null ? '. Próximo horário: ' . $prox . 'h.' : '. Os horários de hoje terminaram.');
}
function gradeEdicao(int $t): string { $h = (int)(new DateTime('@' . $t))->setTimezone(new DateTimeZone('America/Sao_Paulo'))->format('G'); foreach (GRADE_EDICOES as $e) if ($h >= $e[0] && $h <= $e[1]) return $e[2]; return ''; }

/* ---------- Fila: matéria factual parada há mais de 72h (24h na fila + 48h em "Atrasadas") é descartada; matéria fria fica ---------- */
const FILA_FRIAS = ['saude', 'servico', 'cultura'];
function filaDescartavel($d): bool {
  $d = is_object($d) ? (array)$d : (array)$d;
  if (in_array((string)($d['ed'] ?? ''), FILA_FRIAS, true) || !empty($d['recuperada'])) return false;
  $t = (int)($d['created'] ?? 0); return $t > 0 && $t < time() - 72 * 3600;
}
function filaGuardaDescartes(array $itens): void {
  if (!$itens) return;
  $ar = json_decode((string)(rdRaw('rascunhos-arquivo') ?? '[]'), true); if (!is_array($ar)) $ar = [];
  $lim = time() - 7 * 86400; $ar = array_values(array_filter($ar, fn($x) => ($x['motivo'] ?? '') !== 'descartada' || (int)($x['arquivado'] ?? 0) >= $lim)); // descartadas ficam 7 dias
  $novos = array_map(fn($d) => ['col' => 'drafts', 'arquivado' => time(), 'motivo' => 'descartada', 'item' => $d], $itens);
  wr('rascunhos-arquivo', array_slice(array_merge($novos, $ar), 0, 1500));
}
/** roda junto com a publicação automática: limpa a caixa de entrada dos agentes e a fila do painel */
function filaDescarte(): void {
  global $D; $f = "$D/fila-descarte.txt"; if (time() - (int)@file_get_contents($f) < 1800) return; @file_put_contents($f, (string)time()); // no máximo a cada 30 min
  $cx = rd('caixa') ?: []; $fora = []; $keep = [];
  foreach (($cx['drafts'] ?? []) as $d) { if (filaDescartavel($d) && empty($d['esperaAuto'])) $fora[] = $d; else $keep[] = $d; }
  if ($fora) { $cx['drafts'] = $keep; wr('caixa', $cx); }
  $S = json_decode((string)(rdRaw('estado') ?? 'null'), true); $fora2 = [];
  if (is_array($S) && isset($S['content']['drafts'])) {
    $keep = []; foreach ($S['content']['drafts'] as $d) { if (filaDescartavel($d)) $fora2[] = $d; else $keep[] = $d; }
    if ($fora2) { $S['content']['drafts'] = $keep; wr('estado', $S); bump(); }
  }
  filaGuardaDescartes(array_merge($fora, $fora2));
}

function autoRun(): void {
  global $D;
  $f = "$D/autopub-ultimo.txt"; $last = (int)@file_get_contents($f);
  try { gradeTick(); } catch (Throwable $e) {} // matérias agendadas que chegaram ao horário
  if (time() - $last < 240) return;
  @file_put_contents($f, (string)time());
  $h = (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G');
  $horario = !($h < 6 || $h >= 23);
  locked(function () use ($horario) {
    $A = autoCfg(); $did = false; $gate = admGate();
    // 1ª passada: plantão sai na hora, 24h por dia, fora do limite diário e sem esperar o intervalo
    // 2ª passada: matérias comuns, só das 6h às 23h, respeitando o limite e o intervalo
    foreach ([true, false] as $pl) foreach (AUTO_DEPS as $dep => $depName) {
      $cf = $A['cfg'][$dep]; if (empty($cf['on'])) continue;
      if (!$pl) {
        if (!$horario) continue;
        $lim = max(1, (int)$cf['perDay']); if (autoToday($A, $dep) >= $lim) continue;
        $gj = gradeJanela($dep, autoToday($A, $dep)); if ($gj === null || $gj > time()) continue; // grade de horários (como na TV)
        $lastAt = 0; foreach ($A['pub'] as $x) if (($x['dep'] ?? '') === $dep && empty($x['pl'])) $lastAt = max($lastAt, (int)$x['at']);
        if (time() - $lastAt < 40 * 60) continue; // horário perdido é recuperado aos poucos, nunca várias de uma vez
      }
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); if (!is_array($st) || !isset($st['content'])) return;
      $cx = rd('caixa') ?: ['msgs' => [], 'comments' => [], 'drafts' => []];
      $pool = [];
      foreach (($cx['drafts'] ?? []) as $i => $d) $pool[] = ['w' => 'c', 'i' => $i, 'd' => $d];
      foreach (($st['content']['drafts'] ?? []) as $i => $d) $pool[] = ['w' => 's', 'i' => $i, 'd' => $d];
      $min = time() - 24 * 3600; $pick = null; // mais de 24h: vai para "Atrasadas" (decisão humana)
      usort($pool, fn($a, $b) => ((int)($b['d']['created'] ?? 0)) <=> ((int)($a['d']['created'] ?? 0))); // mais recentes primeiro
      foreach ($pool as $x) {
        $d = $x['d']; $isBm = ($d['dep'] ?? '') === 'bm';
        if (($dep === 'bm') !== $isBm) continue;
        if (in_array($d['dep'] ?? '', ['pr', 'sj'], true)) continue;            // matérias dos outros departamentos em modo manual ficam para aprovação
        if (empty($d['plantao']) !== !$pl) continue;                           // cada passada pega só o seu tipo
        if ((($d['created'] ?? 0) < ($pl ? time() - 12 * 3600 : $min)) && empty($d['lib'])) continue;   // texto velho: aprovação manual (plantão vence em 12h)
        if (!isset(AUTO_EDS[$d['ed'] ?? ''])) continue;
        if (!empty($d['admNo']) || ($gate && admPrecisa($d) && empty($d['admOk']))) continue; // plantão e Saúde: só depois da Administração
        if (in_array($d['ext'] ?? $d['id'] ?? '', $A['done'], true)) continue;
        if (autoSens($d) && empty($d['libSens'])) continue;
        $pick = $x; break;
      }
      if (!$pick) continue;
      $d = $pick['d']; $nid = bin2hex(random_bytes(6)); $edN = AUTO_EDS[$d['ed']];
      $file = autoArte((string)$d['title'], $edN, '', 'au', $pl ? 'pl' : ($dep === 'bm' ? 'bm' : 'rd'));
      $body = semAvisoIA((string)$d['body']) . (!empty($d['sources']) ? "\nFontes: " . implode('; ', (array)$d['sources']) . '.' : '') . "\nTexto produzido com apoio de inteligência artificial e revisado pela redação da Televisão Studio.";
      $n = ['id' => $nid, 'created' => time(), 'ed' => $d['ed'], 'title' => $d['title'], 'description' => $d['description'] ?? '', 'body' => $body, 'plantao' => $pl, 'head' => false, 'author' => '', 'editor' => '', 'sponsored' => false,
        'video' => $d['video'] ?? '', 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'auto' => $dep] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
      $pb = rd('publico') ?: [];
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      if ($pick['w'] === 'c') { array_splice($cx['drafts'], $pick['i'], 1); wr('caixa', $cx); }
      else array_splice($st['content']['drafts'], $pick['i'], 1);
      $st['content']['draftsPublished'] = array_slice(array_merge([['title' => $d['title'], 'ed' => $d['ed'], 'dep' => $d['dep'] ?? '', 'at' => time(), 'plantao' => $pl, 'story' => false, 'auto' => true]], $st['content']['draftsPublished'] ?? []), 0, 30);
      wr('estado', $st); wr('publico', $pb); bump();
      $A['done'][] = (string)($d['ext'] ?? $d['id'] ?? ''); $A['done'] = array_slice($A['done'], -2000);
      array_unshift($A['pub'], ['id' => $nid, 'dep' => $dep, 'title' => $d['title'], 'ed' => $d['ed'], 'at' => time()] + ($pl ? ['pl' => true] : [])); $A['pub'] = array_slice($A['pub'], 0, 400);
      $did = true;
    }
    if ($did) wr('autopub', $A);
    filaDescarte();
  });
}

/** publica uma matéria do Dr. Paulo Reis (já montada) no painel e no site e registra no departamento */
function prPublicar(array $n, string $ext, string $pauta, string $quem): ?array {
  $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
  if (!is_array($st) || !isset($st['content'])) return null;
  $n['created'] = time(); $n['dep'] = 'pr'; $n['ed'] = 'saude'; $espId = (string)($n['_espera'] ?? ''); unset($n['_espera']);
  if (empty($n['file'])) { $n['file'] = autoArte((string)$n['title'], 'Saúde'); $n['fileKind'] = 'image'; }
  $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
  $st['content']['drafts'] = array_values(array_filter($st['content']['drafts'] ?? [], fn($x) => (string)($x['id'] ?? '') !== (string)($n['_draft'] ?? '-')));
  unset($n['_draft']); wr('estado', $st); wr('publico', $pb); bump();
  $P = prdep(); $hit = false;
  foreach ($P['pub'] as &$x) if (($x['adm'] ?? '') === $n['id'] || ($espId !== '' && ($x['espera'] ?? '') === $espId)) { $x['id'] = $n['id']; unset($x['adm'], $x['espera']); $hit = true; } unset($x);
  if (!$hit) { array_unshift($P['pub'], ['id' => $n['id'], 'title' => $n['title'], 'ext' => $ext, 'at' => time(), 'tags' => $n['tags'] ?? [], 'src' => '', 'pauta' => $pauta]); $P['pub'] = array_slice($P['pub'], 0, 300); }
  foreach ($P['pautas'] as &$x) if ($pauta !== '' && ($x['id'] ?? '') === $pauta) { $x['st'] = 'publicada'; $x['news'] = $n['id']; $x['at'] = time(); } unset($x);
  array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => $quem . ' publicou: “' . mb_substr($n['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P);
  return $n;
}

/* ---------- Dr. Paulo Reis: 1 matéria automática por dia; as outras esperam o dono (publicam sozinhas às 20h) ---------- */
function prAutoHoje(array $P): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($P['pub'] as $x) if (!empty($x['auto']) && (new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
/** manda a matéria (já revisada) para "Esperando a sua aprovação" na aba Dr. Paulo Reis */
function prParaEspera(array &$P, array $n, string $chave, string $motivo): string {
  $cx = rd('caixa') ?: ['msgs' => [], 'comments' => [], 'drafts' => []]; $did = bin2hex(random_bytes(6));
  $cx['drafts'][] = ['id' => $did, 'ext' => 'pr-' . ($n['ext'] ?? $chave), 'created' => time(), 'title' => $n['title'] ?? '', 'description' => $n['description'] ?? '', 'body' => $n['body'] ?? '', 'ed' => 'saude', 'dep' => 'pr', 'org' => '', 'plantao' => false, 'head' => false, 'sugHead' => false,
    'sources' => [], 'video' => $n['video'] ?? '', 'file' => $n['file'] ?? '', 'tags' => $n['tags'] ?? [], 'ia' => 'aprovado', 'iaNote' => $motivo, 'textoOk' => false, 'img' => ['stock' => 'indisponivel'], 'imgChoice' => '', 'arte' => ['v' => 0, 'st' => 'aprovada', 'note' => 'Arte gerada pelo painel a partir do título.'], 'arteOk' => false, 'esperaAuto' => time()];
  $cx['drafts'] = array_slice($cx['drafts'], -80); wr('caixa', $cx);
  foreach ($P['pub'] as &$x) if (($x['adm'] ?? '') === $chave) { unset($x['adm']); $x['espera'] = $did; } unset($x);
  return $did;
}
/** às 20h: a matéria manual que o dono não aprovou é publicada sozinha (uma por vez) */
function prFallback(): ?string {
  $h = (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G'); if ($h < 20) return null;
  return locked(function () {
    $tz = new DateTimeZone('America/Sao_Paulo'); $hoje = (new DateTime('now', $tz))->format('Y-m-d');
    $cx = rd('caixa') ?: []; $pick = null;
    foreach (($cx['drafts'] ?? []) as $k => $d) if (($d['dep'] ?? '') === 'pr' && !empty($d['esperaAuto']) && (new DateTime('@' . (int)$d['esperaAuto']))->setTimezone($tz)->format('Y-m-d') === $hoje) { $pick = $k; break; }
    if ($pick === null) return null;
    $d = $cx['drafts'][$pick]; array_splice($cx['drafts'], $pick, 1); wr('caixa', $cx);
    $P = prdep(); $sign = trim((string)($P['cfg']['sign'] ?? '')) ?: PR_SIGN;
    $n = ['id' => bin2hex(random_bytes(6)), 'title' => $d['title'] ?? '', 'description' => $d['description'] ?? '', 'body' => $d['body'] ?? '', 'plantao' => false, 'head' => false, 'author' => $sign, 'editor' => '', 'sponsored' => false, 'video' => $d['video'] ?? '', 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'tags' => $d['tags'] ?? [], '_espera' => (string)$d['id']] + (!empty($d['file']) ? ['file' => $d['file'], 'fileKind' => 'image'] : []);
    $r = prPublicar($n, (string)($d['ext'] ?? ''), '', 'Publicação automática das 20h (sem aprovação do dono até esse horário)');
    if ($r) { $A = admdep(); admAlert($A, 'baixo', 'A matéria manual do Dr. Paulo Reis de hoje não foi aprovada até as 20h e foi publicada sozinha: “' . mb_substr($r['title'], 0, 100) . '”. Confira se está tudo certo.', 10, $r['id']); wr('admdep', $A); return $r['id']; }
    return null;
  });
}

/* ---------- Plano de crescimento da publicação (aprovado pelo dono em 24/12/2026) ---------- */
const PLANO_INICIO = '2026-12-24';
const PLANO = [ // [a partir de, total por dia, Redação, Brasília e Mundo, Sertanejo, Dr. Paulo, DM2 em foco, Saúde & Bem-estar] — DM2 entrou em 26/12/2026 com 2 por dia, tirados da Redação; Saúde & Bem-estar entrou em 29/12/2026 e Famosos & TV em 30/12/2026, cada um com 3 por dia, somados ao total (aprovado pelo dono)
  ['2026-12-24', 21, 5, 3, 3, 2, 2, 3, 3],
  ['2027-02-24', 31, 10, 5, 5, 3, 2, 3, 3],
  ['2027-04-24', 41, 16, 7, 6, 4, 2, 3, 3],
  ['2027-06-24', 51, 23, 10, 6, 4, 2, 3, 3],
];
function planoInfo(): array {
  $A = autoCfg(); $pl = $A['plano'] ?? []; $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
  $ad = (array)($pl['adiar'] ?? []); $i = 0;
  foreach (PLANO as $k => $f) { $ini = $ad[$k] ?? $f[0]; if ($hoje >= $ini) $i = $k; else break; }
  $prox = null; if (isset(PLANO[$i + 1])) { $f = PLANO[$i + 1]; $prox = ['fase' => $i + 1, 'data' => $ad[$i + 1] ?? $f[0], 'total' => $f[1], 'adiada' => isset($ad[$i + 1])]; }
  return ['fase' => $i, 'atual' => PLANO[$i], 'prox' => $prox, 'aplicada' => (int)($pl['aplicada'] ?? -1), 'hoje' => $hoje];
}
/** aplica os limites da fase atual (só quando a fase muda; ajustes manuais no painel valem até a próxima fase) */
function planoAplicar(): void {
  if (!file_exists($GLOBALS['D'] . '/.migr-dm2-1')) locked(function () { // DM2 em foco (26/12/2026): 2 matérias por dia saem da cota da Redação
    if (file_exists($GLOBALS['D'] . '/.migr-dm2-1')) return;
    $A = autoCfg(); if (isset($A['cfg']['rd']['perDay'])) { $A['cfg']['rd']['perDay'] = max(1, (int)$A['cfg']['rd']['perDay'] - 2); wr('autopub', $A); }
    $M = dm2dep(); $M['cfg']['perDay'] = 2; wr('dm2dep', $M);
    $D = admdep(); admLog($D, 10, 'Novo departamento DM2 em foco: 2 matérias por dia, tiradas da cota da Redação (o total do plano não mudou).'); wr('admdep', $D);
    @file_put_contents($GLOBALS['D'] . '/.migr-dm2-1', (string)time());
  });
  if (!file_exists($GLOBALS['D'] . '/.migr-sb-1')) locked(function () { // Saúde & Bem-estar (29/12/2026): 3 matérias por dia, somadas ao total do plano
    if (file_exists($GLOBALS['D'] . '/.migr-sb-1')) return;
    $M = sbdep(); $M['cfg']['perDay'] = 3; wr('sbdep', $M);
    $D = admdep(); admLog($D, 10, 'Novo departamento Saúde & Bem-estar: 3 matérias por dia, somadas ao plano (agora 18 por dia).'); wr('admdep', $D);
    @file_put_contents($GLOBALS['D'] . '/.migr-sb-1', (string)time());
  });
  if (!file_exists($GLOBALS['D'] . '/.migr-fm-1')) locked(function () { // Famosos & TV (30/12/2026): 3 matérias por dia, somadas ao total do plano
    if (file_exists($GLOBALS['D'] . '/.migr-fm-1')) return;
    $M = fmdep(); $M['cfg']['perDay'] = 3; wr('fmdep', $M);
    $D = admdep(); admLog($D, 10, 'Novo departamento Famosos & TV: 3 matérias por dia, somadas ao plano (agora 21 por dia), com aprovação de 2 advogados.'); wr('admdep', $D);
    @file_put_contents($GLOBALS['D'] . '/.migr-fm-1', (string)time());
  });
  if (!file_exists($GLOBALS['D'] . '/.migr-stwa-1')) locked(function () { // pedido do dono (31/12/2026): WhatsApp do portal no story "STUDIO" da landing page, salvo antes das caixinhas
    if (file_exists($GLOBALS['D'] . '/.migr-stwa-1')) return;
    $ids = ['96995ad16560', 'lp-96995ad16560']; $n = 0;
    $fix = function ($L) use ($ids, &$n) { if (!is_array($L)) return $L; foreach ($L as $i => $x) if (is_array($x) && in_array((string)($x['id'] ?? ''), $ids, true) && !isset($x['useWa'])) { $L[$i]['useWa'] = true; $L[$i]['wa'] = '5562994678645'; $L[$i]['waText'] = ''; if (!empty($x['link']) && !isset($x['useLink'])) $L[$i]['useLink'] = true; $n++; } return $L; };
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true);
    if (is_array($st) && isset($st['content'])) { foreach (['lpstories', 'stories'] as $k) if (isset($st['content'][$k])) $st['content'][$k] = $fix($st['content'][$k]); wr('estado', $st); }
    $pb = rd('publico') ?: []; if ($pb) { foreach (['lpstories', 'stories'] as $k) if (isset($pb[$k])) $pb[$k] = $fix($pb[$k]); wr('publico', $pb); }
    if ($n) bump();
    @file_put_contents($GLOBALS['D'] . '/.migr-stwa-1', (string)$n);
  });
  if (!file_exists($GLOBALS['D'] . '/.migr-wa-1')) locked(function () { // WhatsApp comercial definido pelo dono (31/12/2026)
    if (file_exists($GLOBALS['D'] . '/.migr-wa-1')) return;
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
    if (is_array($st) && isset($st['content'])) {
      $tel = fn($x) => preg_match('/3333-?0000/', (string)$x) ? '' : $x; // tira o telefone de exemplo
      $st['content']['settings']['whatsapp'] = '62994678645'; $st['content']['settings']['phone'] = $tel($st['content']['settings']['phone'] ?? ''); wr('estado', $st);
      if (isset($pb['settings']) && is_array($pb['settings'])) { $pb['settings']['whatsapp'] = '62994678645'; $pb['settings']['phone'] = $tel($pb['settings']['phone'] ?? ''); wr('publico', $pb); }
      bump();
    }
    @file_put_contents($GLOBALS['D'] . '/.migr-wa-1', (string)time());
  });
  $I = planoInfo(); if ($I['aplicada'] === $I['fase']) return;
  locked(function () use ($I) {
    $f = $I['atual'];
    $A = autoCfg(); $A['cfg']['rd']['perDay'] = $f[2]; $A['cfg']['bm']['perDay'] = $f[3]; $A['plano'] = ($A['plano'] ?? []) + ['inicio' => PLANO_INICIO]; $A['plano']['aplicada'] = $I['fase']; wr('autopub', $A);
    $S = sjdep(); $S['cfg']['perDay'] = $f[4]; wr('sjdep', $S);
    $P = prdep(); $P['cfg']['perDay'] = $f[5]; wr('prdep', $P);
    $M = dm2dep(); $M['cfg']['perDay'] = $f[6]; wr('dm2dep', $M);
    $M = sbdep(); $M['cfg']['perDay'] = $f[7]; wr('sbdep', $M);
    $M = fmdep(); $M['cfg']['perDay'] = $f[8]; wr('fmdep', $M);
    $D = admdep(); admLog($D, 10, 'Plano de publicação: fase de ' . $f[1] . ' matérias por dia aplicada (Redação ' . $f[2] . ', Brasília e Mundo ' . $f[3] . ', Sertanejo ' . $f[4] . ', Dr. Paulo ' . $f[5] . ', DM2 em foco ' . $f[6] . ', Saúde & Bem-estar ' . $f[7] . ', Famosos & TV ' . $f[8] . ').');
    if ($I['fase'] > 0) admAlert($D, 'medio', 'Hoje a publicação subiu para ' . $f[1] . ' matérias por dia, como previsto no plano. Confira no Search Console se o portal segue crescendo.', 12);
    wr('admdep', $D);
  });
}
/** avisos do plano: 7 dias antes de cada aumento e a conferência do Search Console a cada 15 dias */
function planoAvisos(): void {
  $I = planoInfo(); $hoje = $I['hoje'];
  locked(function () use ($I, $hoje) {
    $D = admdep(); $D['avisos'] = $D['avisos'] ?? []; $mud = false;
    if ($I['prox']) { $px = $I['prox']; $k = 'pre-' . $px['fase'] . '-' . $px['data'];
      if ($hoje >= (new DateTime($px['data']))->modify('-7 days')->format('Y-m-d') && empty($D['avisos'][$k])) {
        admAlert($D, 'medio', 'Em ' . date('d/m/Y', strtotime($px['data'])) . ' a publicação do portal sobe para ' . $px['total'] . ' matérias por dia. Antes, confira no Search Console se o portal está crescendo. Se quiser segurar, toque em “Adiar 15 dias” no quadro do plano, na Visão geral.', 12);
        $D['avisos'][$k] = time(); $mud = true; } }
    $dias = (int)(new DateTime(PLANO_INICIO))->diff(new DateTime($hoje))->days; $ciclo = intdiv($dias, 15);
    if ($ciclo >= 1) { $k = 'gsc-' . $ciclo; if (empty($D['avisos'][$k])) {
      admAlert($D, 'medio', 'Hora de conferir o Google Search Console (a cada 15 dias): veja cliques, impressões e páginas indexadas do portal. Se os números caírem, segure o próximo aumento de matérias.', 12);
      $D['avisos'][$k] = time(); $mud = true; } }
    if ($mud) { $D['avisos'] = array_slice($D['avisos'], -60, null, true); wr('admdep', $D); }
  });
}

/* ---------- Departamento Administração: 15 agentes (jornalistas, advogados e administradores) revisam tudo ---------- */
function admdep(): array {
  $A = rd('admdep') ?: [];
  $A['cfg'] = ($A['cfg'] ?? []) + ['gate' => true, 'start' => time()];
  foreach (['fila', 'rev', 'log', 'alertas', 'rel', 'retiradas'] as $k) $A[$k] = $A[$k] ?? [];
  return $A;
}
/** revisão antes de publicar ligada (plantão, Saúde e Dr. Paulo Reis) */
function admGate(): bool { $A = rd('admdep') ?: []; return !isset($A['cfg']['gate']) || !empty($A['cfg']['gate']); }
function admLog(array &$A, int $ag, string $m): void { array_unshift($A['log'], ['t' => time(), 'ag' => max(0, min(14, $ag)), 'm' => mb_substr($m, 0, 220)]); $A['log'] = array_slice($A['log'], 0, 80); }
function admAlert(array &$A, string $nivel, string $m, int $ag = 10, string $nid = ''): void {
  array_unshift($A['alertas'], ['id' => bin2hex(random_bytes(4)), 't' => time(), 'nivel' => in_array($nivel, ['baixo', 'medio', 'alto'], true) ? $nivel : 'medio', 'm' => mb_substr($m, 0, 400), 'ag' => $ag, 'nid' => $nid, 'visto' => false]);
  $A['alertas'] = array_slice($A['alertas'], 0, 80);
}
/** aplica uma mudança numa notícia publicada (no painel e no site); devolve a notícia ou null */
function admNewsEdit(string $id, callable $fn): ?array {
  $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
  if (!is_array($st) || !isset($st['content'])) return null;
  $got = null;
  foreach (($st['content']['news'] ?? []) as $i => $n) if (($n['id'] ?? '') === $id) { $r = $fn($n); if ($r === false) array_splice($st['content']['news'], $i, 1); else $st['content']['news'][$i] = $r; $got = $n; break; }
  foreach (($pb['news'] ?? []) as $i => $n) if (($n['id'] ?? '') === $id) { $r = $fn($n); if ($r === false) array_splice($pb['news'], $i, 1); else $pb['news'][$i] = $r; $got = $got ?? $n; break; }
  if ($got === null) return null;
  wr('estado', $st); wr('publico', $pb); bump();
  return $got;
}
function admFix(array $n, array $fix): array {
  if (($fix['capa'] ?? '') !== '' && empty($n['file'])) { // capa para matéria sem imagem: a arte JPG 1200x675 da equipe de imagens, ou a arte do portal
    require_once __DIR__ . '/seo-base.php'; $og = ($fix['capa'] === 'og' && !empty($n['id'])) ? tvs_og_file((string)$n['id']) : '';
    $n['file'] = $og !== '' ? $og : autoArte((string)($n['title'] ?? ''), 'Saúde'); $n['fileKind'] = 'image';
  }
  foreach (['title' => 140, 'description' => 300, 'body' => 20000] as $k => $max) {
    $v = trim(strip_tags((string)($fix[$k] ?? ''))); if ($v !== '') $n[$k] = mb_substr($v, 0, $max);
  }
  return $n;
}
function admUrl(string $id, string $title): string {
  $sl = strtr(mb_strtolower($title, 'UTF-8'), ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','é'=>'e','ê'=>'e','í'=>'i','ó'=>'o','ô'=>'o','õ'=>'o','ú'=>'u','ü'=>'u','ç'=>'c']);
  $sl = trim((string)preg_replace('/[^a-z0-9]+/', '-', $sl), '-'); if (strlen($sl) > 70) $sl = rtrim(substr($sl, 0, 70), '-');
  return 'https://portaltelevisaostudio.com.br/noticia.php?n=' . ($sl ?: 'noticia') . '-' . $id;
}
/** rascunhos que só saem depois da Administração: plantão e Saúde */
function admPrecisa(array $d): bool { return !empty($d['plantao']) || ($d['ed'] ?? '') === 'saude'; }

/* ---------- Departamento DM2 em foco: 9 agentes (4 jornalistas, 4 de marketing e o chefe) — tudo sobre diabetes, principalmente o tipo 2 ---------- */
const DM2_SIGN = 'Redação DM2 em foco · Televisão Studio';
const DM2_AVISO = 'Conteúdo informativo: não substitui a consulta médica. Não mude nem suspenda remédios por conta própria; converse com o seu médico.';
const DM2_TEMAS = ['Diabetes tipo 2', 'Cirurgia metabólica', 'Complicações', 'Dicas', 'Políticas públicas', 'Direitos', 'Benefícios', 'Pesquisa', 'Prevenção'];
function dm2dep(): array {
  $P = rd('dm2dep') ?: [];
  $P['cfg'] = ($P['cfg'] ?? []) + ['on' => true, 'perDay' => 2, 'start' => time()];
  foreach (['done', 'pub', 'log'] as $k) $P[$k] = $P[$k] ?? [];
  return $P;
}
function dm2Today(array $P): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($P['pub'] as $x) if ((new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
function dm2Can(array $P, bool $why = false) {
  $h = (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G'); $r = true;
  if (dm2Today($P) >= (int)$P['cfg']['perDay']) $r = 'Limite de matérias de hoje atingido.';
  elseif (!gradeLivre('dm2', dm2Today($P))) $r = gradeMotivo('dm2', dm2Today($P));
  return $why ? $r : $r === true;
}
/* ---------- Departamento Saúde & Bem-estar (29/12/2026): 3 matérias por dia de saúde em geral, com revisão médica, jurídica e de checagem antes de publicar ---------- */
const SB_SIGN = 'Redação Saúde & Bem-estar · Televisão Studio';
const SB_AVISO = 'Conteúdo informativo: não substitui a consulta com um profissional de saúde. Em caso de sintomas, procure atendimento; em emergência, ligue 192 (Samu).';
const SB_TEMAS = ['Prevenção e vacinas', 'Saúde da mulher', 'Saúde do homem', 'Saúde da criança', 'Saúde do idoso', 'Saúde mental', 'Alimentação e atividade física', 'Doenças da estação', 'SUS e serviços em Goiás', 'Alertas e Anvisa', 'Bem-estar'];
/** fontes oficiais públicas (pelo menos 1 por matéria) */
const SB_OFICIAIS = '~(^|\.)(gov\.br|saude\.go\.gov\.br|goias\.gov\.br|goiania\.go\.gov\.br|anvisa\.gov\.br|fiocruz\.br|inca\.gov\.br|ibge\.gov\.br|ebc\.com\.br|who\.int|paho\.org|cdc\.gov|nih\.gov|camara\.leg\.br|senado\.leg\.br|planalto\.gov\.br|conass\.org\.br|conasems\.org\.br|ans\.gov\.br|cfm\.org\.br)$~';
/** expressões proibidas em matéria de saúde (ética médica e propaganda enganosa) */
const SB_PROIBIDO = ['cura garantida', 'cura definitiva', 'milagre', 'milagros', '100% eficaz', '100% eficiente', 'sem efeitos colaterais', 'resultado garantido', 'emagreça rápido', 'perca peso rápido', 'remédio natural que cura', 'substitui o médico', 'dispensa o médico', 'antes e depois'];
function sbdep(): array {
  $P = rd('sbdep') ?: [];
  $P['cfg'] = ($P['cfg'] ?? []) + ['on' => true, 'perDay' => 3, 'start' => time()];
  foreach (['done', 'pub', 'log'] as $k) $P[$k] = $P[$k] ?? [];
  return $P;
}
function sbToday(array $P): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($P['pub'] as $x) if ((new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
function sbCan(array $P, bool $why = false) {
  $r = true;
  if (sbToday($P) >= (int)$P['cfg']['perDay']) $r = 'Limite de matérias de hoje atingido.';
  elseif (!gradeLivre('sb', sbToday($P))) $r = gradeMotivo('sb', sbToday($P));
  return $why ? $r : $r === true;
}
/** confere as regras do departamento antes de publicar; devolve o motivo da recusa ou '' */
function sbConfere(string $title, string $desc, string $body, array $fontes): string {
  $hosts = []; $ofi = false;
  foreach ($fontes as $f) { $h = strtolower((string)parse_url($f['url'], PHP_URL_HOST)); $h = preg_replace('/^www\./', '', $h); $base = implode('.', array_slice(explode('.', $h), -3)); $hosts[$base] = 1; if (preg_match(SB_OFICIAIS, $h)) $ofi = true; }
  if (count($hosts) < 3) return 'Recusada: são precisas pelo menos 3 fontes de instituições diferentes.';
  if (!$ofi) return 'Recusada: falta pelo menos 1 fonte oficial pública (Ministério da Saúde, Anvisa, Fiocruz, Secretarias de Saúde, OMS/OPAS e similares).';
  $txt = mb_strtolower($title . ' ' . $desc . ' ' . $body, 'UTF-8');
  foreach (SB_PROIBIDO as $w) if (mb_strpos($txt, $w) !== false) return 'Recusada pela revisão de ética médica: expressão proibida (“' . $w . '”).';
  $pal = count(preg_split('/\s+/u', trim($body)));
  if ($pal < 350) return 'Recusada: o texto precisa ter pelo menos 350 palavras (tem ' . $pal . ').';
  if (preg_match('/\b\d+(,\d+)?\s?(mg|mcg|ml|ui|comprimidos?|gotas)\b/iu', $body)) return 'Recusada pela revisão de ética médica: a matéria não pode indicar dose de remédio.';
  return '';
}
/* ---------- Departamento Famosos & TV (30/12/2026): entretenimento só com fato oficial, sem vida íntima, aprovado por 2 advogados antes de publicar ---------- */
const FM_SIGN = 'Redação Famosos & TV · Televisão Studio';
const FM_AVISO = 'A Televisão Studio publica sobre famosos apenas informações divulgadas oficialmente pelos próprios artistas, assessorias, emissoras, plataformas e gravadoras. Não publicamos boatos nem a vida íntima de ninguém. Direito de resposta e correções: pelos canais de contato do portal.';
const FM_TEMAS = ['Novelas', 'Reality shows', 'Música e lançamentos', 'Streaming e cinema', 'Famosos de Goiás', 'Prêmios e festivais', 'TV e bastidores oficiais', 'Agenda de shows e turnês'];
/** sem boato, sem vida íntima, sem linguagem de fofoca (o portal recusa sozinho) */
const FM_PROIBIDO = ['dizem que', 'fontes próximas', 'pessoas próximas', 'fonte próxima', 'segundo rumores', 'rumor', 'boato', 'fofoca', 'teria traído', 'traição', 'traiu', 'affair', 'caso extraconjugal', 'amante', 'suposto romance', 'supostamente', 'flagra', 'flagrado', 'flagrada', 'clima tenso', 'climão', 'treta', 'barraco', 'alfinet', 'indireta', 'nudes', 'vazad', 'vida íntima', 'vida sexual', 'detox', 'antes e depois', 'harmonização', 'peso', 'engordou', 'emagreceu', 'gordo', 'gorda', 'magreza', 'internad', 'diagnóstic', 'doença', 'gravidez', 'grávida', 'gestante', 'separação', 'separaram', 'divórcio', 'reatou', 'reataram', 'ficante', 'beijo', 'pegação', 'polêmica', 'polêmico', 'escândalo', 'chocante', 'detonou', 'humilhou', 'web não perdoa', 'internautas detonam', 'você não vai acreditar'];
/** expressões que só entram se a matéria disser que foi anúncio oficial do próprio famoso (casamento, nascimento, gravidez etc.) */
const FM_OFICIAL_OK = ['anunciou', 'anunciaram', 'divulgou', 'divulgaram', 'comunicado oficial', 'nota oficial', 'informou', 'confirmou em', 'confirmaram em', 'perfil oficial', 'assessoria'];
function fmdep(): array {
  $P = rd('fmdep') ?: [];
  $P['cfg'] = ($P['cfg'] ?? []) + ['on' => true, 'perDay' => 3, 'start' => time()];
  foreach (['done', 'pub', 'log'] as $k) $P[$k] = $P[$k] ?? [];
  return $P;
}
function fmToday(array $P): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($P['pub'] as $x) if ((new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
function fmCan(array $P, bool $why = false) {
  $r = true;
  if (fmToday($P) >= (int)$P['cfg']['perDay']) $r = 'Limite de matérias de hoje atingido.';
  elseif (!gradeLivre('fm', fmToday($P))) $r = gradeMotivo('fm', fmToday($P));
  return $why ? $r : $r === true;
}
/** confere as regras jurídicas e editoriais antes de publicar; devolve o motivo da recusa ou '' */
function fmConfere(string $title, string $desc, string $body, array $fontes, array $jur): string {
  $hosts = [];
  foreach ($fontes as $f) { $h = strtolower((string)parse_url($f['url'], PHP_URL_HOST)); $h = preg_replace('/^www\./', '', $h); $hosts[implode('.', array_slice(explode('.', $h), -3))] = 1;
    if (preg_match('~(^|\.)(instagram|facebook|tiktok|x|twitter|threads)\.(com|net)$~', $h)) return 'Recusada: fonte de rede social não é aceita como link; use o site oficial, a nota da assessoria, da emissora, da plataforma ou da gravadora.'; }
  if (count($hosts) < 2) return 'Recusada: são precisas pelo menos 2 fontes de instituições diferentes, com a oficial primeiro.';
  $ok = 0; foreach ($jur as $j) if (preg_match('/^APROVADO\b/u', (string)($j['parecer'] ?? ''))) $ok++;
  if (count($jur) < 2 || $ok < 2) return 'Recusada: a matéria precisa do parecer APROVADO dos 2 advogados (campo juridico).';
  $txt = mb_strtolower($title . ' ' . $desc . ' ' . $body, 'UTF-8');
  foreach (FM_PROIBIDO as $w) if (preg_match('/(?<![\p{L}])' . preg_quote($w, '/') . '/u', $txt)) { // começo de palavra: "amante" não pega "diamante"
    $oficial = false; foreach (FM_OFICIAL_OK as $o) if (mb_strpos($txt, $o) !== false) $oficial = true;
    if (in_array($w, ['gravidez', 'grávida', 'gestante', 'separação', 'separaram', 'divórcio', 'internad', 'doença', 'diagnóstic'], true) && $oficial) return 'Recusada pela revisão jurídica: o departamento não trata de gravidez, relacionamento ou saúde de famosos, mesmo quando anunciados (regra do dono: nada de vida íntima).';
    return 'Recusada pela revisão jurídica: expressão proibida (“' . $w . '”). Sem boato, sem vida íntima e sem linguagem de fofoca.';
  }
  if (preg_match('/["“][^"”]{160,}["”]/u', $body)) return 'Recusada pela revisão jurídica: citação longa demais (direito autoral). Use no máximo uma citação curta.';
  $pal = count(preg_split('/\s+/u', trim($body)));
  if ($pal < 300) return 'Recusada: o texto precisa ter pelo menos 300 palavras (tem ' . $pal . ').';
  return '';
}

/** kit de stories (marketing) de uma matéria: fica só no painel, separado da matéria */
function kitLimpo($k): ?array {
  if (!is_array($k)) return null;
  $t = fn($v, $n) => mb_substr(trim(preg_replace('/\s+/u', ' ', strip_tags((string)$v))), 0, $n);
  $telas = [];
  foreach (array_slice((array)($k['telas'] ?? []), 0, 4) as $x) { if (!is_array($x)) continue; $a = $t($x['titulo'] ?? '', 70); $b = $t($x['texto'] ?? '', 240); if ($a !== '' || $b !== '') $telas[] = ['titulo' => $a, 'texto' => $b]; }
  $g = $t($k['gancho'] ?? '', 110); if ($g === '' || !$telas) return null;
  return ['gancho' => $g, 'apoio' => $t($k['apoio'] ?? '', 120), 'telas' => $telas, 'cta' => $t($k['cta'] ?? '', 80) ?: 'Leia a matéria completa no portal', 'legenda' => mb_substr(trim(strip_tags((string)($k['legenda'] ?? ''))), 0, 900), 'hashtags' => $t($k['hashtags'] ?? '', 220)];
}
/** pauta do DM2 para o programa Paulo Reis TV: roteiro (8 min ou mais) e kit de artes horizontais */
function dm2PautaLimpa(array $in): array {
  $t = fn($v, $n) => mb_substr(trim(preg_replace('/[ \t]+/u', ' ', strip_tags((string)$v))), 0, $n);
  $fontes = [];
  foreach (array_slice((array)($in['fontes'] ?? []), 0, 8) as $f) { if (!is_array($f)) continue; $u = (string)($f['url'] ?? ''); if (!preg_match('~^https://[^\s"<>]{4,400}$~', $u)) continue; $fontes[] = ['nome' => $t($f['nome'] ?? '', 160) ?: (string)parse_url($u, PHP_URL_HOST), 'url' => $u]; }
  $r = (array)($in['roteiro'] ?? []); $pontos = [];
  foreach (array_slice((array)($r['pontos'] ?? []), 0, 6) as $x) { if (!is_array($x)) continue; $a = $t($x['titulo'] ?? '', 90); $b = $t($x['texto'] ?? '', 1600); if ($a === '' && $b === '') continue; $pontos[] = ['titulo' => $a, 'texto' => $b, 'comentario' => $t($x['comentario'] ?? '', 400)]; }
  $pergs = [];
  foreach (array_slice((array)($r['perguntas'] ?? []), 0, 5) as $x) { if (!is_array($x)) continue; $q = $t($x['pergunta'] ?? '', 200); $a = $t($x['resposta'] ?? '', 800); if ($q !== '') $pergs[] = ['pergunta' => $q, 'resposta' => $a]; }
  $k = (array)($in['tvkit'] ?? []); $telas = [];
  foreach (array_slice((array)($k['telas'] ?? []), 0, 5) as $x) { if (!is_array($x)) continue; $a = $t($x['titulo'] ?? '', 70); $b = $t($x['texto'] ?? '', 220); if ($a !== '' || $b !== '') $telas[] = ['titulo' => $a, 'texto' => $b]; }
  return ['titulo' => $t($in['titulo'] ?? '', 140), 'linha' => $t($in['linha'] ?? '', 260), 'tema' => in_array($in['tema'] ?? '', DM2_TEMAS, true) ? $in['tema'] : 'Diabetes tipo 2', 'fontes' => $fontes,
    'roteiro' => ['duracao' => max(8, min(20, (int)($r['duracao'] ?? 8))), 'abertura' => $t($r['abertura'] ?? '', 1200), 'contexto' => $t($r['contexto'] ?? '', 2500), 'pontos' => $pontos, 'perguntas' => $pergs, 'fechamento' => $t($r['fechamento'] ?? '', 900)],
    'tvkit' => ['titulo' => $t($k['titulo'] ?? '', 110) ?: $t($in['titulo'] ?? '', 110), 'subtitulo' => $t($k['subtitulo'] ?? '', 140), 'telas' => $telas]];
}
function dm2PautaOk(array $x): string {
  if ($x['titulo'] === '' || !$x['fontes']) return 'Faltam titulo ou fontes (pelo menos uma, com url https).';
  if ($x['roteiro']['abertura'] === '' || $x['roteiro']['contexto'] === '' || count($x['roteiro']['pontos']) < 3 || $x['roteiro']['fechamento'] === '') return 'O roteiro precisa de abertura, contexto, pelo menos 3 pontos e fechamento.';
  if (count($x['tvkit']['telas']) < 3) return 'O kit da TV precisa de pelo menos 3 telas.';
  return '';
}
/** kit de stories automático, montado só com o texto já publicado da matéria (nada novo, nada inventado) */
function kitAuto(array $n, string $dep): ?array {
  $cut = function (string $t, int $m) { $t = trim(preg_replace('/\s+/u', ' ', strip_tags($t))); if (mb_strlen($t) <= $m) return $t;
    $c = mb_substr($t, 0, $m - 1); $p = mb_strrpos($c, '. '); if ($p !== false && $p > $m * 0.5) return mb_substr($c, 0, $p + 1);
    $sp = mb_strrpos($c, ' '); return rtrim(mb_substr($c, 0, $sp ?: $m - 1), ' ,;:') . '…'; };
  $par = [];
  foreach (preg_split('/\n\s*\n|\n/u', (string)($n['body'] ?? '')) as $x) { $x = trim($x); if ($x === '' || preg_match('/^(Fontes?:|Fonte |Texto produzido|Imagem:|Atenção:|Conteúdo informativo|Aviso|Leia também)/ui', $x)) continue; $par[] = $x; }
  if (!$par) return null;
  $tt = $dep === 'sj' || $dep === 'cul' ? ['O evento', 'Detalhes', 'Serviço'] : ['Entenda', 'Detalhes', 'Saiba mais'];
  $sel = count($par) >= 3 ? [$par[0], $par[1], $par[count($par) - 1]] : $par; $telas = [];
  foreach (array_values($sel) as $i => $x) $telas[] = ['titulo' => $tt[$i], 'texto' => $cut($x, 240)];
  $H = ['rd' => '#goias #goiania #noticias #televisaostudio', 'bm' => '#brasilia #brasil #noticias #politica #televisaostudio', 'sj' => '#sertanejo #rodeio #goias #shows #televisaostudio', 'cul' => '#agendacultural #cultura #goiania #goias #televisaostudio'];
  $desc = trim((string)($n['description'] ?? ''));
  return ['gancho' => $cut((string)$n['title'], 110), 'apoio' => $desc !== '' ? $cut($desc, 120) : '', 'telas' => $telas, 'cta' => 'Leia a matéria completa no portal', 'legenda' => $cut($desc !== '' ? $desc : $par[0], 600), 'hashtags' => $H[$dep] ?? '#televisaostudio'];
}

/* ---------- STUDIO NA MÍDIA: banco de fotos e vídeos da Televisão Studio e conteúdo comercial diário (Reels, Post e Stories) ---------- */
const SM_INCL = ['podcast' => "Estúdio montado com cenário e iluminação profissional\n3 câmeras e microfones profissionais\nOperador técnico durante toda a gravação\nEdição simples: corte do início e do final e correções feitas durante a gravação\nArquivo final em vídeo, em alta qualidade", 'programa' => "Cenário de TV montado com iluminação profissional\n3 câmeras e microfones profissionais\nOperador técnico durante toda a gravação\nEdição simples: corte do início e do final e correções feitas durante a gravação\nPrograma entregue em vídeo, em alta qualidade", 'midias' => "Espaço com chroma-key\nFundo infinito branco\nVideomaker da Televisão Studio durante a gravação\nIluminação e microfones profissionais\nVídeos na vertical (9:16), prontos para as redes sociais", 'plus' => "Tudo do Mídias Sociais: chroma-key, fundo infinito branco e videomaker\nGravação de cortes de podcast\nTécnico de gravação durante toda a gravação, como no podcast e no programa\nIluminação e microfones profissionais\nVídeos na vertical (9:16), prontos para as redes sociais"];
function smdep(): array {
  $S = rd('smidia') ?: [];
  return $S + ['fotos' => [], 'videos' => [], 'conteudos' => [], 'cfg' => ['link' => 'alterna', 'on' => true], 'log' => []];
}
function smPode(array $u): bool { // dono ou colaborador com a permissão STUDIO NA MÍDIA
  if (($u['role'] ?? '') === 'owner') return true;
  $S0 = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: [];
  foreach (($S0['team'] ?? []) as $tm) if (strtolower((string)($tm['user'] ?? '')) === strtolower((string)($u['user'] ?? ''))) return in_array('studiomidia', (array)($tm['perms'] ?? []), true);
  return false;
}
function smHoje(): string { return (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'); }
function smLog(array &$S, int $ag, string $m): void { array_unshift($S['log'], ['t' => time(), 'ag' => $ag, 'm' => mb_substr($m, 0, 200)]); $S['log'] = array_slice($S['log'], 0, 80); }
function smTxt($v, int $n): string { return mb_substr(trim(preg_replace('/[ \t]+/u', ' ', strip_tags((string)$v))), 0, $n); }
function smTags($v): string { if (is_array($v)) $v = implode(' ', array_map(fn($x) => is_scalar($x) ? (string)$x : '', $v)); $o = []; foreach (preg_split('/[\s,]+/u', mb_strtolower((string)$v)) as $t) { if ($t === 'array' || $t === '#array') continue; $t = preg_replace('/[^#\p{L}\p{N}_]/u', '', $t); if ($t === '') continue; if ($t[0] !== '#') $t = '#' . $t; if (mb_strlen($t) > 2 && !in_array($t, $o, true)) $o[] = $t; } return implode(' ', array_slice($o, 0, 8)); }
function kitGravar(string $dep, string $ext, string $title, array $kit, string $nid = ''): void {
  locked(function () use ($dep, $ext, $title, $kit, $nid) {
    $K = rd('kits') ?: []; $key = $dep . ':' . $ext; $old = $K[$key] ?? [];
    $K[$key] = ['dep' => $dep, 'ext' => $ext, 'title' => $title, 'nid' => $nid !== '' ? $nid : (string)($old['nid'] ?? ''), 'at' => (int)($old['at'] ?? time()), 'upd' => time(), 'kit' => $kit];
    if (count($K) > 400) { uasort($K, fn($a, $b) => ($b['at'] ?? 0) <=> ($a['at'] ?? 0)); $K = array_slice($K, 0, 400, true); }
    wr('kits', $K);
  });
}

/* ---------- Guia Gastronômico: lista geral grátis + TOP 10 de parceiros pagos (contrato de 1 a 12 meses) ---------- */
const GUIA_CATS = [
  ['goiana', 'Goiana e regional', 'Brasileira'], ['mineira', 'Mineira', 'Brasileira'], ['nordestina', 'Nordestina', 'Brasileira'], ['churrascaria', 'Churrascaria e carnes', 'Brasileira'], ['caseira', 'Comida caseira e self-service', 'Brasileira'], ['peixes', 'Peixes e frutos do mar', 'Brasileira'],
  ['japonesa', 'Japonesa e oriental', 'Internacional'], ['italiana', 'Italiana e massas', 'Internacional'], ['pizzaria', 'Pizzaria', 'Internacional'], ['arabe', 'Árabe', 'Internacional'], ['mexicana', 'Mexicana', 'Internacional'], ['contemporanea', 'Contemporânea e internacional', 'Internacional'],
  ['vegana', 'Vegana e vegetariana', 'Vegana e fit'], ['fit', 'Fit e saudável', 'Vegana e fit'],
  ['hamburgueria', 'Hamburgueria', 'Outras'], ['cafeteria', 'Cafeteria e padaria', 'Outras'], ['doces', 'Doces e sorveteria', 'Outras'], ['bar', 'Bar e petiscos', 'Outras'], ['delivery', 'Delivery', 'Outras'],
];
const GUIA_PRECOS = ['1' => 390, '2' => 720, '3' => 990, '6' => 1790, '12' => 2990];
function guiaDb(): array {
  $G = rd('guia') ?: [];
  $G['cfg'] = ($G['cfg'] ?? []) + ['precos' => GUIA_PRECOS, 'vagas' => 10, 'on' => true, 'start' => time()];
  foreach (['itens', 'log'] as $k) $G[$k] = $G[$k] ?? [];
  return $G;
}
function guiaFim(array $c): string { // último dia do contrato (AAAA-MM-DD), meses + meses de bônus
  $st = (string)($c['ctStart'] ?? ''); $mo = (int)($c['ctMonths'] ?? 0) + (($c['bonus']['tipo'] ?? '') === 'meses' ? (int)($c['bonus']['meses'] ?? 0) : 0);
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $st) || $mo < 1) return '';
  return (new DateTime($st))->modify('+' . $mo . ' months')->modify('-1 day')->format('Y-m-d');
}
function guiaAtivo(array $it, string $hoje): bool { $c = $it['parceiro'] ?? []; if (empty($c['on'])) return false; $f = guiaFim($c); return $f !== '' && ($c['ctStart'] ?? '') <= $hoje && $hoje <= $f; }
function guiaTop(array $G): array { // ids no TOP 10 (parceiros com contrato em vigor, na ordem do dono) e na fila de espera
  $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
  $at = array_values(array_filter($G['itens'], fn($x) => guiaAtivo($x, $hoje)));
  usort($at, fn($a, $b) => ((int)($a['parceiro']['ordem'] ?? 99)) <=> ((int)($b['parceiro']['ordem'] ?? 99)) ?: (($a['parceiro']['desde'] ?? 0) <=> ($b['parceiro']['desde'] ?? 0)));
  $v = max(1, (int)$G['cfg']['vagas']);
  return ['top' => array_map(fn($x) => $x['id'], array_slice($at, 0, $v)), 'fila' => array_map(fn($x) => $x['id'], array_slice($at, $v))];
}
function guiaLimpa(array $in, array $old = []): array {
  $t = fn($k, $n) => mb_substr(trim(strip_tags((string)($in[$k] ?? ($old[$k] ?? '')))), 0, $n);
  $u = function ($k) use ($in, $old) { $v = trim((string)($in[$k] ?? ($old[$k] ?? ''))); if ($v === '') return ''; if (!preg_match('~^https?://~i', $v)) $v = 'https://' . $v; return preg_match('~^https?://[^\s"<>]{3,400}$~', $v) ? $v : ''; };
  $cats = array_column(GUIA_CATS, 0); $cat = in_array($in['cat'] ?? ($old['cat'] ?? ''), $cats, true) ? ($in['cat'] ?? $old['cat']) : 'caseira';
  $foto = (string)($in['foto'] ?? ($old['foto'] ?? '')); if ($foto !== '' && !preg_match('~^uploads/[A-Za-z0-9/_.-]+$~', $foto)) $foto = '';
  $insta = trim((string)($in['insta'] ?? ($old['insta'] ?? ''))); $insta = preg_replace('~^(https?://)?(www\.)?instagram\.com/~i', '', $insta); $insta = trim(preg_replace('/[^A-Za-z0-9._]/', '', $insta), '.');
  return ['nome' => $t('nome', 80), 'cat' => $cat, 'bairro' => $t('bairro', 60), 'cidade' => $t('cidade', 60) ?: 'Goiânia', 'endereco' => $t('endereco', 160), 'tel' => $t('tel', 30), 'whats' => preg_replace('/\D/', '', (string)($in['whats'] ?? ($old['whats'] ?? ''))),
    'insta' => mb_substr($insta, 0, 40), 'site' => $u('site'), 'horario' => $t('horario', 200), 'preco' => max(0, min(4, (int)($in['preco'] ?? ($old['preco'] ?? 0)))), 'desc' => $t('desc', 600), 'foto' => $foto, 'fonte' => $u('fonte')];
}
function guiaPublico(): array {
  $G = guiaDb(); $T = guiaTop($G); $pos = array_flip($T['top']);
  $out = [];
  foreach ($G['itens'] as $x) { if (!empty($x['oculto'])) continue; $o = array_intersect_key($x, array_flip(['id', 'nome', 'cat', 'bairro', 'cidade', 'endereco', 'tel', 'whats', 'insta', 'site', 'horario', 'preco', 'desc', 'foto', 'fonte', 'at']));
    if (isset($pos[$x['id']])) $o['top'] = $pos[$x['id']] + 1; $out[] = $o; }
  return ['cats' => array_map(fn($c) => ['k' => $c[0], 'n' => $c[1], 'g' => $c[2]], GUIA_CATS), 'itens' => $out, 'vagas' => (int)$G['cfg']['vagas']];
}

/* ---------- Agenda Cultural (Goiás): eventos + 1 matéria por semana (sexta às 7h) e 1 extra na semana de grande evento ---------- */
const CUL_SIGN = 'Redação Cultura · Televisão Studio';
const CUL_AVISO = 'Atenção: este conteúdo é apenas informativo. Antes de sair de casa ou comprar ingressos, confirme datas, horários, locais e preços nos canais oficiais de cada evento. A Televisão Studio não vende ingressos.';
const CUL_TIPOS = ['teatro', 'musica', 'danca', 'exposicao', 'cinema', 'festival', 'literatura', 'feira', 'tradicional', 'infantil', 'outros'];
function culdep(): array {
  $P = rd('culdep') ?: [];
  $P['cfg'] = ($P['cfg'] ?? []) + ['on' => true, 'start' => time()];
  foreach (['done', 'pub', 'log', 'agendadas'] as $k) $P[$k] = $P[$k] ?? [];
  return $P;
}
function culAgenda(bool $all = false): array {
  $A = rd('culagenda') ?: []; $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
  $A = array_values(array_filter($A, fn($e) => $all || (($e['data'] ?? '') >= $hoje || ($e['fim'] ?? '') >= $hoje)));
  usort($A, fn($a, $b) => strcmp(($a['data'] ?? '') . ($a['hora'] ?? ''), ($b['data'] ?? '') . ($b['hora'] ?? '')));
  return $A;
}
/* ---------- Cinema & Teatro (dentro do departamento Agenda Cultural) ---------- */
const CINE_CLASS = ['L', '10', '12', '14', '16', '18'];
function cineDb(): array { $C = rd('cinema') ?: []; $C['filmes'] = $C['filmes'] ?? []; return $C; }
function cineLimpa(array $f): array {
  $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n); $u = fn($v) => preg_match('~^https://[^\s"<>]{4,400}$~', (string)$v) ? (string)$v : '';
  $tr = ''; if (preg_match('~(?:youtu\.be/|youtube\.com/(?:watch\?v=|embed/|shorts/))([A-Za-z0-9_-]{11})~', (string)($f['trailer'] ?? ''), $m)) $tr = $m[1]; elseif (preg_match('/^[A-Za-z0-9_-]{11}$/', (string)($f['trailer'] ?? ''))) $tr = (string)$f['trailer'];
  $cins = []; foreach (array_slice((array)($f['cinemas'] ?? []), 0, 15) as $c) { if (!is_array($c)) continue; $n = $tx($c['nome'] ?? '', 90); if ($n === '') continue; $cins[] = ['nome' => $n, 'cidade' => $tx($c['cidade'] ?? '', 60) ?: 'Goiânia', 'link' => $u($c['link'] ?? '')]; }
  $est = (string)($f['estreia'] ?? '');
  return [
    'titulo' => $tx($f['titulo'] ?? '', 120), 'original' => $tx($f['original'] ?? '', 120), 'estreia' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $est) ? $est : '',
    'genero' => $tx($f['genero'] ?? '', 60), 'duracao' => max(0, min(400, (int)($f['duracao'] ?? 0))), 'classificacao' => in_array((string)($f['classificacao'] ?? ''), CINE_CLASS, true) ? (string)$f['classificacao'] : '',
    'sinopse' => $tx($f['sinopse'] ?? '', 420), 'direcao' => $tx($f['direcao'] ?? '', 100), 'elenco' => $tx($f['elenco'] ?? '', 180), 'trailer' => $tr, 'fonte' => $u($f['fonte'] ?? ''),
    'cinemas' => $cins, 'status' => in_array($f['status'] ?? '', ['cartaz', 'saiu'], true) ? $f['status'] : 'cartaz',
  ];
}
/** filmes que aparecem no site: confirmados nas últimas 3 semanas e ainda em cartaz (ou estreando em até 30 dias) */
function cinePublico(): array {
  $tz = new DateTimeZone('America/Sao_Paulo'); $lim = time() - 21 * 86400; $max = (new DateTime('+30 days', $tz))->format('Y-m-d');
  $L = array_values(array_filter(cineDb()['filmes'], fn($x) => ($x['status'] ?? '') !== 'saiu' && (int)($x['upd'] ?? 0) >= $lim && ($x['estreia'] ?? '') !== '' && $x['estreia'] <= $max));
  usort($L, fn($a, $b) => strcmp($b['estreia'], $a['estreia']));
  return array_map(fn($x) => array_intersect_key($x, array_flip(['id', 'titulo', 'original', 'estreia', 'genero', 'duracao', 'classificacao', 'sinopse', 'direcao', 'elenco', 'trailer', 'fonte', 'cinemas'])), $L);
}
/** publica no portal uma matéria da Cultura (agora) */
function culPublicaAgora(array $m): ?array {
  $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
  if (!is_array($st) || !isset($st['content'])) return null;
  $nid = bin2hex(random_bytes(6)); $file = autoArte((string)$m['title'], ($m['tipo'] ?? '') === 'cinema' ? 'Cinema & Teatro' : 'Agenda Cultural');
  $full = semAvisoIA($m['body']) . "\n" . implode("\n", array_map(fn($f) => 'Fonte: ' . $f['nome'] . ' — ' . $f['url'], $m['fontes'])) . "\nTexto produzido com apoio de inteligência artificial e revisado pela redação da Televisão Studio.\n" . CUL_AVISO;
  $n = ['id' => $nid, 'created' => time(), 'ed' => 'entretenimento', 'title' => $m['title'], 'description' => $m['description'], 'body' => $full, 'plantao' => false, 'head' => false, 'author' => CUL_SIGN, 'editor' => '', 'sponsored' => false,
    'video' => '', 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'cul', 'tags' => [($m['tipo'] ?? '') === 'cinema' ? 'Cinema & Teatro' : 'Agenda Cultural'], 'ext' => $m['ext']] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
  $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
  wr('estado', $st); wr('publico', $pb); bump();
  $P = culdep(); array_unshift($P['pub'], ['id' => $nid, 'title' => $m['title'], 'ext' => $m['ext'], 'at' => time(), 'tipo' => $m['tipo'], 'semana' => $m['semana']]); $P['pub'] = array_slice($P['pub'], 0, 200);
  array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Publicou no portal: “' . mb_substr($m['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
  if ($m['eventos']) { $A = rd('culagenda') ?: []; foreach ($A as &$o) if (in_array($o['id'] ?? '', $m['eventos'], true)) $o['news'] = $nid; unset($o); wr('culagenda', $A); }
  wr('culdep', $P);
  return $n;
}
/** matéria da semana preparada na quinta: vai ao ar sozinha na sexta às 7h */
function culPendentes(): void {
  $P = rd('culdep'); if (!$P || empty($P['agendadas'])) return;
  $due = false; foreach ($P['agendadas'] as $x) if ((int)$x['quando'] <= time()) $due = true; if (!$due) return;
  locked(function () {
    $P = culdep(); $resto = []; $sai = [];
    foreach ($P['agendadas'] as $x) { if ((int)$x['quando'] <= time()) $sai[] = $x; else $resto[] = $x; }
    $P['agendadas'] = $resto; wr('culdep', $P);
    foreach ($sai as $x) culPublicaAgora($x['m']);
  });
}

/* ---------- Departamento Sertanejo & Rodeio ---------- */
const SJ_SIGN = 'Redação Sertanejo & Rodeio · Televisão Studio';
const SJ_AVISO = 'Atenção: este conteúdo é apenas informativo. Antes de comprar ingressos ou viajar, confirme datas, horários, locais e preços nos canais oficiais de cada evento. A Televisão Studio não vende ingressos.';
function sjdep(): array {
  $P = rd('sjdep') ?: [];
  $P['cfg'] = ($P['cfg'] ?? []) + ['on' => true, 'perDay' => 4, 'start' => time()];
  foreach (['done', 'pub', 'log'] as $k) $P[$k] = $P[$k] ?? [];
  return $P;
}
function sjToday(array $P): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($P['pub'] as $x) if ((new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
function sjCan(array $P, bool $why = false) {
  $h = (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G'); $r = true;
  if (sjToday($P) >= (int)$P['cfg']['perDay']) $r = 'Limite de matérias de hoje atingido.';
  elseif (!gradeLivre('sj', sjToday($P))) $r = gradeMotivo('sj', sjToday($P));
  return $why ? $r : $r === true;
}
/** agenda pública: só eventos de hoje em diante, em ordem de data */
function sjAgenda(bool $all = false): array {
  $A = rd('sjagenda') ?: []; $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
  $A = array_values(array_filter($A, fn($e) => $all || (($e['data'] ?? '') >= $hoje || ($e['fim'] ?? '') >= $hoje)));
  usort($A, fn($a, $b) => strcmp(($a['data'] ?? '') . ($a['hora'] ?? ''), ($b['data'] ?? '') . ($b['hora'] ?? '')));
  return $A;
}
/** arte própria da matéria (sem foto de artista): fundo da marca, selo e título */
function sjArte(string $title, string $linha): string {
  global $UP;
  $svg = artSvg($title, 'Sertanejo & Rodeio', $linha, 'sj');
  $sub = date('Y-m'); if (!is_dir("$UP/$sub")) { @mkdir("$UP/$sub", 0755, true); @file_put_contents("$UP/$sub/index.html", ''); }
  $name = 'sj-' . bin2hex(random_bytes(6)) . '.svg';
  if (file_put_contents("$UP/$sub/$name", $svg) === false) return '';
  @chmod("$UP/$sub/$name", 0644);
  return "uploads/$sub/$name";
}

/* ---------- Departamento Dr. Paulo Reis ---------- */
const PR_TAGS = ['Saúde', 'Cirurgia metabólica', 'Cirurgia do diabetes', 'Diabetes tipo 2'];
const PR_SIGN = 'Redação Saúde · Televisão Studio, com conteúdo do Dr. Paulo Reis';
const PR_AVISO = 'Este texto é de caráter informativo e não substitui a consulta médica e deixamos claro que cada paciente tem um organismo diferente.';
/** coloca o aviso médico no fim das matérias do departamento que ainda não têm (vale também para as já publicadas) */
function prAviso(): int {
  return locked(function () {
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: []; $n = 0;
    if (!is_array($st) || empty($st['content']['news'])) return 0;
    $fix = function (array &$list) use (&$n) { foreach ($list as &$x) if (($x['dep'] ?? '') === 'pr' && !str_contains((string)($x['body'] ?? ''), PR_AVISO)) { $x['body'] = rtrim((string)$x['body']) . "\n" . PR_AVISO; $n++; } unset($x); };
    $fix($st['content']['news']); if (!empty($pb['news'])) $fix($pb['news']);
    if ($n) { wr('estado', $st); wr('publico', $pb); bump(); }
    return $n;
  });
}
function prdep(): array {
  $P = rd('prdep') ?: [];
  $P['cfg'] = ($P['cfg'] ?? []) + ['on' => true, 'perDay' => 2, 'sign' => '', 'start' => time()];
  foreach (['pautas', 'done', 'pub', 'log'] as $k) $P[$k] = $P[$k] ?? [];
  if (empty($P['cfg']['pd3'])) { $P['cfg']['perDay'] = max(3, (int)$P['cfg']['perDay']); $P['cfg']['pd3'] = 1; } // 24/12/2026: passou para 3 por dia (a 3ª só com post, vídeo longo ou pauta)
  return $P;
}
function prToday(array $P): int {
  $tz = new DateTimeZone('America/Sao_Paulo'); $d = (new DateTime('now', $tz))->format('Y-m-d'); $n = 0;
  foreach ($P['pub'] as $x) if ((new DateTime('@' . (int)$x['at']))->setTimezone($tz)->format('Y-m-d') === $d) $n++;
  return $n;
}
/** true = pode publicar agora; senão o motivo (quando $why) ou false */
function prCan(array $P, bool $why = false) {
  $h = (int)(new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('G');
  $r = true;
  if (prToday($P) >= (int)$P['cfg']['perDay']) $r = 'Limite de matérias de hoje atingido.';
  elseif (!gradeLivre('pr', prToday($P))) $r = gradeMotivo('pr', prToday($P));
  return $why ? $r : $r === true;
}
/** baixa a imagem da matéria (capa do site do Dr. Paulo Reis ou miniatura do YouTube) para a pasta de uploads do portal */
function prImage(string $u): string {
  global $UP;
  if (!preg_match('~^https://(i\.ytimg\.com/vi/[A-Za-z0-9_-]{11}/[a-z0-9_]+\.jpg|(www\.)?drpauloreismetabolica\.com\.br/[A-Za-z0-9_/.-]+)$~', $u)) return '';
  $ch = curl_init($u); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => false, CURLOPT_TIMEOUT => 20, CURLOPT_MAXFILESIZE => 6 << 20]);
  $b = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
  if ($code !== 200 || !is_string($b) || strlen($b) < 2000 || strlen($b) > (6 << 20)) return '';
  $info = @getimagesizefromstring($b); $ext = IMG[$info['mime'] ?? ''] ?? '';
  if (!$ext || $ext === 'gif' || ($info[0] ?? 0) < 300) return '';
  $sub = date('Y-m'); if (!is_dir("$UP/$sub")) { @mkdir("$UP/$sub", 0755, true); @file_put_contents("$UP/$sub/index.html", ''); }
  $name = 'pr-' . bin2hex(random_bytes(6)) . '.' . $ext;
  if (file_put_contents("$UP/$sub/$name", $b) === false) return '';
  @chmod("$UP/$sub/$name", 0644);
  return "uploads/$sub/$name";
}
/** conteúdos publicados no site do Dr. Paulo Reis (lista pública), para o formulário de pauta */
function prFonte(): array {
  $ch = curl_init('https://drpauloreismetabolica.com.br/portal-fonte.json'); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8]);
  $j = json_decode((string)curl_exec($ch), true); curl_close($ch);
  return array_map(fn($x) => ['t' => (string)($x['title'] ?? ''), 'u' => (string)($x['url'] ?? ''), 'y' => (string)($x['type'] ?? ''), 'd' => (string)($x['date'] ?? '')], array_slice((array)($j['conteudos'] ?? []), 0, 60));
}


/* ---------- Imagens como arquivos (o pacote do painel fica leve) ----------
   Toda imagem que chega embutida no conteúdo (data:image/...) vira um arquivo em uploads/m/
   e o conteúdo guarda só o endereço. O nome do arquivo é a impressão digital da imagem,
   então a mesma imagem nunca é gravada duas vezes. */
const MEDIA_MIN = 3000; // imagens embutidas menores que isso (ícones) ficam como estão
function mediaSave(string $s): ?string {
  global $UP;
  if (!preg_match('#^data:image/(jpeg|jpg|png|webp|gif|svg\+xml)(?:;[a-z0-9=._-]+)*;base64,#i', $s, $m)) return null;
  $b = base64_decode(substr($s, strlen($m[0])), true);
  if ($b === false || strlen($b) < 100) return null;
  $ext = ['jpeg' => 'jpg', 'jpg' => 'jpg', 'png' => 'png', 'webp' => 'webp', 'gif' => 'gif', 'svg+xml' => 'svg'][strtolower($m[1])];
  if ($ext === 'svg') { if (!preg_match('#<svg[\s>]#i', $b) || preg_match('#<script|<foreignObject|\son[a-z]+\s*=|javascript:#i', $b)) return null; }
  elseif (!@getimagesizefromstring($b)) return null;
  $dir = "$UP/m";
  if (!is_dir($dir)) { @mkdir($dir, 0755, true); @file_put_contents("$dir/index.html", ''); }
  $name = substr(hash('sha256', $b), 0, 32) . '.' . $ext;
  if (!is_file("$dir/$name")) {
    $t = "$dir/.t-" . bin2hex(random_bytes(5));
    if (file_put_contents($t, $b) === false) return null;
    @chmod($t, 0644); rename($t, "$dir/$name");
  }
  return "uploads/m/$name";
}
function mediaKey(string $v): string { return strlen($v) . ':' . substr($v, -48); }
/** troca, num texto JSON, as imagens embutidas pelo endereço do arquivo, sem mexer em mais nada; $map guarda o que foi trocado */
function mediaStr(string $json, array &$map): string {
  if (!str_contains($json, 'data:image/')) return $json;
  return (string)preg_replace_callback('#"(data:image/[a-z+]{3,12}(?:;[a-z0-9=._-]+)*;base64,[A-Za-z0-9+/=]+)"#i', function ($m) use (&$map) {
    if (strlen($m[1]) < MEDIA_MIN) return $m[0];
    $p = mediaSave($m[1]); if ($p === null) return $m[0];
    $map[mediaKey($m[1])] = $p; return '"' . $p . '"';
  }, $json);
}
/* ---------- Rascunhos velhos vão para um arquivo à parte (podem ser recuperados) ---------- */
const DRAFT_DAYS = 15;
function draftsArchive(object $st): int {
  if (!isset($st->content) || !is_object($st->content)) return 0;
  if (!empty($st->content->drafts) && is_array($st->content->drafts)) {
    $fora = []; $keep = []; foreach ($st->content->drafts as $d) { if (is_object($d) && filaDescartavel($d)) $fora[] = $d; else $keep[] = $d; }
    if ($fora) { $st->content->drafts = $keep; filaGuardaDescartes(json_decode(json_encode($fora), true)); }
  }
  $lim = time() - DRAFT_DAYS * 86400; $old = [];
  foreach (['drafts' => 'created', 'draftsRejected' => 'created', 'draftsPublished' => 'at'] as $k => $tk) {
    if (empty($st->content->$k) || !is_array($st->content->$k)) continue;
    $keep = [];
    foreach ($st->content->$k as $d) {
      $t = is_object($d) ? (int)($d->$tk ?? $d->created ?? $d->at ?? 0) : 0;
      if ($t > 0 && $t < $lim) $old[] = ['col' => $k, 'arquivado' => time(), 'item' => $d]; else $keep[] = $d;
    }
    $st->content->$k = $keep;
  }
  $removed = count($old);
  if ($old) {
    $ar = json_decode((string)(rdRaw('rascunhos-arquivo') ?? '[]')); if (!is_array($ar)) $ar = [];
    $have = []; foreach ($ar as $x) if (isset($x->item->id)) $have[$x->col . '|' . $x->item->id] = 1;
    $old = array_values(array_filter($old, fn($x) => !isset($x['item']->id) || !isset($have[$x['col'] . '|' . $x['item']->id])));
    if ($old) wr('rascunhos-arquivo', array_slice(array_merge($old, $ar), 0, 1500));
  }
  return $removed;
}
/** deixa estado e público leves (imagens em arquivo, rascunhos velhos arquivados). Chamar dentro de locked(). */
function slimAll(): bool {
  $changed = false; $map = [];
  foreach (['estado', 'publico'] as $n) {
    $raw = rdRaw($n); if ($raw === null) continue;
    $new = mediaStr($raw, $map); $o = json_decode($new);
    if (!is_object($o)) continue;
    $arch = $n === 'estado' ? draftsArchive($o) : 0;
    if ($arch) $new = json_encode($o, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if ($new !== $raw) { wrRaw($n, $new); $changed = true; }
  }
  return $changed;
}
/** aplica partes { "content.news": [...], "messages": [...] } sobre um objeto; null apaga a chave */
function applyParts(object $base, object $parts): object {
  foreach (get_object_vars($parts) as $path => $val) {
    if (!preg_match('/^[A-Za-z0-9_]{1,40}(\.[A-Za-z0-9_]{1,40})?$/', (string)$path)) continue;
    $k = explode('.', (string)$path);
    if (count($k) === 1) { if ($val === null) unset($base->{$k[0]}); else $base->{$k[0]} = $val; }
    else {
      if (!isset($base->{$k[0]}) || !is_object($base->{$k[0]})) $base->{$k[0]} = new stdClass;
      if ($val === null) unset($base->{$k[0]}->{$k[1]}); else $base->{$k[0]}->{$k[1]} = $val;
    }
  }
  return $base;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && empty($_POST) && empty($_FILES) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'json') === false)
  fail('O envio passou do limite do servidor (' . round(uploadMax() / 1048576) . ' MB).', 413);
/* uma vez só: redes oficiais da Televisão Studio (pedido do dono em 24/12/2026) */
function migrRedes(): void {
  global $D; $flag = "$D/.migr-redes-1"; $fc = "$D/.migr-canal-1";
  $doRedes = !is_file($flag);
  $cs = is_file($fc) ? explode(':', (string)file_get_contents($fc)) : ['', '0', '0'];
  $doCanal = ($cs[0] ?? '') !== 'ok' && (int)($cs[2] ?? 0) < 24 && time() - (int)($cs[1] ?? 0) > 3600;
  if (!$doRedes && !$doCanal) return;
  $YT = 'https://www.youtube.com/@televisaostudio'; $IG = 'https://www.instagram.com/televisaostudio/';
  $fix = function ($soc) use ($YT, $IG) {
    $out = []; $have = ['youtube' => false, 'instagram' => false];
    foreach ((array)$soc as $x) {
      if (!is_object($x)) continue; $net = (string)($x->network ?? '');
      if ($net === 'youtube') { $x->url = $YT; $x->label = 'YouTube'; $have['youtube'] = true; }
      elseif ($net === 'instagram') { $x->url = $IG; $x->label = 'Instagram'; $have['instagram'] = true; }
      elseif (preg_match('~^https?://(www\.)?[a-z0-9.-]+/?$~i', (string)($x->url ?? ''))) $x->url = ''; // links de exemplo (só a página inicial da rede)
      $out[] = $x;
    }
    if (!$have['instagram']) array_unshift($out, (object)['id' => 'ig' . substr(md5('ig'), 0, 6), 'network' => 'instagram', 'label' => 'Instagram', 'url' => $IG]);
    if (!$have['youtube']) array_unshift($out, (object)['id' => 'yt' . substr(md5('yt'), 0, 6), 'network' => 'youtube', 'label' => 'YouTube', 'url' => $YT]);
    return $out;
  };
  // canal do YouTube da TV nos Cortes da TV (como principal)
  $ch = null;
  if ($doCanal) {
  $c = curl_init($YT . '?hl=pt-BR');
  curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 8, CURLOPT_HTTPHEADER => ['Accept-Language: pt-BR,pt;q=0.9', 'Cookie: CONSENT=YES+1'], CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36']);
  $html = (string)curl_exec($c); curl_close($c);
  if (preg_match('~"(?:externalId|channelId)"\s*:\s*"(UC[A-Za-z0-9_-]{22})"~', $html, $m) || preg_match('~youtube\.com/channel/(UC[A-Za-z0-9_-]{22})~', $html, $m)) {
    $nm = preg_match('~<meta property="og:title" content="([^"]*)"~', $html, $q) ? html_entity_decode($q[1], ENT_QUOTES, 'UTF-8') : 'Televisão Studio';
    $ch = (object)['id' => $m[1], 'name' => mb_substr($nm ?: 'Televisão Studio', 0, 80), 'url' => $YT, 'on' => true, 'main' => true];
  }
  @file_put_contents($fc, ($ch ? 'ok' : 'tentou') . ':' . time() . ':' . ((int)($cs[2] ?? 0) + 1));
  }
  if (!$doRedes && !$ch) return;
  $setCh = function ($st) use ($ch, $YT, $doRedes) {
    if (!is_object($st)) $st = new stdClass;
    if ($doRedes && (!preg_match('~youtube\.com/.+~', (string)($st->youtubeChannel ?? '')) || preg_match('~youtube\.com/?$~', (string)($st->youtubeChannel ?? '')))) $st->youtubeChannel = $YT;
    if ($ch) {
      $list = isset($st->shortsChannels) && is_array($st->shortsChannels) ? $st->shortsChannels : [(object)['id' => 'UC9UAT66RDfVKLoKHGf4fdfw', 'name' => 'PAULO REIS TV', 'url' => 'https://www.youtube.com/@drpauloreistv', 'on' => true, 'main' => false]];
      $tem = false; foreach ($list as $x) { if (is_object($x)) { if (($x->id ?? '') === $ch->id) { $tem = true; $x->main = true; $x->on = true; } else $x->main = false; } }
      if (!$tem) $list[] = $ch;
      $st->shortsChannels = array_values($list);
    }
    return $st;
  };
  locked(function () use ($fix, $setCh, $flag, $doRedes) {
    $S = json_decode((string)(rdRaw('estado') ?? 'null')); $P = json_decode((string)(rdRaw('publico') ?? 'null'));
    if (!is_object($S) || !isset($S->content) || !is_object($P)) return;
    if ($doRedes) {
      $S->content->socials = $fix($S->content->socials ?? []);
      $P->socials = array_values(array_filter($fix($P->socials ?? []), fn($x) => (string)($x->url ?? '') !== ''));
    }
    $S->content->settings = $setCh($S->content->settings ?? null);
    $P->settings = $setCh($P->settings ?? null);
    wr('estado', $S); wr('publico', $P); bump();
    if ($doRedes) @file_put_contents($flag, (string)time());
  });
}
/* uma vez só: endereço oficial (pedido do dono em 24/12/2026) */
function migrEndereco(): void {
  global $D; $flag = "$D/.migr-end-1"; if (is_file($flag)) return;
  $END = 'Rua 10, nº 250, Qd. B-6, Lt. 5/9, 2º andar, Sala 202, Ed. Trade Center, Setor Oeste, Goiânia - GO, CEP 74120-020';
  locked(function () use ($END, $flag) {
    $S = json_decode((string)(rdRaw('estado') ?? 'null')); $P = json_decode((string)(rdRaw('publico') ?? 'null'));
    if (!is_object($S) || !isset($S->content) || !is_object($P)) return;
    if (!isset($S->content->settings) || !is_object($S->content->settings)) $S->content->settings = new stdClass;
    if (!isset($P->settings) || !is_object($P->settings)) $P->settings = new stdClass;
    $S->content->settings->address = $END; $P->settings->address = $END;
    wr('estado', $S); wr('publico', $P); bump(); @file_put_contents($flag, (string)time());
  });
}
/* uma vez só: nome oficial no rodapé + textos de Quem somos e Política editorial (24/12/2026) */
function ytInfo(string $vid, bool $dbg = false): array { // duração (segundos) e título de um vídeo do YouTube, pela página pública do vídeo
  $get = function (string $u) { $ch = curl_init($u); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 4, CURLOPT_TIMEOUT => 12, CURLOPT_HTTPHEADER => ['Accept-Language: pt-BR,pt;q=0.9,en;q=0.8', 'Cookie: CONSENT=YES+1; SOCS=CAI'], CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36']);
    $r = (string)curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $fin = (string)curl_getinfo($ch, CURLINFO_EFFECTIVE_URL); curl_close($ch); return [$r, $code, $fin]; };
  [$html, $code, $fin] = $get('https://www.youtube.com/watch?v=' . $vid . '&hl=pt-BR&persist_hl=1'); $sec = 0;
  if (preg_match('/\\\\?"lengthSeconds\\\\?"\s*:\s*\\\\?"(\d+)/', $html, $m)) $sec = (int)$m[1];
  elseif (preg_match('/itemprop="duration" content="PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/', $html, $m)) $sec = (int)($m[1] ?? 0) * 3600 + (int)($m[2] ?? 0) * 60 + (int)($m[3] ?? 0);
  elseif (preg_match('/<meta itemprop="duration" content="PT(\\d+)M(\\d+)S"/', $html, $m)) $sec = (int)$m[1] * 60 + (int)$m[2];
  elseif (preg_match('/"approxDurationMs"\s*:\s*"(\d+)"/', $html, $m)) $sec = (int)round((int)$m[1] / 1000);
  $tit = preg_match('~<meta property="og:title" content="([^"]*)"~', $html, $m) ? mb_substr(html_entity_decode($m[1], ENT_QUOTES, 'UTF-8'), 0, 140) : '';
  if ($tit === '') { [$oj] = $get('https://www.youtube.com/oembed?format=json&url=' . rawurlencode('https://www.youtube.com/watch?v=' . $vid)); $o = json_decode($oj, true); if (is_array($o) && !empty($o['title'])) $tit = mb_substr((string)$o['title'], 0, 140); }
  $r = ['dur' => $sec, 'title' => $tit]; if ($dbg) { $p1 = strpos($html, 'lengthSeconds'); $p2 = strpos($html, 'itemprop="duration"'); $r['dbg'] = ['code' => $code, 'len' => strlen($html), 'ls' => $p1 === false ? '' : substr($html, $p1 - 5, 60), 'it' => $p2 === false ? '' : substr($html, $p2, 60)]; }
  return $r;
}
/** pedido do dono (26/12/2026): programa Código Diabetes #1 (Paulo Reis TV) fixo na TV da página inicial; os 3 vídeos de miniatura vermelha alternando 24h na TV do STUDIO + quando não há entrevista contratada */
function migrCodigo(): void {
  global $D; $flag = "$D/.migr-codigo-2"; if (is_file($flag)) return;
  $longo = '65KzabLmE2s'; $blocos = ['KOkR8EvBZN0', '9SE3MbIdaNE', 'RHkNNAfrjNc'];
  locked(function () use ($flag, $longo, $blocos) {
    if (is_file($flag)) return;
    $S = json_decode((string)(rdRaw('estado') ?? 'null')); $P = json_decode((string)(rdRaw('publico') ?? 'null'));
    if (!is_object($S) || !isset($S->content) || !is_object($P)) return;
    $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
    $com = ['id' => 'cdprog', 'created' => time(), 'source' => 'youtube', 'url' => 'https://www.youtube.com/watch?v=' . $longo, 'orientation' => 'h', 'title' => 'Tenho diabetes tipo 2, e agora? | Código Diabetes #1', 'description' => 'Paulo Reis TV · programa Código Diabetes', 'advId' => '', 'ctStart' => $hoje, 'ctMonths' => 12, 'pl_tv' => '1', 'provisorio' => true];
    $idle = ['on' => true, 'ids' => $blocos, 'titulo' => 'Paulo Reis TV · Código Diabetes', 'provisorio' => true];
    foreach ([$S->content, $P] as $o) {
      $cs = array_values(array_filter((array)($o->commercials ?? []), fn($x) => (string)($x->id ?? '') !== 'cdprog'));
      foreach ($cs as $x) if (is_object($x) && ($x->pl_tv ?? '1') === '1') { $x->pl_tv_antes = '1'; $x->pl_tv = '0'; } // o programa fica fixo sozinho na TV da Home (reversível)
      array_unshift($cs, json_decode(json_encode($com, JSON_UNESCAPED_UNICODE))); $o->commercials = $cs;
      if (!isset($o->settings) || !is_object($o->settings)) $o->settings = new stdClass;
      $o->settings->spIdle = json_decode(json_encode($idle, JSON_UNESCAPED_UNICODE));
    }
    wr('estado', $S); wr('publico', $P); bump(); @file_put_contents($flag, (string)time());
  });
}
/** pedido do dono (01/01/2027): GALERIA DE FOTOS da landing page começa com a logomarca e as 12 fotos profissionais do estúdio (editável na aba Pacotes) */
function smTagsProduto(string $p): string { // hashtags do STUDIO NA MÍDIA alinhadas ao anúncio do Google (estúdio de gravação / podcast em Goiânia)
  $p = mb_strtolower($p);
  if (str_contains($p, 'podcast')) return '#televisaostudio #goiania #estudiodepodcast #podcast #estudiodegravacao';
  if (str_contains($p, 'videoaula') || str_contains($p, 'aula') || str_contains($p, 'curso')) return '#televisaostudio #goiania #videoaula #estudiodegravacao #cursoonline';
  if (str_contains($p, 'entrevista') || str_contains($p, 'programa')) return '#televisaostudio #goiania #estudiodegravacao #programadetv #entrevista';
  if (str_contains($p, 'rede') || str_contains($p, 'social') || str_contains($p, 'vídeo') || str_contains($p, 'video')) return '#televisaostudio #goiania #estudiodegravacao #videomaker #conteudodigital';
  return '#televisaostudio #goiania #estudiodegravacao #videomaker #produtora';
}
function migrSmTags(): void { // conserta as hashtags que chegaram como "#array" no STUDIO NA MÍDIA
  global $D; $flag = "$D/.migr-smtags-1"; if (is_file($flag)) return;
  locked(function () use ($flag) {
    if (is_file($flag)) return; $S = smdep(); $n = 0;
    foreach ($S['conteudos'] as &$c) foreach (['reels', 'post'] as $k) { $h = (string)($c[$k]['hashtags'] ?? ''); if (isset($c[$k]) && (trim($h) === '' || preg_match('/(^|\s)#array(\s|$)/', $h))) { $c[$k]['hashtags'] = smTagsProduto((string)($c['produto'] ?? '')); $n++; } }
    unset($c);
    if ($n) { smLog($S, 6, 'Hashtags corrigidas no conteúdo do dia, alinhadas ao anúncio do estúdio.'); wr('smidia', $S); }
    @file_put_contents($flag, (string)time());
  });
}
function migrSmSeed(): void { // STUDIO NA MÍDIA: primeiro material do banco (12 fotos profissionais do estúdio + 7 vídeos verticais enviados pelo dono)
  global $D; $flag = "$D/.migr-smseed-1"; if (is_file($flag)) return;
  $fotos = ['01-set-podcast', '02-set-podcast-rosa', '03-chroma-key', '04-set-podcast-azul', '05-sala-de-controle', '06-lounge', '07-set-podcast-vermelho', '08-set-cortina-vermelha', '09-set-podcast-amplo', '10-lounge-2', '11-set-podcast-rosa-2', '12-set-podcast-azul-2'];
  $videos = ['img-2268', 'img-2279', 'img-2278', 'img-2270', 'img-2269', 'img-2266', 'img-1137'];
  locked(function () use ($flag, $fotos, $videos) {
    if (is_file($flag)) return;
    $dir = __DIR__ . '/uploads/2027-01'; if (!is_dir($dir)) @mkdir($dir, 0755, true); if (!is_dir($dir)) return;
    $S = smdep(); $t = time(); $nf = 0; $nv = 0;
    $tem = []; foreach (['fotos', 'videos'] as $k) foreach ($S[$k] as $x) $tem[$x['file']] = 1;
    $poe = function (string $src, string $ext) use ($dir) { if (!is_file($src)) return ''; $h = substr(md5('smseed-' . basename($src)), 0, 20); $rel = 'uploads/2027-01/' . $h . '.' . $ext; $dst = __DIR__ . '/' . $rel; if (!is_file($dst) && !@copy($src, $dst)) return ''; return $rel; };
    foreach (array_reverse($fotos) as $i => $n) { $rel = $poe(__DIR__ . '/img/galeria/' . $n . '.webp', 'webp'); if ($rel === '' || isset($tem[$rel])) continue;
      $it = ['id' => bin2hex(random_bytes(6)), 'file' => $rel, 'at' => $t - $i, 'usos' => 0, 'ultimo' => 0]; $sz = @getimagesize(__DIR__ . '/' . $rel); if ($sz) { $it['w'] = $sz[0]; $it['h'] = $sz[1]; }
      array_unshift($S['fotos'], $it); $nf++; }
    foreach ($videos as $i => $n) { $rel = $poe(__DIR__ . '/img/sm-seed/' . $n . '.mp4', 'mp4'); if ($rel === '' || isset($tem[$rel])) continue;
      array_unshift($S['videos'], ['id' => bin2hex(random_bytes(6)), 'file' => $rel, 'at' => $t - $i, 'usos' => 0, 'ultimo' => 0]); $nv++; }
    if ($nf || $nv) { smLog($S, 0, 'Banco abastecido pelo dono: ' . $nf . ' fotos profissionais e ' . $nv . ' vídeos verticais do estúdio.'); wr('smidia', $S); }
    @file_put_contents($flag, (string)time());
  });
}
function migrGaleria(): void {
  global $D; $flag = "$D/.migr-galeria-1"; if (is_file($flag)) return;
  $F = [['00-logo', 'Televisão Studio'], ['01-set-podcast', 'Set de podcast'], ['02-set-podcast-rosa', 'Set de podcast'], ['03-chroma-key', 'Chroma-key'], ['04-set-podcast-azul', 'Set de podcast'], ['05-sala-de-controle', 'Sala de controle'], ['06-lounge', 'Lounge'], ['07-set-podcast-vermelho', 'Set de podcast'], ['08-set-cortina-vermelha', 'Set com cortina vermelha'], ['09-set-podcast-amplo', 'Set de podcast'], ['10-lounge-2', 'Lounge'], ['11-set-podcast-rosa-2', 'Set de podcast'], ['12-set-podcast-azul-2', 'Set de podcast']];
  locked(function () use ($flag, $F) {
    if (is_file($flag)) return;
    $S = json_decode((string)(rdRaw('estado') ?? 'null')); $P = json_decode((string)(rdRaw('publico') ?? 'null'));
    if (!is_object($S) || !isset($S->content) || !is_object($P)) return;
    if (!isset($S->content->galeria) || !is_array($S->content->galeria) || !$S->content->galeria) {
      $t = time(); $L = [];
      foreach ($F as $i => $x) $L[] = ['id' => 'gal' . str_pad((string)$i, 2, '0', STR_PAD_LEFT), 'created' => $t - $i, 'source' => 'upload', 'file' => 'img/galeria/' . $x[0] . '.webp', 'fileKind' => 'image', 'title' => $x[1], 'off' => ''];
      $L = json_decode(json_encode($L, JSON_UNESCAPED_UNICODE));
      $S->content->galeria = $L; $P->galeria = $L;
      wr('estado', $S); wr('publico', $P); bump();
    }
    @file_put_contents($flag, (string)time());
  });
}
function migrInstitucional(): void {
  global $D; $flag = "$D/.migr-inst-1"; if (is_file($flag)) return;
  $INST = json_decode('{"quem": {"titulo": "Quem somos", "sub": "TV digital, portal de notícias e produtora de conteúdo em Goiânia.", "texto": "A Televisão Studio é uma empresa de comunicação de Goiânia (GO) que reúne, em um só lugar, uma TV digital, um portal de notícias e uma produtora de conteúdo com estúdio próprio de gravação. Nosso trabalho é informar o público com responsabilidade e ajudar empresas, profissionais e instituições a se comunicarem com qualidade de televisão.\\n\\n## Nossa missão\\nLevar informação confiável ao público de Goiás e do Brasil e transformar ideias, marcas e conhecimento em conteúdo em vídeo de alto padrão.\\n\\n## O que fazemos\\n- TV digital: programação no ar no portal, com o programa STUDIO +, de entrevistas com profissionais de diversas áreas.\\n- Portal de notícias: cobertura de Goiânia, de Goiás, de Brasília e do mundo, com fontes verificáveis e crédito em todas as matérias.\\n- Produtora e estúdio: gravação de programas, podcasts, entrevistas e comerciais, com cenário, iluminação, câmeras e edição profissionais.\\n- Publicidade: espaços para marcas no portal e na TV, com propostas sob medida para cada anunciante.\\n\\n## Nossos valores\\n- Credibilidade: publicamos apenas o que pode ser verificado e sempre informamos a fonte.\\n- Responsabilidade: tratamos cada pessoa e cada tema com respeito e cuidado.\\n- Qualidade: do roteiro à edição, cada conteúdo é produzido com padrão de televisão.\\n- Transparência: separamos com clareza o que é jornalismo do que é publicidade.\\n\\n## Fale com a gente\\nQuer anunciar, gravar seu programa ou sugerir uma pauta? Nossa equipe está pronta para atender você pelos canais de contato do portal."}, "politica": {"texto": "Esta política reúne os princípios que orientam o trabalho jornalístico do portal da Televisão Studio. Ela vale para todo o conteúdo publicado no portal, na TV e nas redes sociais da empresa.\\n\\n## Compromisso com a verdade\\nPublicamos informações apuradas e verificáveis. Fatos, números, nomes, cargos, datas e citações são conferidos antes da publicação. Quando uma informação ainda não está confirmada, isso é dito de forma clara ao leitor.\\n\\n## Fontes e créditos\\nToda matéria informa de onde veio a informação, com o nome e, sempre que possível, o link da fonte original. Damos preferência a fontes oficiais, documentos públicos, especialistas identificados e veículos de reconhecida credibilidade.\\n\\n## Originalidade\\nNão copiamos textos de outros veículos, jornalistas ou autores. Nossas matérias são escritas com palavras próprias, e trechos de terceiros, quando usados, aparecem entre aspas e com crédito.\\n\\n## Equilíbrio e imparcialidade\\nTratamos temas políticos e polêmicos com equilíbrio, ouvindo os diferentes lados envolvidos sempre que possível. O noticiário do portal não toma partido nem expressa opinião sobre candidatos, partidos ou causas.\\n\\n## Respeito às pessoas\\nPreservamos a imagem e a identidade de vítimas, de crianças e de adolescentes, conforme o Estatuto da Criança e do Adolescente. Não exploramos tragédias de forma sensacionalista e respeitamos a presunção de inocência de pessoas investigadas ou acusadas.\\n\\n## Saúde\\nConteúdos sobre saúde têm caráter informativo e são produzidos com base em fontes científicas e profissionais habilitados. Eles não substituem a consulta com médicos ou outros profissionais de saúde.\\n\\n## Jornalismo e publicidade\\nConteúdo pago é sempre identificado como publicidade ou matéria publicitária. Anunciantes não interferem no noticiário, e a decisão sobre o que é notícia pertence exclusivamente à redação.\\n\\n## Uso de inteligência artificial\\nParte do trabalho de pesquisa e redação conta com o apoio de ferramentas de inteligência artificial. Todo conteúdo é conferido e aprovado por pessoas da nossa equipe antes de ser publicado, e segue as mesmas regras desta política.\\n\\n## Direito de resposta\\nPessoas e instituições citadas em nossas matérias podem pedir espaço para apresentar sua versão dos fatos pelos canais de contato do portal. Cada pedido é analisado pela redação com atenção e no menor tempo possível.", "correcoes": "Erros acontecem, e assumir cada um deles faz parte do nosso compromisso com o leitor. Se você encontrou uma informação errada em alguma matéria, avise a redação pelos canais de contato do portal, informando o link da matéria e o que precisa ser corrigido.\\n\\nCada aviso é verificado pela equipe. Quando o erro é confirmado, a matéria é corrigida o mais rápido possível e recebe, no final do texto, uma nota informando o que foi alterado e a data da correção. Não apagamos matérias para esconder erros."}}');
  locked(function () use ($INST, $flag) {
    $S = json_decode((string)(rdRaw('estado') ?? 'null')); $P = json_decode((string)(rdRaw('publico') ?? 'null'));
    if (!is_object($S) || !isset($S->content) || !is_object($P) || !is_object($INST)) return;
    foreach ([[$S->content, 'c'], [$P, 'p']] as [$o, $k]) {
      if (!isset($o->settings) || !is_object($o->settings)) $o->settings = new stdClass;
      if (!trim((string)($o->settings->brand ?? '')) || preg_match('/^TELEVIS[ÃA]O TV$/iu', (string)$o->settings->brand)) $o->settings->brand = 'Televisão Studio';
      if (!isset($o->institucional) || !is_object($o->institucional)) $o->institucional = $INST;
    }
    wr('estado', $S); wr('publico', $P); bump(); @file_put_contents($flag, (string)time());
  });
}
if (($_GET['a'] ?? $_POST['a'] ?? '') === 'pub') { try { migrRedes(); migrEndereco(); migrInstitucional(); migrCodigo(); migrGaleria(); migrSmSeed(); migrSmTags(); culPendentes(); } catch (Throwable $e) {} }

$a = (string)($_GET['a'] ?? $_POST['a'] ?? '');
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($a !== 'ping' && $a !== 'painel_js' && $a !== 'pub' && $a !== 'pub_body' && $a !== 'sj_agenda' && $a !== 'guia_pub' && $a !== 'cul_agenda' && $a !== 'cine_pub' && $a !== 'studio_pub' && !$post) fail('Método não permitido.', 405);

/* código do painel: o dono recebe a versão completa (agentes, regras, Dashboard, Administração);
   colaboradores recebem painel.js, gerado sem essas partes (tools/painel_ver.py). */
if ($a === 'painel_js') {
  $dono = (($u0 = me(false)) && ($u0['role'] ?? '') === 'owner');
  $arq = __DIR__ . '/' . ($dono ? 'pd-f5b1255a9888f866483f01db7d566513.js' : 'painel.js');
  $tag = '"' . ($dono ? 'd' : 'e') . substr(md5_file($arq), 0, 16) . '"';
  header('Content-Type: text/javascript; charset=utf-8');
  header('Cache-Control: private, no-cache');
  header('Vary: X-Tvs-Token');
  header('X-Content-Type-Options: nosniff');
  header('ETag: ' . $tag);
  if (trim((string)($_SERVER['HTTP_IF_NONE_MATCH'] ?? '')) === $tag) { http_response_code(304); exit; }
  echo 'window.TVS_PAINEL_VAR=' . ($dono ? "'dono'" : "'equipe'") . ";\n";
  readfile($arq); exit;
}

/* atividade da equipe: ações do painel que entram no registro (só quando dão certo) */
$ATV_ACT = [
  'login' => fn() => ['entrou', 'Entrou no painel'],
  'pr_decidir' => fn() => [(($_POST['acao'] ?? '') === 'publicar') ? 'publicou' : 'recusou', ((($_POST['acao'] ?? '') === 'publicar') ? 'Publicou' : 'Recusou') . ' matéria do Dr. Paulo Reis' . (trim((string)($_POST['title'] ?? '')) !== '' ? ': ' . mb_substr(trim((string)$_POST['title']), 0, 120) : '')],
  'guia_save' => fn() => ['guia', 'Salvou restaurante no Guia Gastronômico: ' . mb_substr((string)((json_decode((string)($_POST['data'] ?? ''), true) ?: [])['nome'] ?? ''), 0, 100)],
  'guia_acao' => fn() => ['guia', ['excluir' => 'Excluiu restaurante do Guia', 'ocultar' => 'Ocultou/mostrou restaurante no Guia', 'subir' => 'Mudou a ordem do TOP 10 do Guia', 'descer' => 'Mudou a ordem do TOP 10 do Guia', 'visto' => 'Marcou aviso do Guia como visto'][(string)($_POST['acao'] ?? '')] ?? ('Renovou/alterou contrato no Guia (' . mb_substr((string)($_POST['acao'] ?? ''), 0, 20) . ')')],
  'cul_evento_save' => fn() => ['agenda', 'Salvou evento na Agenda Cultural: ' . mb_substr((string)((json_decode((string)($_POST['data'] ?? ''), true) ?: [])['titulo'] ?? ''), 0, 100)],
  'cul_evento_del' => fn() => ['agenda', 'Apagou evento da Agenda Cultural'],
  'cine_del' => fn() => ['agenda', 'Tirou filme da página Cinema & Teatro'],
  'sj_evento_del' => fn() => ['agenda', 'Apagou evento da Agenda Sertaneja'],
  'pr_pauta_add' => fn() => ['pauta', 'Criou pauta para o Dr. Paulo Reis: ' . mb_substr((string)($_POST['titulo'] ?? ''), 0, 120)],
  'pr_pauta_del' => fn() => ['pauta', 'Apagou pauta do Dr. Paulo Reis'],
  'draft_unarchive' => fn() => ['rascunho', 'Devolveu rascunho arquivado para a fila'],
  'adreset' => fn() => ['config', 'Zerou as estatísticas dos anúncios', 'medio'],
  'upload_finish' => fn() => ['arquivo', 'Enviou arquivo (foto ou vídeo) para o painel'],
  'upload' => fn() => ['arquivo', 'Enviou arquivo (foto ou vídeo) para o painel'],
  'kit_dl' => fn() => ['download', 'Baixou/compartilhou: ' . mb_substr(trim(strip_tags((string)($_POST['o'] ?? ''))), 0, 200)],
  'sm_add' => fn() => ['studio', 'Enviou ' . (($_POST['tipo'] ?? '') === 'video' ? 'vídeo' : 'foto') . ' para o STUDIO NA MÍDIA'],
  'sm_del' => fn() => ['studio', 'Tirou material do banco do STUDIO NA MÍDIA'],
  'post_mark' => fn() => ['postagem', (($_POST['on'] ?? '1') === '1' ? 'Marcou como postado nas redes: ' : 'Desmarcou postagem: ') . mb_substr(trim(strip_tags((string)($_POST['t'] ?? ''))), 0, 160)],
];
if (isset($ATV_ACT[$a])) {
  register_shutdown_function(function () use ($a, $ATV_ACT) {
    try {
      if (http_response_code() >= 400) return;
      $u = $a === 'login' ? (users()[strtolower(trim((string)($_POST['user'] ?? '')))] ?? null) : me(false);
      if (!$u) return;
      $x = ($ATV_ACT[$a])(); atvAdd($u, $x[0], $x[1], $x[2] ?? '');
    } catch (Throwable $e) {}
  });
}
switch ($a) {
  /* ---------- Público ---------- */
  case 'ping':
    out(['ok' => true, 'php' => PHP_VERSION, 'setup' => !users(), 'uploadMax' => uploadMax(), 'bigMax' => BIG_MAX, 'write' => is_writable($D) && is_writable($UP)]);

  /* canal do YouTube a partir do link colado (aba Cortes da TV) */
  case 'yt_channel':
    me();
    $u = trim(p('url', 300));
    if (preg_match('~^@?([A-Za-z0-9._-]{3,60})$~', $u, $m) && strpos($u, '.') === false) $u = 'https://www.youtube.com/@' . $m[1];
    if (!preg_match('~^https?://(www\.|m\.)?youtube\.com/(channel/UC[A-Za-z0-9_-]{22}|@[A-Za-z0-9._-]{3,60}|c/[^/?#]{1,80}|user/[^/?#]{1,80})~', $u, $m)) fail('Cole o link do canal no YouTube, por exemplo https://www.youtube.com/@televisaostudio');
    $path = $m[2]; $id = preg_match('~^channel/(UC[A-Za-z0-9_-]{22})~', $path, $q) ? $q[1] : '';
    $ch = curl_init('https://www.youtube.com/' . $path . '?hl=pt-BR');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 12, CURLOPT_HTTPHEADER => ['Accept-Language: pt-BR,pt;q=0.9', 'Cookie: CONSENT=YES+1'], CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36']);
    $html = (string)curl_exec($ch); curl_close($ch);
    if (!$id && preg_match('~"(?:externalId|channelId)"\s*:\s*"(UC[A-Za-z0-9_-]{22})"~', $html, $q)) $id = $q[1];
    if (!$id && preg_match('~<link rel="canonical" href="https://www\.youtube\.com/channel/(UC[A-Za-z0-9_-]{22})"~', $html, $q)) $id = $q[1];
    if (!$id) fail('Não encontrei esse canal no YouTube. Confira o link e tente de novo.');
    $name = preg_match('~<meta property="og:title" content="([^"]*)"~', $html, $q) ? html_entity_decode($q[1], ENT_QUOTES, 'UTF-8') : '';
    $handle = preg_match('~"canonicalBaseUrl"\s*:\s*"/(@[A-Za-z0-9._-]+)"~', $html, $q) ? $q[1] : (strpos($path, '@') === 0 ? $path : '');
    out(['ok' => true, 'id' => $id, 'name' => mb_substr($name ?: 'Canal do YouTube', 0, 80), 'url' => 'https://www.youtube.com/' . ($handle ?: 'channel/' . $id)]);

  /* duração de um vídeo do YouTube (para preencher o formulário do painel) */
  case 'yt_dur':
    me();
    $vid = preg_replace('/[^A-Za-z0-9_-]/', '', p('id', 20)); if (strlen($vid) !== 11) fail('Link inválido.');
    $inf = ytInfo($vid); out(['ok' => $inf['dur'] > 0 || $inf['title'] !== '', 'dur' => $inf['dur'], 'title' => $inf['title']]);
    $ch = curl_init('https://www.youtube.com/watch?v=' . $vid . '&hl=pt-BR');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 3, CURLOPT_TIMEOUT => 12, CURLOPT_HTTPHEADER => ['Accept-Language: pt-BR,pt;q=0.9', 'Cookie: CONSENT=YES+1'], CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36']);
    $html = (string)curl_exec($ch); curl_close($ch);
    $sec = 0;
    if (preg_match('/"lengthSeconds"\s*:\s*"(\d+)"/', $html, $m)) $sec = (int)$m[1];
    elseif (preg_match('/itemprop="duration" content="PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/', $html, $m)) $sec = (int)($m[1] ?? 0) * 3600 + (int)($m[2] ?? 0) * 60 + (int)($m[3] ?? 0);
    $tit = preg_match('~<meta property="og:title" content="([^"]*)"~', $html, $m) ? mb_substr(html_entity_decode($m[1], ENT_QUOTES, 'UTF-8'), 0, 140) : '';
    out(['ok' => $sec > 0 || $tit !== '', 'dur' => $sec, 'title' => $tit]);

  case 'pub':
    try { autoRun(); } catch (Throwable $e) {}
    $ci = __DIR__ . '/conteudo-inicial.js';
    if (!is_file($ci) || filemtime($ci) < filemtime("$D/publico.php")) snapAgendar();
    $raw = pubLight();
    if ($raw === null) out(['ok' => true, 'empty' => true]);
    $votes = rd('votos') ?: [];
    sendJson('{"ok":true,"rev":' . rev() . ',"votes":' . json_encode((object)$votes) . ',"content":' . $raw . '}');

  case 'pub_body':
    // texto completo de uma notícia: a página carrega a lista sem os textos (mais leve no celular) e busca o texto ao abrir
    $id = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($_GET['id'] ?? ''));
    $P = json_decode((string)(rdRaw('publico') ?? '{}'), true);
    foreach ((array)($P['news'] ?? []) as $n) if (($n['id'] ?? '') === $id && $id !== '') { header('Cache-Control: public, max-age=300'); out(['ok' => true, 'id' => $id, 'body' => (string)($n['body'] ?? '')]); }
    fail('Notícia não encontrada.', 404);

  case 'hit':
    // um acesso ao site (ou o "estou aqui" a cada minuto); robôs ficam de fora
    $ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
    if ($ua === '' || preg_match('/bot|crawl|spider|slurp|lighthouse|headless|pagespeed|preview|facebookexternalhit|whatsapp|python|curl|wget|monitor/i', $ua)) out(['ok' => true]);
    $tz = new DateTimeZone('America/Sao_Paulo'); $now = new DateTime('now', $tz); $day = $now->format('Y-m-d'); $hr = (int)$now->format('G');
    $vis = substr(hash('sha256', $day . '|' . ip() . '|' . $ua . '|' . AGENT_KEY_HASH), 0, 16);
    $t = in_array($_POST['t'] ?? '', ['hb', 'tm', 'cv', 'vd'], true) ? $_POST['t'] : 'pv';
    if ($t === 'tm' || $t === 'cv' || $t === 'vd') { // tempo na página, cliques de conversão e vídeos abertos (desde 27/12/2026)
      $k = $t === 'cv' ? (in_array($_POST['k'] ?? '', DASH_CV, true) ? $_POST['k'] : '') : ($t === 'vd' ? substr(preg_replace('/[^A-Za-z0-9_-]/', '', (string)($_POST['v'] ?? '')), 0, 40) : '');
      $s = max(0, min(1800, (int)($_POST['s'] ?? 0))); $np = ($_POST['np'] ?? '') === '1';
      if (($t === 'tm' && $s > 0) || $k !== '') stEdit('d-' . $day, function ($d) use ($t, $k, $s, $np) {
        if ($t === 'tm') { $d['tm'] = ($d['tm'] ?? 0) + $s; if ($np) $d['tmn'] = ($d['tmn'] ?? 0) + 1; }
        elseif ($t === 'cv') $d['cv'][$k] = ($d['cv'][$k] ?? 0) + 1;
        else $d['vd'][$k] = ($d['vd'][$k] ?? 0) + 1;
        return $d;
      });
      out(['ok' => true]);
    }
    stEdit('live', function ($L) use ($vis) { $L[$vis] = time(); $lim = time() - 600; foreach ($L as $k => $v) if ($v < $lim) unset($L[$k]); return $L; });
    if ($t === 'pv') {
      $pg = preg_replace('/[^a-z]/', '', (string)($_POST['p'] ?? '')) ?: 'inicio'; $nid = preg_replace('/[^a-zA-Z0-9]/', '', (string)($_POST['n'] ?? ''));
      $ref = in_array($_POST['r'] ?? '', ['google', 'whatsapp', 'instagram', 'facebook', 'youtube', 'tiktok', 'x', 'outro', 'direto', 'chatgpt', 'perplexity', 'gemini', 'copilot', 'claude', 'bing', 'drpaulo'], true) ? $_POST['r'] : '';
      $mob = ($_POST['m'] ?? '') === '1' ? 'm' : 'd';
      $lgv = strtolower(substr((string)($_POST['l'] ?? ($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')), 0, 2)); $lgv = in_array($lgv, ['pt', 'en', 'es'], true) ? $lgv : 'outro';
      [$pais, $reg] = dashLocal((string)($_POST['z'] ?? '')); // país e região aproximados pelo fuso horário do aparelho (nada de IP)
      stEdit('d-' . $day, function ($d) use ($vis, $hr, $pg, $nid, $ref, $mob, $lgv, $pais, $reg) {
        $d['pv'] = ($d['pv'] ?? 0) + 1; $d['v2'] = 1;
        if (!isset($d['uv'][$vis])) { $d['uv'][$vis] = 1; $d['dev'][$mob] = ($d['dev'][$mob] ?? 0) + 1; $d['lg'][$lgv] = ($d['lg'][$lgv] ?? 0) + 1; $d['ct'][$pais] = ($d['ct'][$pais] ?? 0) + 1; if ($reg !== '') $d['rg'][$reg] = ($d['rg'][$reg] ?? 0) + 1; $d['uvn'][$vis] = 1; }
        else $d['uv'][$vis]++; // páginas por visitante no dia (para páginas por visita e taxa de saída)
        $d['h'] = $d['h'] ?? array_fill(0, 24, 0); $d['h'][$hr]++;
        $d['pg'][$pg] = ($d['pg'][$pg] ?? 0) + 1;
        if ($nid !== '') $d['nw'][$nid] = ($d['nw'][$nid] ?? 0) + 1;
        if ($ref !== '') $d['ref'][$ref] = ($d['ref'][$ref] ?? 0) + 1;
        return $d;
      });
    }
    if ($t === 'pv') { try { autoRun(); } catch (Throwable $e) {} }
    out(['ok' => true]);

  case 'contact':
    limit('contato', 5, 600);
    $name = p('name', 80); $msg = p('message', 2000);
    if ($name === '' || $msg === '') fail('Preencha seu nome e a mensagem.');
    locked(function () use ($name, $msg) {
      $c = rd('caixa') ?: ['msgs' => [], 'comments' => []];
      array_unshift($c['msgs'], ['id' => bin2hex(random_bytes(6)), 'name' => $name, 'phone' => p('phone', 30), 'email' => p('email', 120), 'subject' => p('subject', 60), 'message' => $msg, 'date' => time(), 'read' => false]);
      $c['msgs'] = array_slice($c['msgs'], 0, 500); wr('caixa', $c);
    });
    out(['ok' => true]);

  case 'comment':
    limit('comentario', 4, 120);
    $n = p('n', 40); $t = p('t', 200);
    if ($n === '' || $t === '') fail('Escreva seu nome e o comentário.');
    $flag = preg_match('~(https?://|www\.|\.com\b|\.br\b|\.net\b|wa\.me)~i', $t) ? 'link' : '';
    $cid = bin2hex(random_bytes(6));
    locked(function () use ($n, $t, $flag, $cid) {
      $c = rd('caixa') ?: ['msgs' => [], 'comments' => []];
      array_unshift($c['comments'], ['id' => $cid, 'n' => $n, 't' => $t, 'at' => time(), 'status' => 'pendente', 'pinned' => false, 'flag' => $flag]);
      $c['comments'] = array_slice($c['comments'], 0, 300); wr('caixa', $c);
    });
    out(['ok' => true, 'id' => $cid, 'status' => 'pendente']);

  case 'vote':
    limit('voto', 20, 60);
    $pid = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($_POST['pid'] ?? '')); $idx = (int)($_POST['idx'] ?? -1);
    if ($pid === '' || $idx < 0 || $idx > 19) fail('Voto inválido.');
    locked(function () use ($pid, $idx) { $v = rd('votos') ?: []; $v[$pid] = $v[$pid] ?? []; $v[$pid][$idx] = ($v[$pid][$idx] ?? 0) + 1; wr('votos', $v); });
    out(['ok' => true]);

  case 'adstat':
    limit('anuncio', 60, 60);
    $in = json_decode((string)($_POST['d'] ?? ''), true);
    if (!is_array($in) || count($in) > 50) out(['ok' => true]);
    locked(function () use ($in) {
      $st = rd('anuncios') ?: [];
      foreach ($in as $id => $ps) {
        $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$id); if ($id === '' || !is_array($ps)) continue;
        foreach ($ps as $pl => $o) {
          $pl = preg_replace('/[^a-z]/', '', (string)$pl); if ($pl === '' || !is_array($o)) continue;
          foreach (['v', 'c', 'o', 'l', 'w'] as $kk) { $n = min(50, max(0, (int)($o[$kk] ?? 0))); if ($n || $kk === 'v' || $kk === 'c') $st[$id][$pl][$kk] = ($st[$id][$pl][$kk] ?? 0) + $n; } /* v exibições, o visualizações, l cliques no site, w cliques no WhatsApp, c total de cliques */
        }
      }
      wr('anuncios', $st);
    });
    out(['ok' => true]);

  /* ---------- Acesso ---------- */
  case 'setup':
    if (users()) fail('O acesso do dono já foi criado. Entre com seu usuário e senha.', 403);
    $user = strtolower(trim((string)($_POST['user'] ?? ''))); $pass = (string)($_POST['pass'] ?? ''); $name = p('name', 60) ?: 'Dono';
    if (!preg_match('/^[a-z0-9._@-]{3,40}$/', $user)) fail('O usuário deve ter de 3 a 40 letras ou números, sem espaços nem acentos.');
    if (!strong($pass)) fail('A senha precisa ter 10 caracteres ou mais, com letras e números.');
    if ($pass !== (string)($_POST['pass2'] ?? '')) fail('As senhas não são iguais.');
    $u = ['id' => 'u1', 'user' => $user, 'name' => $name, 'role' => 'owner', 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'active' => true, 'must' => false, 'prev' => time(), 'prevIp' => ip()];
    locked(function () use ($u, $user) { if (!users()) wr('usuarios', [$user => $u]); });
    $st = (string)($_POST['state'] ?? ''); $pub = (string)($_POST['public'] ?? '');
    if ($st !== '' && json_decode($st) !== null && $pub !== '' && json_decode($pub) !== null && !rdRaw('estado')) { wrRaw('estado', $st); wrRaw('publico', $pub); bump(); }
    out(['ok' => true, 'token' => newSession($user), 'account' => acct($u)]);

  case 'login':
    $user = strtolower(trim((string)($_POST['user'] ?? ''))); $pass = (string)($_POST['pass'] ?? '');
    $key = 'login|' . ip();
    $fails = rd('falhas') ?: []; $mine = array_filter($fails[$key] ?? [], fn($x) => $x > time() - 900);
    if (count($mine) >= 5) fail('Muitas senhas erradas. Por segurança, o acesso foi bloqueado por 15 minutos.', 429);
    $u = users()[$user] ?? null;
    if (!$u || empty($u['active']) || !password_verify($pass, $u['hash'])) {
      locked(function () use ($key) { $f = rd('falhas') ?: []; $f[$key][] = time(); $f[$key] = array_slice($f[$key], -10); wr('falhas', $f); });
      usleep(400000); fail('Usuário ou senha incorretos.', 401);
    }
    $prev = acct($u);
    locked(function () use ($user, $pass) {
      $all = users(); $all[$user]['prev'] = time(); $all[$user]['prevIp'] = ip();
      if (password_needs_rehash($all[$user]['hash'], PASSWORD_DEFAULT)) $all[$user]['hash'] = password_hash($pass, PASSWORD_DEFAULT);
      wr('usuarios', $all);
      $f = rd('falhas') ?: []; unset($f['login|' . ip()]); wr('falhas', $f);
    });
    out(['ok' => true, 'token' => newSession($user), 'account' => $prev]);

  case 'logout':
    $tok = (string)($_SERVER['HTTP_X_TVS_TOKEN'] ?? '');
    if ($tok !== '') locked(function () use ($tok) { $s = rd('sessoes') ?: []; unset($s[hash('sha256', $tok)]); wr('sessoes', $s); });
    out(['ok' => true]);

  case 'password':
    $u = me(); $cur = (string)($_POST['current'] ?? ''); $new = (string)($_POST['new'] ?? '');
    if (!password_verify($cur, $u['hash'])) fail('A senha atual está incorreta.');
    if (!strong($new)) fail('A nova senha precisa ter 10 caracteres ou mais, com letras e números.');
    if ($new !== (string)($_POST['new2'] ?? '')) fail('As novas senhas não são iguais.');
    locked(function () use ($u, $new) { $all = users(); $k = strtolower($u['user']); $all[$k]['hash'] = password_hash($new, PASSWORD_DEFAULT); $all[$k]['must'] = false; wr('usuarios', $all); });
    out(['ok' => true, 'msg' => 'Senha trocada.']);

  /* ---------- Equipe (só o dono) ---------- */
  case 'user_add':
    owner();
    $user = strtolower(trim((string)($_POST['user'] ?? ''))); $pass = (string)($_POST['pass'] ?? '');
    if (!preg_match('/^[a-z0-9._@-]{3,40}$/', $user)) fail('O usuário deve ter de 3 a 40 letras ou números, sem espaços nem acentos.');
    if (!strong($pass)) fail('A senha provisória precisa ter 10 caracteres ou mais, com letras e números.');
    locked(function () use ($user, $pass) {
      $all = users(); if (isset($all[$user])) fail('Já existe alguém com esse usuário. Escolha outro.');
      $all[$user] = ['id' => preg_replace('/[^a-zA-Z0-9]/', '', (string)($_POST['id'] ?? '')) ?: bin2hex(random_bytes(6)), 'user' => $user, 'name' => p('name', 60), 'role' => 'admin', 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'active' => true, 'must' => true];
      wr('usuarios', $all);
    });
    out(['ok' => true]);

  case 'user_pass':
  case 'user_del':
  case 'user_active':
    owner();
    $user = strtolower(trim((string)($_POST['user'] ?? '')));
    $all = users();
    if (!isset($all[$user])) {
      // a pessoa está na Equipe do painel mas o acesso dela não existe no servidor: cria agora com a senha nova
      if ($a === 'user_pass') {
        if (!preg_match('/^[a-z0-9._@-]{3,40}$/', $user)) fail('Usuário inválido.');
        $pass = (string)($_POST['pass'] ?? ''); if (!strong($pass)) fail('A senha provisória precisa ter 10 caracteres ou mais, com letras e números.');
        locked(function () use ($user, $pass) {
          $all = users(); if (isset($all[$user])) return;
          $all[$user] = ['id' => preg_replace('/[^a-zA-Z0-9]/', '', (string)($_POST['id'] ?? '')) ?: bin2hex(random_bytes(6)), 'user' => $user, 'name' => p('name', 60), 'role' => 'admin', 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'active' => true, 'must' => true, 'created' => time()];
          wr('usuarios', $all);
        });
      }
      out(['ok' => true]);
    }
    if ($all[$user]['role'] === 'owner') fail('O acesso do dono não pode ser alterado por aqui.');
    if ($a === 'user_pass') { $pass = (string)($_POST['pass'] ?? ''); if (!strong($pass)) fail('A senha provisória precisa ter 10 caracteres ou mais, com letras e números.'); }
    locked(function () use ($a, $user) {
      $all = users();
      if ($a === 'user_del') unset($all[$user]);
      elseif ($a === 'user_pass') { $all[$user]['hash'] = password_hash((string)$_POST['pass'], PASSWORD_DEFAULT); $all[$user]['must'] = true; }
      else $all[$user]['active'] = ($_POST['active'] ?? '') === '1';
      wr('usuarios', $all);
    });
    if ($a !== 'user_active' || ($_POST['active'] ?? '') !== '1') killSessions($user);
    out(['ok' => true]);


  /* ---------- Agentes de IA: entregam rascunhos na fila do painel ---------- */
  case 'vid_pendentes':
  case 'vid_orient':
  case 'vid_chunk':
  case 'vid_trocar':
    // Equipe de vídeo: troca vídeos pesados (iPhone/câmera) por versões leves .mp4 que abrem rápido. O original fica guardado.
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $vidRx = '~^uploads/\d{4}-\d{2}/[a-f0-9]{16,40}\.(mov|mp4|m4v|webm)$~i';
    if ($a === 'vid_pendentes') {
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $achou = [];
      $walk = function ($o) use (&$walk, &$achou, $vidRx) { if (is_array($o)) { foreach ($o as $v) $walk($v); } elseif (is_string($o) && preg_match($vidRx, $o) && !isset($achou[$o])) $achou[$o] = 1; };
      if (is_array($st)) $walk($st['content'] ?? []); $walk(rd('smidia') ?: []);
      $L = []; foreach (array_keys($achou) as $f) { $fp = __DIR__ . '/' . $f; if (!is_file($fp)) continue; $L[] = ['path' => $f, 'bytes' => filesize($fp), 'url' => 'https://portaltelevisaostudio.com.br/' . $f]; }
      $ff = function_exists('shell_exec') ? trim((string)@shell_exec('command -v ffmpeg 2>/dev/null')) : '';
      out(['ok' => true, 'pendentes' => $L, 'ffmpegNoServidor' => $ff !== '']);
    }
    if ($a === 'vid_orient') {
      // marca vertical/horizontal conforme as medidas reais do vídeo (o celular às vezes grava a informação errada)
      $f = (string)($_POST['path'] ?? ''); $o = (string)($_POST['orient'] ?? '');
      if (!preg_match('~^uploads/\d{4}-\d{2}/[a-f0-9]{16,40}(-w)?\.(mov|mp4|m4v|webm)$~i', $f) || !in_array($o, ['v', 'h'], true)) fail('Dados inválidos.');
      $res = locked(function () use ($f, $o) {
        $n = 0; $marca = function ($o2) use (&$marca, $f, $o, &$n) { if (!is_array($o2)) return $o2; if (($o2['file'] ?? null) === $f && ($o2['fileKind'] ?? '') === 'video' && ($o2['orientation'] ?? '') !== $o) { $o2['orientation'] = $o; $n++; } foreach ($o2 as $k2 => $v) if (is_array($v)) $o2[$k2] = $marca($v); return $o2; };
        $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); if (is_array($st) && isset($st['content'])) { $st['content'] = $marca($st['content']); wr('estado', $st); }
        $pb = rd('publico') ?: []; if ($pb) { $pb = $marca($pb); wr('publico', $pb); }
        return ['n' => $n, 'rev' => $n ? bump() : 0];
      });
      out(['ok' => true, 'marcados' => $res['n']]);
    }
    $orig = (string)($_POST['path'] ?? '');
    if (!preg_match($vidRx, $orig) || !is_file(__DIR__ . '/' . $orig)) fail('Vídeo original não encontrado.');
    $id = substr(hash('sha256', $orig), 0, 32); $dir = "$D/partes/v$id";
    if ($a === 'vid_chunk') {
      $idx = (int)($_POST['index'] ?? -1); $cnt = (int)($_POST['count'] ?? 0);
      if ($cnt < 1 || $cnt > 200 || $idx < 0 || $idx >= $cnt) fail('Envio inválido.');
      $f = $_FILES['chunk'] ?? null;
      if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || $f['size'] > 2 * 1048576) fail('Uma parte não chegou.');
      if (!is_dir($dir)) @mkdir($dir, 0755, true); @file_put_contents("$dir/count", (string)$cnt);
      if (!move_uploaded_file($f['tmp_name'], "$dir/$idx.part")) fail('Não foi possível salvar a parte.', 500);
      out(['ok' => true]);
    }
    // vid_trocar: junta as partes, confere que é MP4 e troca a referência em todo o conteúdo
    $cnt = (int)@file_get_contents("$dir/count"); $clean = function () use ($dir) { foreach (glob("$dir/*") ?: [] as $x) @unlink($x); @rmdir($dir); };
    if ($cnt < 1) fail('Envio não encontrado.');
    for ($i = 0; $i < $cnt; $i++) if (!is_file("$dir/$i.part")) { $clean(); fail('Faltou uma parte.'); }
    $novo = preg_replace('~\.(mov|mp4|m4v|webm)$~i', '-w.mp4', $orig); $tmp = __DIR__ . '/' . $novo . '.tmp'; $out = fopen($tmp, 'wb');
    for ($i = 0; $i < $cnt; $i++) { $in = fopen("$dir/$i.part", 'rb'); stream_copy_to_stream($in, $out); fclose($in); } fclose($out); $clean();
    $h = (string)file_get_contents($tmp, false, null, 4, 4); $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp) ?: '';
    if ($h !== 'ftyp' || !in_array($mime, ['video/mp4', 'video/quicktime', 'application/octet-stream'], true) || filesize($tmp) < 10000) { @unlink($tmp); fail('O arquivo enviado não é um MP4 válido.'); }
    if (!@rename($tmp, __DIR__ . '/' . $novo)) { @unlink($tmp); fail('Não foi possível salvar o vídeo leve.', 500); }
    @chmod(__DIR__ . '/' . $novo, 0644);
    $res = locked(function () use ($orig, $novo) {
      $troca = function ($o) use (&$troca, $orig, $novo, &$n) { if (is_array($o)) { foreach ($o as $k2 => $v) $o[$k2] = $troca($v); return $o; } if ($o === $orig) { $n++; return $novo; } return $o; };
      $n = 0; $st = json_decode((string)(rdRaw('estado') ?? 'null'), true);
      if (is_array($st) && isset($st['content'])) { $st['content'] = $troca($st['content']); wr('estado', $st); }
      $pb = rd('publico') ?: []; if ($pb) { $pb = $troca($pb); wr('publico', $pb); }
      $SM = rd('smidia'); if ($SM) wr('smidia', $troca($SM));
      $rv = $n ? bump() : 0; return ['n' => $n, 'rev' => $rv];
    });
    out(['ok' => true, 'novo' => $novo, 'trocas' => $res['n'], 'antes' => filesize(__DIR__ . '/' . $orig), 'depois' => filesize(__DIR__ . '/' . $novo)]);

  case 'adm_alertas_ref':
    // leitura (chave dos agentes): alertas abertos e títulos dos rascunhos esperando, para conferir os botões dos alertas
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $A = admdep(); $st = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $cx = rd('caixa') ?: [];
    $dr = []; foreach (array_merge($cx['drafts'] ?? [], $st['content']['drafts'] ?? []) as $d) $dr[] = ['id' => $d['id'] ?? '', 'dep' => $d['dep'] ?? '', 'ed' => $d['ed'] ?? '', 'title' => $d['title'] ?? ''];
    $ar = json_decode((string)(rdRaw('rascunhos-arquivo') ?? '[]'), true) ?: []; $arq = array_map(fn($x) => ['motivo' => $x['motivo'] ?? '', 'at' => $x['arquivado'] ?? 0, 'id' => $x['item']['id'] ?? '', 'title' => $x['item']['title'] ?? ''], array_slice($ar, 0, 400));
    $rej = array_map(fn($x) => ['id' => $x['id'] ?? '', 'title' => $x['title'] ?? ''], array_slice($st['content']['draftsRejected'] ?? [], 0, 200));
    $P = prdep();
    out(['ok' => true, 'alertas' => array_map(fn($x) => ['id' => $x['id'], 't' => $x['t'], 'm' => $x['m'], 'ag' => $x['ag'], 'nid' => $x['nid'] ?? '', 'did' => $x['did'] ?? '', 'dep' => $x['dep'] ?? '', 'visto' => !empty($x['visto'])], array_slice($A['alertas'], 0, 30)), 'rascunhos' => $dr, 'arquivo' => $arq, 'recusados' => $rej, 'prlog' => array_slice($P['log'], 0, 60), 'prpub' => array_slice($P['pub'], 0, 40)]);

  case 'arte_renomear':
    // dá nome novo às capas SVG do portal já recoloridas, para o celular do leitor não mostrar a versão antiga guardada (cache)
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $res = locked(function () {
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
      if (!is_array($st) || !isset($st['content'])) return ['err' => 'Estado indisponível.'];
      $map = []; $n2 = 0;
      foreach ($st['content']['news'] as &$n) {
        $f = (string)($n['file'] ?? '');
        if (!preg_match('~^uploads/(\d{4}-\d{2})/((?:au|sj|pr|dm|sb|fm|cu)[\w]*)-[a-f0-9]+\.svg$~', $f, $m) || !is_file(__DIR__ . '/' . $f)) continue;
        $c = (string)file_get_contents(__DIR__ . '/' . $f); if (!str_contains($c, 'url(#f)')) continue; // só as que já estão na cor nova
        if (!isset($map[$f])) { $nf = 'uploads/' . $m[1] . '/' . $m[2] . '-' . bin2hex(random_bytes(6)) . '.svg'; if (@file_put_contents(__DIR__ . '/' . $nf, $c) === false) continue; @chmod(__DIR__ . '/' . $nf, 0644); $map[$f] = $nf; $n2++; }
        $n['file'] = $map[$f];
      } unset($n);
      foreach (($pb['news'] ?? []) as $i => $n) if (isset($map[$n['file'] ?? ''])) $pb['news'][$i]['file'] = $map[$n['file']];
      wr('estado', $st); wr('publico', $pb); $rv = bump();
      return ['n' => $n2, 'rev' => $rv];
    });
    if (!empty($res['err'])) fail($res['err'], 409);
    out(['ok' => true, 'renomeadas' => $res['n'], 'rev' => $res['rev']]);

  case 'arte_refazer':
    // refaz, no mesmo arquivo, as capas SVG geradas pelo portal com a cor do departamento e apaga os JPG 1200×675 para a equipe de imagens gerar de novo (pedido do dono em 30/12/2026)
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    require_once __DIR__ . '/seo-base.php';
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $svgs = 0; $jpgs = 0; $vistos = [];
    foreach (($st['content']['news'] ?? []) as $n) {
      $id = (string)($n['id'] ?? ''); if (!preg_match('/^[a-f0-9]{6,32}$/', $id) || isset($vistos[$id])) continue; $vistos[$id] = 1;
      $f = (string)($n['file'] ?? ''); $dep = artDep($n);
      if (preg_match('~^uploads/\d{4}-\d{2}/[\w-]+\.svg$~', $f) && is_file(__DIR__ . '/' . $f)) {
        $old = (string)file_get_contents(__DIR__ . '/' . $f);
        if (str_contains($old, 'TELEVISÃO STUDIO</text></svg>') && str_contains($old, 'viewBox="0 0 1200 675"')) { // só as capas feitas pelo portal
          $linha = preg_match('~<text x="70" y="600"[^>]*>(.*?)</text>~s', $old, $m) ? html_entity_decode($m[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : '';
          $tag = preg_match('~<text x="[\d.]+" y="117"[^>]*>(.*?)</text>~s', $old, $m) ? html_entity_decode($m[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : tvs_ed($n['ed'] ?? null);
          if (@file_put_contents(__DIR__ . '/' . $f, artSvg((string)($n['title'] ?? ''), $tag, $linha, $dep)) !== false) $svgs++;
        }
      }
      if (tvs_big_photo($n) === '') foreach (glob(__DIR__ . "/uploads/og/$id-*.jpg") ?: [] as $g) if (@unlink($g)) $jpgs++;
    }
    $rv = bump();
    out(['ok' => true, 'capasRefeitas' => $svgs, 'jpgApagados' => $jpgs, 'rev' => $rv]);

  case 'og_pending':
  case 'og_upload':
    // equipe de imagens: matérias que ainda não têm o JPG 1200×675 e o envio dele
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    require_once __DIR__ . '/seo-base.php';
    if ($a === 'og_pending') {
      $L = []; $P = rd('publico') ?: [];
      foreach (($P['news'] ?? []) as $n) {
        $id = (string)($n['id'] ?? ''); if (!preg_match('/^[a-f0-9]{6,32}$/', $id) || tvs_og_file($id) !== '' || tvs_big_photo($n) !== '') continue;
        $dpN = ['pl' => 'Plantão', 'sj' => 'Sertanejo & Rodeio', 'pr' => 'Dr. Paulo Reis', 'dm2' => 'DM2 em foco', 'sb' => 'Saúde & Bem-estar', 'fm' => 'Famosos & TV', 'cul' => 'Agenda Cultural'][artDep($n)] ?? '';
        $L[] = ['id' => $id, 'title' => (string)($n['title'] ?? ''), 'editoria' => !empty($n['sponsored']) ? 'Publicidade' : ($dpN !== '' ? $dpN : tvs_ed($n['ed'] ?? null)), 'foto' => tvs_news_photo($n) !== null ? tvs_site() . '/imagem.php?n=' . $id . '&foto=1' : '', 'dep' => artDep($n)];
        if (count($L) >= 200) break;
      }
      out(['ok' => true, 'faltam' => $L]);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $id = preg_replace('/[^a-f0-9]/', '', (string)($in['id'] ?? '')); $bin = base64_decode((string)($in['jpg'] ?? ''), true);
    if ($id === '' || $bin === false || strlen($bin) < 5000 || strlen($bin) > 900000) fail('Imagem inválida.');
    $sz = @getimagesizefromstring($bin); if (!$sz || ($sz['mime'] ?? '') !== 'image/jpeg' || $sz[0] !== 1200 || $sz[1] !== 675) fail('A imagem precisa ser JPG de 1200×675.');
    $dir = __DIR__ . '/uploads/og'; if (!is_dir($dir)) { @mkdir($dir, 0755, true); @file_put_contents("$dir/index.html", ''); }
    foreach (glob("$dir/$id-*.jpg") ?: [] as $old) @unlink($old);
    $fn = "$dir/$id-" . substr(sha1($bin), 0, 8) . '.jpg';
    if (file_put_contents($fn, $bin) === false) fail('Não foi possível gravar a imagem.', 500);
    @chmod($fn, 0644);
    out(['ok' => true, 'url' => tvs_site() . '/uploads/og/' . basename($fn)]);

  case 'agent_backlog':
  case 'agent_backlog_set':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'agent_backlog') {
      $st = json_decode((string)(rdRaw('estado') ?? '{}'), true) ?: []; $cx = rd('caixa') ?: [];
      $L = [];
      foreach (array_merge($cx['drafts'] ?? [], $st['content']['drafts'] ?? []) as $d) $L[] = ['id' => $d['id'] ?? '', 'criado' => date('c', (int)($d['created'] ?? 0)), 'horas' => round((time() - (int)($d['created'] ?? 0)) / 3600, 1), 'dep' => $d['dep'] ?? '', 'ed' => $d['ed'] ?? '', 'plantao' => !empty($d['plantao']), 'sensivel' => autoSens($d), 'liberada' => !empty($d['lib']),
        'title' => $d['title'] ?? '', 'description' => $d['description'] ?? '', 'nota' => (string)($d['iaNote'] ?? ''), 'body' => mb_substr((string)($d['body'] ?? ''), 0, 1500)];
      out(['ok' => true, 'agora' => date('c'), 'rascunhos' => $L]);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    if (!empty($in['trocar']) && is_array($in['trocar'])) { // correção de termos pedida pelo dono: [{id, title?, de:[...], para:[...]}]
      $n = locked(function () use ($in) {
        $cnt = 0; $fx = function (array &$d, array $t) use (&$cnt) { if (($d['id'] ?? '') !== (string)($t['id'] ?? '')) return false;
          if (!empty($t['title'])) $d['title'] = mb_substr(trim(strip_tags((string)$t['title'])), 0, 140);
          foreach ((array)($t['de'] ?? []) as $i => $de) { $pa = (string)(($t['para'] ?? [])[$i] ?? ''); if ($de === '') continue; foreach (['title', 'description', 'body'] as $f) if (isset($d[$f])) $d[$f] = str_replace((string)$de, $pa, (string)$d[$f]); }
          $cnt++; return true; };
        $cx = rd('caixa') ?: []; foreach ($cx['drafts'] ?? [] as $i => $d) foreach ($in['trocar'] as $t) if ($fx($d, (array)$t)) $cx['drafts'][$i] = $d; wr('caixa', $cx);
        $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); if (is_array($st) && isset($st['content'])) { foreach ($st['content']['drafts'] ?? [] as $i => $d) foreach ($in['trocar'] as $t) if ($fx($d, (array)$t)) $st['content']['drafts'][$i] = $d; wr('estado', $st); bump(); }
        return $cnt; });
      out(['ok' => true, 'corrigidos' => $n]);
    }
    $lib = array_map('strval', (array)($in['liberar'] ?? [])); $libS = array_map('strval', (array)($in['liberarSensiveis'] ?? [])); $ven = [];
    foreach ((array)($in['vencidas'] ?? []) as $v) if (is_array($v) && !empty($v['id'])) $ven[(string)$v['id']] = mb_substr(trim(strip_tags((string)($v['motivo'] ?? 'Assunto vencido'))), 0, 200);
    $r = locked(function () use ($lib, $libS, $ven) {
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $cx = rd('caixa') ?: ['msgs' => [], 'comments' => [], 'drafts' => []];
      $nl = 0; $nv = 0; $rej = [];
      foreach ($cx['drafts'] as $i => &$d) { if (in_array($d['id'] ?? '', $libS, true)) { $d['libSens'] = 1; $d['lib'] = 1; $nl++; } elseif (in_array($d['id'] ?? '', $lib, true)) { $d['lib'] = 1; $nl++; } elseif (isset($ven[$d['id'] ?? ''])) { $rej[] = $d + ['iaNote' => 'REPROVADO: ' . $ven[$d['id']]]; unset($cx['drafts'][$i]); $nv++; } } unset($d);
      $cx['drafts'] = array_values($cx['drafts']);
      if (is_array($st) && isset($st['content'])) {
        foreach (($st['content']['drafts'] ?? []) as $i => &$d) { if (in_array($d['id'] ?? '', $libS, true)) { $d['libSens'] = 1; $d['lib'] = 1; $nl++; } elseif (in_array($d['id'] ?? '', $lib, true)) { $d['lib'] = 1; $nl++; } elseif (isset($ven[$d['id'] ?? ''])) { $rej[] = $d; $rej[count($rej) - 1]['iaNote'] = 'REPROVADO: ' . $ven[$d['id']]; unset($st['content']['drafts'][$i]); $nv++; } } unset($d);
        $st['content']['drafts'] = array_values($st['content']['drafts'] ?? []);
        foreach ($rej as &$x) { $x['ia'] = 'reprovado'; } unset($x);
        $st['content']['draftsRejected'] = array_slice(array_merge($rej, $st['content']['draftsRejected'] ?? []), 0, 200);
        wr('estado', $st); bump();
      }
      wr('caixa', $cx);
      return ['liberadas' => $nl, 'vencidas' => $nv];
    });
    @unlink("$D/autopub-ultimo.txt");
    out(['ok' => true] + $r);

  case 'agent_drafts':
  case 'agent_recent':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'agent_recent') {
      $st = json_decode((string)(rdRaw('estado') ?? '{}'), true) ?: []; $c = rd('caixa') ?: [];
      $lim = time() - 3 * 86400; $t = [];
      foreach (array_merge($c['drafts'] ?? [], $st['content']['drafts'] ?? []) as $d) if (($d['created'] ?? 0) >= $lim) $t[] = ['titulo' => $d['title'] ?? '', 'editoria' => $d['ed'] ?? '', 'fila' => true];
      foreach ($st['content']['news'] ?? [] as $n) if (($n['created'] ?? 0) >= $lim) $t[] = ['titulo' => $n['title'] ?? '', 'editoria' => $n['ed'] ?? '', 'publicada' => true];
      out(['ok' => true, 'itens' => array_slice($t, 0, 200)]);
    }
    $in = json_decode((string)($_POST['drafts'] ?? file_get_contents('php://input')), true);
    if (isset($in['drafts'])) $in = $in['drafts'];
    if (!is_array($in) || !$in) fail('Envie a lista "drafts".');
    $EDS = ['cidade', 'politica', 'economia', 'esportes', 'entretenimento', 'saude', 'horoscopo', 'internacional'];
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    $res = locked(function () use ($in, $EDS, $tx) {
      $c = rd('caixa') ?: ['msgs' => [], 'comments' => []]; $c['drafts'] = $c['drafts'] ?? [];
      $seen = rd('agentes') ?: []; $add = 0; $dup = 0; $bad = [];
      foreach (array_slice($in, 0, 30) as $i => $d) {
        if (!is_array($d)) { $bad[] = $i; continue; }
        $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($d['ext'] ?? ''));
        $title = $tx($d['title'] ?? '', 140); $body = semAvisoIA(mb_substr(trim(strip_tags((string)($d['body'] ?? ''))), 0, 15000));
        $ed = (string)($d['ed'] ?? '');
        if ($ext === '' || $title === '' || $body === '' || !in_array($ed, $EDS, true)) { $bad[] = $i; continue; }
        if (in_array($ext, $seen, true)) { $dup++; continue; }
        $stock = [];
        foreach (array_slice((array)($d['stock'] ?? []), 0, 3) as $o) {
          if (!is_array($o)) continue; $u = (string)($o['url'] ?? '');
          if (!preg_match('~^https://[a-z0-9.-]*ftcdn\.net/~i', $u)) continue;
          $stock[] = ['id' => $tx($o['id'] ?? '', 20), 'name' => $tx($o['name'] ?? '', 160), 'url' => $u, 'pricing' => ($o['pricing'] ?? '') === 'free' ? 'free' : 'paid', 'w' => (int)($o['w'] ?? 0), 'h' => (int)($o['h'] ?? 0)];
        }
        $src = []; foreach (array_slice((array)($d['sources'] ?? []), 0, 10) as $s) { $s = $tx($s, 400); if ($s !== '') $src[] = $s; }
        $dep = ($d['dep'] ?? '') === 'bm' ? 'bm' : '';
        $c['drafts'][] = ['id' => bin2hex(random_bytes(6)), 'ext' => $ext, 'created' => time(), 'title' => $title, 'description' => $tx($d['description'] ?? '', 300), 'body' => $body,
          'ed' => $ed, 'dep' => $dep, 'org' => $dep ? preg_replace('/[^a-z]/', '', (string)($d['org'] ?? '')) : '', 'plantao' => !empty($d['plantao']), 'head' => false, 'sugHead' => !empty($d['head']),
          'sources' => $src, 'ia' => 'aprovado', 'iaNote' => $tx($d['iaNote'] ?? '', 400), 'textoOk' => false,
          'img' => ['stock' => $stock ?: 'indisponivel'], 'imgChoice' => '', 'arte' => ['v' => 0, 'st' => 'aprovada', 'note' => $tx($d['arteNote'] ?? 'Arte gerada pelo painel a partir do título aprovado.', 300)], 'arteOk' => false];
        $seen[] = $ext; $add++;
      }
      $c['drafts'] = array_slice($c['drafts'], -80); wr('caixa', $c); wr('agentes', array_slice($seen, -800));
      return ['added' => $add, 'duplicados' => $dup, 'invalidos' => $bad];
    });
    out(['ok' => true] + $res);

  /* ---------- Departamento Dr. Paulo Reis: matérias de saúde a partir do site drpauloreismetabolica.com.br ---------- */
  case 'pr_state':
  case 'pr_publish':
  case 'pr_note':
  case 'pr_pauta_status':
  case 'pr_pauta_agent':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'pr_state' && rd('prdep') === null) locked(function () { if (rd('prdep') !== null) return; $P = prdep(); $P['cfg']['start'] = (new DateTime('today', new DateTimeZone('America/Sao_Paulo')))->getTimestamp(); wr('prdep', $P); }); // grava o início do departamento uma única vez
    if ($a === 'pr_state') prAviso();
    if ($a === 'pr_state') { $P = prdep(); out(['ok' => true, 'regraDoDono' => 'Por dia: 1 matéria do Dr. Paulo Reis vai ao ar automaticamente (depois da revisão da Administração) e as outras esperam a aprovação do dono, publicando sozinhas às 20h se ele não aprovar. Em pr_publish, envie "risco": "alto" quando a matéria trouxer estudo novo, números, imprensa, casos ou afirmações fortes (essas sempre esperam o dono); "risco": "baixo" para explicações educativas baseadas no site. Toda matéria deve ter o link da página correspondente do site drpauloreismetabolica.com.br em sourceUrl. Escreva com palavras próprias: não repita frases inteiras do site (o Google mostra só um dos dois textos quando são parecidos).', 'automaticaHoje' => prAutoHoje($P), 'cfg' => $P['cfg'], 'podePublicar' => prCan($P), 'hoje' => prToday($P), 'pautas' => array_values(array_filter($P['pautas'], fn($x) => ($x['st'] ?? '') === 'fila' && (int)($x['desde'] ?? 0) <= time())), 'feitos' => array_slice($P['done'], -400), 'recentes' => array_slice($P['pub'], 0, 30), 'agendadas' => array_values(array_map(fn($x) => ['id' => $x['id'], 'titulo' => $x['titulo'], 'liberadaEm' => date('c', (int)$x['desde'])], array_filter($P['pautas'], fn($x) => ($x['st'] ?? '') === 'fila' && (int)($x['desde'] ?? 0) > time())))]); }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    if ($a === 'pr_note') { $m = mb_substr(trim(strip_tags((string)($in['msg'] ?? ''))), 0, 200); if ($m === '') fail('Mensagem vazia.'); locked(function () use ($m, $in) { $P = prdep(); array_unshift($P['log'], ['t' => time(), 'ag' => max(0, min(9, (int)($in['ag'] ?? 0))), 'm' => $m]); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P); }); out(['ok' => true]); }
    if ($a === 'pr_pauta_agent') { // pauta enviada pela equipe técnica a pedido do dono (prioridade; 'desde' segura a pauta até a data)
      $t = mb_substr(trim(strip_tags((string)($in['titulo'] ?? ''))), 0, 160); $o = mb_substr(trim(strip_tags((string)($in['orientacao'] ?? ''))), 0, 4000);
      if ($t === '' || $o === '') fail('Pauta sem título ou orientação.');
      $links = array_values(array_filter(array_map('trim', (array)($in['links'] ?? [])), fn($x) => preg_match('~^https://[^\s<>"]+$~', $x)));
      $eid = preg_replace('/[^a-f0-9]/', '', (string)($in['id'] ?? ''));
      if ($eid !== '') { // corrigir uma pauta existente (mantém a situação dela)
        $ok = locked(function () use ($eid, $t, $o, $in) { $P = prdep(); $hit = false; foreach ($P['pautas'] as &$x) if (($x['id'] ?? '') === $eid) { $x['titulo'] = $t; $x['orientacao'] = $o; if (isset($in['links'])) $x['links'] = array_slice(array_values(array_filter(array_map('trim', (array)$in['links']), fn($u) => preg_match('~^https://[^\s<>"]+$~', $u))), 0, 12); $hit = true; } unset($x); if ($hit) { array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Pauta corrigida a pedido do dono: “' . mb_substr($t, 0, 80) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P); } return $hit; });
        if (!$ok) fail('Pauta não encontrada.', 404); out(['ok' => true, 'id' => $eid]);
      }
      $x = ['id' => bin2hex(random_bytes(5)), 'titulo' => $t, 'orientacao' => $o, 'links' => array_slice($links, 0, 12), 'por' => 'Dono do portal', 'de' => 'portal', 'criada' => time(), 'st' => 'fila', 'prioridade' => true, 'desde' => max(0, (int)($in['desde'] ?? 0))];
      locked(function () use ($x) { $P = prdep(); array_unshift($P['pautas'], $x); $P['pautas'] = array_slice($P['pautas'], 0, 120); array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Pauta prioritária do dono: “' . mb_substr($x['titulo'], 0, 80) . '”' . ($x['desde'] > time() ? ' · liberada em ' . date('d/m', $x['desde']) : ' · entra na frente da fila')]); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P); });
      out(['ok' => true, 'id' => $x['id']]); }
    if ($a === 'pr_pauta_status') { $pid = preg_replace('/[^a-z0-9]/', '', (string)($in['id'] ?? '')); $st = in_array($in['st'] ?? '', ['fila', 'escrevendo', 'descartada'], true) ? $in['st'] : 'fila'; $why = mb_substr(trim(strip_tags((string)($in['nota'] ?? ''))), 0, 200);
      $ok = locked(function () use ($pid, $st, $why) { $P = prdep(); foreach ($P['pautas'] as &$x) if ($x['id'] === $pid) { $x['st'] = $st; $x['nota'] = $why; wr('prdep', $P); return true; } return false; }); out(['ok' => (bool)$ok]); }
    // pr_publish: publica a matéria direto no portal, dentro do limite diário
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $title = $tx($in['title'] ?? '', 140); $desc = $tx($in['description'] ?? '', 300);
    $body = mb_substr(trim(strip_tags(str_replace("\r", '', (string)($in['body'] ?? '')))), 0, 15000);
    if ($ext === '' || $title === '' || $body === '' || $desc === '') fail('Faltam ext, title, description ou body.');
    $tags = array_values(array_intersect(PR_TAGS, (array)($in['tags'] ?? []))); if (!$tags) $tags = ['Saúde'];
    $src = (string)($in['sourceUrl'] ?? ''); if ($src !== '' && !preg_match('~^https://(www\.)?drpauloreismetabolica\.com\.br/~', $src)) fail('Fonte precisa ser do site drpauloreismetabolica.com.br.');
    $srcT = $tx($in['sourceTitle'] ?? '', 160);
    $video = (string)($in['video'] ?? ''); if ($video !== '' && !preg_match('~^https://(www\.)?(youtube\.com/(watch\?v=|shorts/)|youtu\.be/)[A-Za-z0-9_-]{11}~', $video)) $video = '';
    $pid = preg_replace('/[^a-z0-9]/', '', (string)($in['pauta'] ?? ''));
    $P0 = prdep(); if (in_array($ext, $P0['done'], true)) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    $why = prCan($P0, true); if ($why !== true) out(['ok' => false, 'limite' => true, 'error' => $why], 429);
    // a partir da 3ª matéria do dia, só com conteúdo forte e novo: post do blog, vídeo longo ou pauta (Short e conteúdo antigo ficam para garantir o mínimo de 2)
    $tipo = (string)($in['tipo'] ?? '');
    if (prToday($P0) >= 2 && !in_array($tipo, ['post', 'video', 'pauta'], true)) out(['ok' => false, 'limite' => true, 'error' => 'A 3ª matéria do dia só sai com post do blog, vídeo longo ou pauta.'], 429);
    $file = prImage((string)($in['img'] ?? ''));
    if (!$file) $file = autoArte($title, 'Dr. Paulo Reis'); // sem foto do site do médico: capa própria do portal com o título
    $risco = ($in['risco'] ?? '') === 'alto' ? 'alto' : 'baixo';
    $res = locked(function () use ($ext, $title, $desc, $body, $tags, $src, $srcT, $video, $pid, $file, $risco) {
      $P = prdep(); if (in_array($ext, $P['done'], true)) return ['dup' => true];
      $why = prCan($P, true); if ($why !== true) return ['lim' => $why];
      if (empty($P['cfg']['on'])) { // publicação automática desligada: vai para a fila de aprovação da Redação
        $cx = rd('caixa') ?: ['msgs' => [], 'comments' => [], 'drafts' => []]; $did = bin2hex(random_bytes(6));
        $cx['drafts'][] = ['id' => $did, 'ext' => 'pr-' . $ext, 'created' => time(), 'title' => $title, 'description' => $desc, 'body' => $body . "\n" . PR_AVISO, 'ed' => 'saude', 'dep' => 'pr', 'org' => '', 'plantao' => false, 'head' => false, 'sugHead' => false,
          'sources' => $src !== '' ? ['Dr. Paulo Reis — ' . ($srcT !== '' ? $srcT . ' — ' : '') . $src] : [], 'video' => $video, 'ia' => 'aprovado', 'iaNote' => 'Departamento Dr. Paulo Reis (publicação automática desligada)', 'textoOk' => false,
          'img' => ['stock' => 'indisponivel'], 'imgChoice' => '', 'arte' => ['v' => 0, 'st' => 'aprovada', 'note' => 'Arte gerada pelo painel a partir do título.'], 'arteOk' => false];
        $cx['drafts'] = array_slice($cx['drafts'], -80); wr('caixa', $cx);
        $P['done'][] = $ext; array_unshift($P['pub'], ['id' => '', 'title' => $title, 'ext' => $ext, 'at' => time(), 'tags' => $tags, 'src' => $src, 'pauta' => $pid, 'fila' => true]); $P['pub'] = array_slice($P['pub'], 0, 300);
        array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Enviou para aprovação na Redação: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60);
        wr('prdep', $P); return ['fila' => true];
      }
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
      if (!is_array($st) || !isset($st['content'])) return ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
      $nid = bin2hex(random_bytes(6)); $sign = trim((string)($P['cfg']['sign'] ?? '')) ?: PR_SIGN;
      if (admGate()) { // revisão da Administração antes de ir ao ar
        $full = semAvisoIA($body) . ($src !== '' ? "\nFonte: Dr. Paulo Reis — " . ($srcT !== '' ? $srcT . ' — ' : '') . $src : '') . ($file ? "\nImagem: reprodução do conteúdo original do Dr. Paulo Reis." : '') . "\nTexto produzido com apoio de inteligência artificial e revisado pela redação da Televisão Studio.\n" . PR_AVISO;
        $n = ['id' => $nid, 'created' => time(), 'ed' => 'saude', 'title' => $title, 'description' => $desc, 'body' => $full, 'plantao' => false, 'head' => false, 'author' => $sign, 'editor' => '', 'sponsored' => false,
          'video' => $video, 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'pr', 'tags' => $tags, 'ext' => $ext] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
        $AD = admdep(); $AD['fila'][] = ['id' => $nid, 'tipo' => 'pr', 'at' => time(), 'pauta' => $pid, 'n' => $n, 'risco' => $risco]; $AD['fila'] = array_slice($AD['fila'], -40);
        admLog($AD, 0, 'Recebeu do Dr. Paulo Reis para revisar antes de publicar: “' . mb_substr($title, 0, 90) . '”'); wr('admdep', $AD);
        $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
        $slot0 = gradeJanela('pr', prToday($P));
        array_unshift($P['pub'], ['id' => '', 'title' => $title, 'ext' => $ext, 'at' => time(), 'tags' => $tags, 'src' => $src, 'pauta' => $pid, 'adm' => $nid] + ($slot0 ? ['slot' => $slot0] : [])); $P['pub'] = array_slice($P['pub'], 0, 300);
        if ($pid !== '') foreach ($P['pautas'] as &$x) if ($x['id'] === $pid) { $x['st'] = 'revisao'; } unset($x);
        array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Enviou para revisão da Administração: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60);
        wr('prdep', $P); return ['adm' => true];
      }
      if ($risco === 'alto' || prAutoHoje($P) >= 1) { // sem revisão da Administração: a manual do dia espera o dono
        $P['done'][] = $ext; array_unshift($P['pub'], ['id' => '', 'title' => $title, 'ext' => $ext, 'at' => time(), 'tags' => $tags, 'src' => $src, 'pauta' => $pid, 'adm' => $nid]); $P['pub'] = array_slice($P['pub'], 0, 300);
        prParaEspera($P, ['ext' => $ext, 'title' => $title, 'description' => $desc, 'body' => $body . ($src !== '' ? "\nFonte: Dr. Paulo Reis — " . $src : '') . "\n" . PR_AVISO, 'video' => $video, 'file' => $file, 'tags' => $tags], $nid, 'Matéria manual do dia: se não for aprovada até as 20h, é publicada sozinha.');
        wr('prdep', $P); return ['espera' => true];
      }
      $full = semAvisoIA($body) . ($src !== '' ? "\nFonte: Dr. Paulo Reis — " . ($srcT !== '' ? $srcT . ' — ' : '') . $src : '') . ($file ? "\nImagem: reprodução do conteúdo original do Dr. Paulo Reis." : '') . "\nTexto produzido com apoio de inteligência artificial e revisado pela redação da Televisão Studio.\n" . PR_AVISO;
      $n = ['id' => $nid, 'created' => time(), 'ed' => 'saude', 'title' => $title, 'description' => $desc, 'body' => $full, 'plantao' => false, 'head' => false, 'author' => $sign, 'editor' => '', 'sponsored' => false,
        'video' => $video, 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'pr', 'tags' => $tags, 'ext' => $ext] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      wr('estado', $st); wr('publico', $pb); $rv = bump();
      $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
      array_unshift($P['pub'], ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'tags' => $tags, 'src' => $src, 'pauta' => $pid, 'auto' => true]); $P['pub'] = array_slice($P['pub'], 0, 300);
      if ($pid !== '') foreach ($P['pautas'] as &$x) if ($x['id'] === $pid) { $x['st'] = 'publicada'; $x['news'] = $nid; $x['at'] = time(); }
      unset($x);
      array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Publicou no portal: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60);
      wr('prdep', $P); return ['id' => $nid, 'rev' => $rv];
    });
    if (!empty($res['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    if (!empty($res['lim'])) out(['ok' => false, 'limite' => true, 'error' => $res['lim']], 429);
    if (!empty($res['err'])) fail($res['err'], 409);
    if (!empty($res['fila'])) out(['ok' => true, 'fila' => true, 'msg' => 'Publicação automática desligada: a matéria foi para a fila de aprovação da Redação.']);
    if (!empty($res['espera'])) out(['ok' => true, 'espera' => true, 'msg' => 'Matéria manual do dia: foi para a aprovação do dono na aba Dr. Paulo Reis. Se ele não aprovar até as 20h, é publicada sozinha (conta no limite do dia).']);
    if (!empty($res['adm'])) out(['ok' => true, 'revisao' => true, 'msg' => 'Matéria enviada para a revisão da Administração. Ela vai ao ar assim que for aprovada (conta no limite do dia).']);
    $sl = strtr(mb_strtolower($title, 'UTF-8'), ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n']);
    $sl = trim((string)preg_replace('/[^a-z0-9]+/', '-', $sl), '-'); if (strlen($sl) > 70) $sl = rtrim(substr($sl, 0, 70), '-');
    out(['ok' => true, 'id' => $res['id'], 'agendada' => !empty($res['agendada']) ? gradeHHMM((int)$res['agendada']) : null, 'url' => 'https://portaltelevisaostudio.com.br/noticia.php?n=' . ($sl ?: 'noticia') . '-' . $res['id'], 'imagem' => $file ? true : false]);

  case 'sj_agenda':
    header('Cache-Control: public, max-age=300');
    out(['ok' => true, 'aviso' => SJ_AVISO, 'eventos' => array_map(fn($e) => array_intersect_key($e, array_flip(['id', 'titulo', 'artista', 'tipo', 'cidade', 'uf', 'local', 'data', 'fim', 'hora', 'ingressos', 'fonte', 'status', 'obs', 'news'])), sjAgenda())]);

  /* ---------- Administração: agentes ---------- */
  case 'adm_state':
  case 'adm_note':
  case 'adm_review':
  case 'adm_approve':
  case 'adm_alert':
  case 'adm_report':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'adm_state') {
      try { planoAplicar(); planoAvisos(); prFallback(); culPendentes(); } catch (Throwable $e) {}
      $A = admdep(); $tz = new DateTimeZone('America/Sao_Paulo'); $now = new DateTime('now', $tz);
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $cx = rd('caixa') ?: [];
      $pend = [];
      foreach ($A['fila'] as $f) $pend[] = ['tipo' => 'pr', 'id' => $f['id'], 'recebida' => date('c', (int)$f['at']), 'departamento' => 'Dr. Paulo Reis', 'title' => $f['n']['title'], 'description' => $f['n']['description'], 'body' => $f['n']['body'], 'ed' => 'saude'];
      $lim = time() - 36 * 3600;
      foreach (array_merge($cx['drafts'] ?? [], $st['content']['drafts'] ?? []) as $d) {
        if (!admPrecisa($d) || !empty($d['admOk']) || !empty($d['admNo']) || in_array($d['dep'] ?? '', ['pr', 'sj'], true)) continue;
        if ((int)($d['created'] ?? 0) < (!empty($d['plantao']) ? time() - 12 * 3600 : $lim)) continue;
        $pend[] = ['tipo' => 'rascunho', 'id' => (string)($d['id'] ?? ''), 'recebida' => date('c', (int)($d['created'] ?? 0)), 'departamento' => ($d['dep'] ?? '') === 'bm' ? 'Brasília e Mundo' : 'Redação', 'plantao' => !empty($d['plantao']), 'ed' => $d['ed'] ?? '', 'title' => $d['title'] ?? '', 'description' => $d['description'] ?? '', 'body' => $d['body'] ?? '', 'sources' => $d['sources'] ?? []];
      }
      $rec = [];
      foreach (($st['content']['news'] ?? []) as $n) {
        if ((int)($n['created'] ?? 0) < time() - 30 * 3600) continue;
        if (isset($A['rev'][$n['id'] ?? ''])) continue;
        $rec[] = ['id' => $n['id'], 'publicada' => date('c', (int)$n['created']), 'ed' => $n['ed'] ?? '', 'departamento' => ($n['dep'] ?? '') === 'pr' ? 'Dr. Paulo Reis' : (($n['dep'] ?? '') === 'sb' ? 'Saúde & Bem-estar (revisão prioritária)' : (($n['dep'] ?? '') === 'fm' ? 'Famosos & TV (revisão jurídica prioritária)' : (($n['dep'] ?? '') === 'dm2' ? 'DM2 em foco' : (($n['ed'] ?? '') === 'sertanejo' ? 'Sertanejo & Rodeio' : (($n['auto'] ?? '') === 'bm' ? 'Brasília e Mundo' : 'Redação'))))), 'plantao' => !empty($n['plantao']), 'title' => $n['title'] ?? '', 'description' => $n['description'] ?? '', 'body' => $n['body'] ?? '', 'url' => admUrl((string)$n['id'], (string)($n['title'] ?? ''))];
        if (count($rec) >= 40) break;
      }
      $d0 = stRead('d-' . $now->format('Y-m-d')); $d1 = stRead('d-' . (clone $now)->modify('-1 day')->format('Y-m-d'));
      $AU = autoCfg(); $hoje = $now->format('Y-m-d'); $pubHoje = 0; $porEd = [];
      foreach (($st['content']['news'] ?? []) as $n) if ((new DateTime('@' . (int)($n['created'] ?? 0)))->setTimezone($tz)->format('Y-m-d') === $hoje) { $pubHoje++; $e = $n['ed'] ?? '?'; $porEd[$e] = ($porEd[$e] ?? 0) + 1; }
      $last = 0; foreach (($st['content']['news'] ?? []) as $n) $last = max($last, (int)($n['created'] ?? 0));
      $relHoje = false; foreach ($A['rel'] as $r) if (($r['data'] ?? '') === $hoje) $relHoje = true;
      $ini = (clone $now)->setTime(0, 0)->getTimestamp(); $eq = [];
      foreach (atvLer($ini) as $x) { $k = $x['n'] ?? $x['u']; $eq[$k] = $eq[$k] ?? ['acoes' => 0, 'downloads' => 0, 'sensiveis' => 0, 'lista' => []]; $eq[$k]['acoes']++; if (($x['tp'] ?? '') === 'download') $eq[$k]['downloads']++; if (!empty($x['s'])) $eq[$k]['sensiveis']++; if (count($eq[$k]['lista']) < 60) $eq[$k]['lista'][] = (new DateTime('@' . $x['t']))->setTimezone($tz)->format('H:i') . ' · ' . $x['m'] . ' (' . ($x['d'] ?? '') . ')'; }
      $equipeHoje = ['observacao' => 'Ações de hoje dos colaboradores humanos no painel (o dono não entra). Downloads = kits de stories, artes da TV, roteiros em PDF, artes das matérias e propostas.', 'porPessoa' => $eq ?: new stdClass];
      out(['ok' => true, 'agora' => $now->format('c'), 'cfg' => $A['cfg'], 'pendentes' => $pend, 'revisar' => $rec, 'equipeHoje' => $equipeHoje,
        'operacao' => ['publicadasHoje' => $pubHoje, 'porEditoria' => $porEd, 'ultimaPublicacao' => $last ? date('c', $last) : null, 'rascunhosNaFila' => count($cx['drafts'] ?? []) + count($st['content']['drafts'] ?? []),
          'redacaoHoje' => autoToday($AU, 'rd'), 'brasiliaHoje' => autoToday($AU, 'bm'), 'drPauloHoje' => prToday(prdep()), 'sertanejoHoje' => sjToday(sjdep()), 'dm2Hoje' => dm2Today(dm2dep()), 'saudeBemEstarHoje' => sbToday(sbdep()), 'famososTvHoje' => fmToday(fmdep()), 'agendaSertaneja' => count(sjAgenda()),
          'audiencia' => ['hoje' => ['visitas' => (int)($d0['pv'] ?? 0), 'visitantes' => (int)($d0['uv'] ?? 0)], 'ontem' => ['visitas' => (int)($d1['pv'] ?? 0), 'visitantes' => (int)($d1['uv'] ?? 0)], 'agora' => stLive()]],
        'servidor' => ['indexGravavel' => is_writable(__DIR__ . '/index.html'), 'pastaGravavel' => is_writable(__DIR__), 'sapi' => PHP_SAPI],'relatorioDeHojeFeito' => $relHoje, 'alertasAbertos' => count(array_filter($A['alertas'], fn($x) => empty($x['visto']))), 'log' => array_slice($A['log'], 0, 12)]);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $ag = max(0, min(14, (int)($in['ag'] ?? 0))); $nota = mb_substr(trim(strip_tags((string)($in['nota'] ?? $in['msg'] ?? ''))), 0, 400);
    if ($a === 'adm_note') { if ($nota === '') fail('Mensagem vazia.'); locked(function () use ($ag, $nota) { $A = admdep(); admLog($A, $ag, $nota); wr('admdep', $A); }); out(['ok' => true]); }
    if ($a === 'adm_alert') { if ($nota === '') fail('Alerta vazio.'); locked(function () use ($ag, $nota, $in) { $A = admdep(); admAlert($A, (string)($in['nivel'] ?? 'medio'), $nota, $ag, preg_replace('/[^a-z0-9]/', '', (string)($in['id'] ?? ''))); wr('admdep', $A); }); out(['ok' => true]); }
    if ($a === 'adm_report') {
      $tx = mb_substr(trim(strip_tags((string)($in['texto'] ?? ''))), 0, 12000); if ($tx === '') fail('Relatório vazio.');
      $r = ['data' => (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'), 't' => time(), 'resumo' => mb_substr(trim(strip_tags((string)($in['resumo'] ?? ''))), 0, 400), 'texto' => $tx];
      locked(function () use ($r) { $A = admdep(); $A['rel'] = array_values(array_filter($A['rel'], fn($x) => ($x['data'] ?? '') !== $r['data'])); array_unshift($A['rel'], $r); $A['rel'] = array_slice($A['rel'], 0, 40); admLog($A, 14, 'Entregou o relatório do dia ' . date('d/m', $r['t'])); wr('admdep', $A); });
      out(['ok' => true]);
    }
    $id = preg_replace('/[^a-z0-9]/', '', (string)($in['id'] ?? '')); if ($id === '') fail('Informe o id.');
    $fix = is_array($in['fix'] ?? null) ? $in['fix'] : [];
    if ($a === 'adm_review') {
      $sts = in_array($in['status'] ?? '', ['ok', 'corrigida', 'retirada'], true) ? $in['status'] : 'ok';
      $res = locked(function () use ($id, $sts, $fix, $nota, $ag) {
        $A = admdep();
        if ($sts === 'retirada') {
          $got = admNewsEdit($id, fn($n) => false); if (!$got) return ['err' => 'Notícia não encontrada.'];
          array_unshift($A['retiradas'], ['t' => time(), 'nota' => $nota, 'ag' => $ag, 'n' => $got]); $A['retiradas'] = array_slice($A['retiradas'], 0, 60);
          admAlert($A, 'alto', 'Matéria tirada do ar: “' . mb_substr((string)$got['title'], 0, 100) . '”. Motivo: ' . $nota, $ag, $id);
          admLog($A, $ag, 'Tirou do ar por risco: “' . mb_substr((string)$got['title'], 0, 90) . '”');
        } elseif ($sts === 'corrigida') {
          $got = admNewsEdit($id, fn($n) => admFix($n, $fix)); if (!$got) return ['err' => 'Notícia não encontrada.'];
          admLog($A, $ag, 'Corrigiu: “' . mb_substr((string)($fix['title'] ?? $got['title']), 0, 90) . '”' . ($nota !== '' ? ' · ' . $nota : ''));
        } else admLog($A, $ag, 'Revisou e aprovou: ' . ($nota !== '' ? $nota : 'matéria ' . $id));
        $A['rev'][$id] = ['st' => $sts, 'nota' => $nota, 'at' => time(), 'ag' => $ag];
        if (count($A['rev']) > 900) { uasort($A['rev'], fn($x, $y) => $y['at'] <=> $x['at']); $A['rev'] = array_slice($A['rev'], 0, 700, true); }
        wr('admdep', $A); return ['ok' => true];
      });
      if (!empty($res['err'])) fail($res['err'], 404);
      out(['ok' => true]);
    }
    // adm_approve: decide sobre o que espera revisão antes de publicar
    $okv = !empty($in['ok']); $tipo = ($in['tipo'] ?? '') === 'pr' ? 'pr' : 'rascunho';
    $res = locked(function () use ($id, $okv, $tipo, $fix, $nota, $ag, $in) {
      $A = admdep();
      if ($tipo === 'pr') {
        $i = null; foreach ($A['fila'] as $k => $f) if ($f['id'] === $id) $i = $k; if ($i === null) return ['err' => 'Não está na fila.'];
        $f = $A['fila'][$i]; array_splice($A['fila'], $i, 1); $n = admFix($f['n'], $fix);
        $P = prdep();
        if ($okv && (($f['risco'] ?? '') === 'alto' || prAutoHoje($P) >= 1)) { // a matéria manual do dia: espera o dono (publica sozinha às 20h)
          $mot = ($f['risco'] ?? '') === 'alto' ? 'Matéria de maior risco (estudo, números ou imprensa): precisa da sua aprovação.' : 'A matéria automática de hoje já saiu: esta é a manual do dia.';
          prParaEspera($P, $n, $id, 'Aprovada pela Administração. ' . $mot . ' Se não for aprovada até as 20h, é publicada sozinha.');
          array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Aguardando a aprovação do dono (publica sozinha às 20h): “' . mb_substr($n['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P);
          $A['rev'][$id] = ['st' => 'ok', 'nota' => $nota, 'at' => time(), 'ag' => $ag]; admLog($A, $ag, 'Aprovou e mandou para a decisão do dono (Dr. Paulo Reis): “' . mb_substr($n['title'], 0, 90) . '”');
          admAlert($A, 'baixo', 'Matéria do Dr. Paulo Reis esperando a sua aprovação na aba Dr. Paulo Reis: “' . mb_substr($n['title'], 0, 100) . '”. Se não for aprovada até as 20h, é publicada sozinha.', $ag);
          wr('admdep', $A); return ['ok' => true, 'espera' => true];
        }
        if ($okv) {
          $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: []; if (!is_array($st) || !isset($st['content'])) return ['err' => 'Estado do portal indisponível.'];
          if (empty($n['file'])) { $n['file'] = autoArte((string)$n['title'], 'Saúde'); $n['fileKind'] = 'image'; }
          $n['created'] = time(); $slotA = 0; foreach ($P['pub'] as $x) if (($x['adm'] ?? '') === $id) $slotA = (int)($x['slot'] ?? 0);
          if ($slotA > time() && empty($in['agora'])) { // aprovada antes do horário: entra no ar sozinha no horário da grade
            gradeAgendar('pr', $n, $slotA);
            foreach ($P['pub'] as &$x) if (($x['adm'] ?? '') === $id) { $x['id'] = $id; $x['auto'] = true; $x['agendada'] = $slotA; unset($x['adm']); } unset($x);
            if (!empty($f['pauta'])) foreach ($P['pautas'] as &$x) if ($x['id'] === $f['pauta']) { $x['st'] = 'agendada'; $x['news'] = $id; } unset($x);
            array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Administração aprovou; entra no ar às ' . gradeHHMM($slotA) . ': “' . mb_substr($n['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P);
            $A['rev'][$id] = ['st' => 'ok', 'nota' => $nota, 'at' => time(), 'ag' => $ag]; admLog($A, $ag, 'Aprovou (Dr. Paulo Reis); entra no ar às ' . gradeHHMM($slotA) . ': “' . mb_substr($n['title'], 0, 90) . '”');
            wr('admdep', $A); return ['url' => admUrl($id, $n['title']), 'agendada' => gradeHHMM($slotA)];
          }
          $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []); wr('estado', $st); wr('publico', $pb); bump();
          foreach ($P['pub'] as &$x) if (($x['adm'] ?? '') === $id) { $x['id'] = $id; $x['auto'] = true; unset($x['adm']); } unset($x);
          if (!empty($f['pauta'])) foreach ($P['pautas'] as &$x) if ($x['id'] === $f['pauta']) { $x['st'] = 'publicada'; $x['news'] = $id; $x['at'] = time(); } unset($x);
          array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Administração aprovou e publicou: “' . mb_substr($n['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P);
          $A['rev'][$id] = ['st' => 'ok', 'nota' => $nota, 'at' => time(), 'ag' => $ag]; admLog($A, $ag, 'Aprovou e publicou (Dr. Paulo Reis): “' . mb_substr($n['title'], 0, 90) . '”');
          wr('admdep', $A); return ['url' => admUrl($id, $n['title'])];
        }
        // reprovada: vai para a aprovação do dono na Redação
        $cx = rd('caixa') ?: ['msgs' => [], 'comments' => [], 'drafts' => []];
        $didR = bin2hex(random_bytes(6));
        $cx['drafts'][] = ['id' => $didR, 'ext' => 'pr-' . ($n['ext'] ?? $id), 'created' => time(), 'title' => $n['title'], 'description' => $n['description'], 'body' => $n['body'], 'ed' => 'saude', 'dep' => 'pr', 'org' => '', 'plantao' => false, 'head' => false, 'sugHead' => false,
          'sources' => [], 'video' => $n['video'] ?? '', 'ia' => 'reprovado', 'iaNote' => 'Administração: ' . $nota, 'textoOk' => false, 'img' => ['stock' => 'indisponivel'], 'imgChoice' => '', 'arte' => ['v' => 0, 'st' => 'aprovada', 'note' => 'Arte gerada pelo painel a partir do título.'], 'arteOk' => false];
        $cx['drafts'] = array_slice($cx['drafts'], -80); wr('caixa', $cx);
        $P['pub'] = array_values(array_filter($P['pub'], fn($x) => ($x['adm'] ?? '') !== $id)); wr('prdep', $P); // não conta no limite do dia
        admAlert($A, 'medio', 'Matéria do Dr. Paulo Reis segurada para a sua decisão: “' . mb_substr($n['title'], 0, 100) . '”. Motivo: ' . $nota, $ag); $A['alertas'][0]['did'] = $didR; $A['alertas'][0]['dep'] = 'pr';
        admLog($A, $ag, 'Segurou para o dono decidir (Dr. Paulo Reis): “' . mb_substr($n['title'], 0, 90) . '”'); wr('admdep', $A); return ['ok' => true];
      }
      // rascunho de plantão ou Saúde (Redação / Brasília e Mundo)
      $hit = false; $tt = ''; $depR = '';
      $cx = rd('caixa') ?: []; $cx['drafts'] = $cx['drafts'] ?? []; foreach ($cx['drafts'] as &$d) if ((string)($d['id'] ?? '') === $id) { $d = admFix($d, $fix); if ($okv) $d['admOk'] = true; else $d['admNo'] = $nota ?: 'Reprovada pela Administração'; $hit = true; $tt = (string)$d['title']; $depR = (string)($d['dep'] ?? ''); } unset($d);
      if ($hit) wr('caixa', $cx);
      else { $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); if (!is_array($st)) $st = ['content' => []]; $st['content']['drafts'] = $st['content']['drafts'] ?? []; foreach ($st['content']['drafts'] as &$d) if ((string)($d['id'] ?? '') === $id) { $d = admFix($d, $fix); if ($okv) $d['admOk'] = true; else $d['admNo'] = $nota ?: 'Reprovada pela Administração'; $hit = true; $tt = (string)$d['title']; } unset($d); if ($hit) { wr('estado', $st); bump(); } }
      if (!$hit) return ['err' => 'Rascunho não encontrado.'];
      if ($okv) admLog($A, $ag, 'Liberou para publicar: “' . mb_substr($tt, 0, 90) . '”');
      else { admAlert($A, 'medio', 'Rascunho segurado para a sua decisão na Redação: “' . mb_substr($tt, 0, 100) . '”. Motivo: ' . $nota, $ag); $A['alertas'][0]['did'] = $id; $A['alertas'][0]['dep'] = $depR; admLog($A, $ag, 'Segurou para o dono decidir: “' . mb_substr($tt, 0, 90) . '”'); }
      wr('admdep', $A); return ['ok' => true];
    });
    if (!empty($res['err'])) fail($res['err'], 404);
    out(['ok' => true] + (isset($res['url']) ? ['url' => $res['url']] : []) + (isset($res['agendada']) ? ['agendada' => $res['agendada'], 'msg' => 'Aprovada. Entra no ar sozinha às ' . $res['agendada'] . ' (horário da grade).'] : []));

  /* ---------- Administração: painel ---------- */
  case 'adm_get':
    owner(); $A = admdep(); $tz = new DateTimeZone('America/Sao_Paulo'); $hoje = (new DateTime('now', $tz))->format('Y-m-d'); $c = ['ok' => 0, 'corrigida' => 0, 'retirada' => 0];
    foreach ($A['rev'] as $r) if ((new DateTime('@' . (int)$r['at']))->setTimezone($tz)->format('Y-m-d') === $hoje) $c[$r['st']] = ($c[$r['st']] ?? 0) + 1;
    out(['ok' => true, 'cfg' => $A['cfg'], 'hoje' => $c, 'fila' => array_map(fn($f) => ['id' => $f['id'], 'title' => $f['n']['title'], 'at' => $f['at']], $A['fila']), 'log' => $A['log'], 'alertas' => $A['alertas'], 'rel' => array_slice($A['rel'], 0, 15),
      'retiradas' => array_map(fn($r) => ['id' => $r['n']['id'], 'title' => $r['n']['title'], 't' => $r['t'], 'nota' => $r['nota']], array_slice($A['retiradas'], 0, 20))]);
  case 'adm_cfg':
    owner(); $g = p('gate', 2) === '1';
    locked(function () use ($g) { $A = admdep(); $A['cfg']['gate'] = $g; admLog($A, 10, $g ? 'O dono ligou a revisão antes de publicar.' : 'O dono desligou a revisão antes de publicar.'); wr('admdep', $A); });
    out(['ok' => true, 'msg' => $g ? 'Revisão antes de publicar ligada.' : 'Revisão antes de publicar desligada: as matérias voltam a sair direto.']);
  case 'adm_visto':
    owner(); locked(function () { $A = admdep(); foreach ($A['alertas'] as &$x) $x['visto'] = true; unset($x); wr('admdep', $A); }); out(['ok' => true]);
  case 'adm_restore':
    owner(); $id = preg_replace('/[^a-z0-9]/', '', p('id', 20));
    $ok = locked(function () use ($id) {
      $A = admdep(); foreach ($A['retiradas'] as $i => $r) if (($r['n']['id'] ?? '') === $id) {
        $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: []; if (!is_array($st) || !isset($st['content'])) return false;
        $st['content']['news'] = array_merge([$r['n']], $st['content']['news'] ?? []); $pb['news'] = array_merge([$r['n']], $pb['news'] ?? []); wr('estado', $st); wr('publico', $pb); bump();
        array_splice($A['retiradas'], $i, 1); $A['rev'][$id] = ['st' => 'ok', 'nota' => 'Recolocada no ar pelo dono', 'at' => time(), 'ag' => 0]; admLog($A, 10, 'O dono recolocou no ar: “' . mb_substr((string)$r['n']['title'], 0, 90) . '”'); wr('admdep', $A); return true;
      }
      return false;
    });
    if (!$ok) fail('Matéria não encontrada entre as retiradas.', 404);
    out(['ok' => true, 'msg' => 'Matéria de volta ao ar.']);

  case 'studio_pub': // dados públicos da landing page do Studio (editados na aba Pacotes do painel)
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $c = is_array($st) ? ($st['content'] ?? []) : [];
    $pp = is_array($c['propPacotes'] ?? null) ? $c['propPacotes'] : null;
    header('Cache-Control: public, max-age=60');
    $pc = is_array($c['propPodcast'] ?? null) ? $c['propPodcast'] : null; $cr = null;
    if ($pc) {
      $cr = ['cut' => $pc['cut'] ?? null, 'p1' => $pc['p1'] ?? null, 'p2' => $pc['p2'] ?? null, 'p4' => $pc['p4'] ?? null, 'incl' => (string)($pc['incl'] ?? ''), 'prods' => null];
      $cr['planos'] = array_values(array_map(fn($x) => ['name' => (string)($x['name'] ?? ''), 'svc' => (string)($x['svc'] ?? 'podcast'), 'eps' => (int)($x['eps'] ?? 1), 'h' => (int)($x['h'] ?? 2), 'cuts' => (int)($x['cuts'] ?? 0), 'desc' => (float)($x['desc'] ?? 0), 'fixo' => (float)($x['fixo'] ?? 0), 'items' => (string)($x['items'] ?? '')], array_filter((array)($pc['planos'] ?? []), fn($x) => is_array($x) && !empty($x['lp']))));
      if (is_array($pc['prods'] ?? null)) $cr['prods'] = array_values(array_map(fn($x) => ['id' => (string)($x['id'] ?? ''), 'name' => (string)($x['name'] ?? ''), 'sub' => (string)($x['sub'] ?? ''), 'incl' => (string)($x['incl'] ?? ''), 'p1' => $x['p1'] ?? 0, 'p2' => $x['p2'] ?? 0, 'p4' => $x['p4'] ?? 0], array_filter((array)$pc['prods'], fn($x) => is_array($x) && (($x['id'] ?? '') !== 'videoaulas' || !empty($x['on'])))));
      $vaOn = false; foreach ((array)($pc['prods'] ?? []) as $x) if (is_array($x) && ($x['id'] ?? '') === 'videoaulas' && !empty($x['on'])) $vaOn = true;
      if (!$vaOn) $cr['planos'] = array_values(array_filter($cr['planos'], fn($x) => $x['svc'] !== 'videoaulas')); // Videoaulas desativado: produto e plano saem da landing page
    }
    out(['ok' => true, 'lp' => is_array($c['studioLp'] ?? null) ? $c['studioLp'] : null, 'criativo' => $cr]);

  case 'sj_state':
  case 'sj_publish':
  case 'sj_agenda_upsert':
  case 'sj_note':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'sj_state') {
      if (rd('sjdep') === null) locked(function () { if (rd('sjdep') !== null) return; wr('sjdep', sjdep()); });
      $P = sjdep(); $tz = new DateTimeZone('America/Sao_Paulo'); $now = new DateTime('now', $tz); $sem = 'agenda:' . $now->format('o-\WW');
      out(['ok' => true, 'cfg' => $P['cfg'], 'podePublicar' => sjCan($P), 'motivo' => sjCan($P, true), 'hoje' => sjToday($P), 'agora' => $now->format('Y-m-d H:i'), 'diaSemana' => (int)$now->format('N'),
        'agendaSemanal' => ['id' => $sem, 'feita' => in_array($sem, $P['done'], true)], 'feitos' => array_slice($P['done'], -600), 'recentes' => array_slice($P['pub'], 0, 40), 'agenda' => sjAgenda()]);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    $url = fn($v) => preg_match('~^https://[^\s"<>]{4,400}$~', (string)$v) ? (string)$v : '';
    if ($a === 'sj_note') { $m = $tx($in['msg'] ?? '', 200); if ($m === '') fail('Mensagem vazia.'); locked(function () use ($m, $in) { $P = sjdep(); array_unshift($P['log'], ['t' => time(), 'ag' => max(0, min(7, (int)($in['ag'] ?? 0))), 'm' => $m]); $P['log'] = array_slice($P['log'], 0, 80); wr('sjdep', $P); }); out(['ok' => true]); }
    if ($a === 'sj_agenda_upsert') {
      $evs = isset($in['eventos']) && is_array($in['eventos']) ? array_slice($in['eventos'], 0, 40) : [];
      $ok = 0; $err = [];
      $res = locked(function () use ($evs, $tx, $url, &$ok, &$err) {
        $A = rd('sjagenda') ?: []; $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        foreach ($evs as $i => $e) {
          if (!is_array($e)) continue;
          $d = (string)($e['data'] ?? ''); $f = (string)($e['fim'] ?? ''); $uf = strtoupper($tx($e['uf'] ?? '', 2)); $fonte = $url($e['fonte'] ?? '');
          $x = ['titulo' => $tx($e['titulo'] ?? '', 140), 'artista' => $tx($e['artista'] ?? '', 140), 'tipo' => in_array($e['tipo'] ?? '', ['show', 'rodeio', 'festa', 'festival'], true) ? $e['tipo'] : 'show',
            'cidade' => $tx($e['cidade'] ?? '', 80), 'uf' => $uf, 'local' => $tx($e['local'] ?? '', 140), 'data' => $d, 'fim' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $f) ? $f : '', 'hora' => preg_match('/^\d{2}:\d{2}$/', (string)($e['hora'] ?? '')) ? $e['hora'] : '',
            'ingressos' => $url($e['ingressos'] ?? ''), 'fonte' => $fonte, 'status' => in_array($e['status'] ?? '', ['confirmado', 'adiado', 'cancelado', 'esgotado'], true) ? $e['status'] : 'confirmado', 'obs' => $tx($e['obs'] ?? '', 200), 'at' => time()];
          if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) || $x['cidade'] === '' || !preg_match('/^[A-Z]{2}$/', $uf) || $fonte === '' || ($x['titulo'] === '' && $x['artista'] === '')) { $err[] = $i; continue; }
          if ($x['titulo'] === '') $x['titulo'] = $x['artista'];
          $key = mb_strtolower($x['artista'] . '|' . $x['cidade'] . '|' . $d);
          $id = preg_replace('/[^a-z0-9]/', '', (string)($e['id'] ?? '')); $pos = -1;
          foreach ($A as $j => $o) if (($id !== '' && ($o['id'] ?? '') === $id) || mb_strtolower(($o['artista'] ?? '') . '|' . ($o['cidade'] ?? '') . '|' . ($o['data'] ?? '')) === $key) { $pos = $j; break; }
          if ($pos >= 0) { $x['id'] = $A[$pos]['id']; $x['criado'] = $A[$pos]['criado'] ?? time(); if (!empty($A[$pos]['news'])) $x['news'] = $A[$pos]['news']; $A[$pos] = $x; }
          else { $x['id'] = bin2hex(random_bytes(5)); $x['criado'] = time(); $A[] = $x; }
          $ok++;
        }
        $lim = (new DateTime('-3 days', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        $A = array_values(array_filter($A, fn($o) => max($o['data'] ?? '', $o['fim'] ?? '') >= $lim)); $A = array_slice($A, -800);
        wr('sjagenda', $A);
        if ($ok) { $P = sjdep(); array_unshift($P['log'], ['t' => time(), 'ag' => 3, 'm' => 'Atualizou a Agenda Sertaneja: ' . $ok . ' evento(s)']); $P['log'] = array_slice($P['log'], 0, 80); wr('sjdep', $P); }
        return true;
      });
      out(['ok' => true, 'gravados' => $ok, 'recusados' => $err, 'regra' => 'Cada evento precisa de data (AAAA-MM-DD), cidade, uf, título ou artista e fonte oficial (https).']);
    }
    // sj_publish
    $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $title = $tx($in['title'] ?? '', 140); $desc = $tx($in['description'] ?? '', 300);
    $body = mb_substr(trim(strip_tags(str_replace("\r", '', (string)($in['body'] ?? '')))), 0, 15000);
    $fonte = $url($in['fonte'] ?? ''); $fonteT = $tx($in['fonteTitulo'] ?? '', 160); $linha = $tx($in['linhaArte'] ?? '', 60);
    if ($ext === '' || $title === '' || $body === '' || $desc === '' || $fonte === '') fail('Faltam ext, title, description, body ou fonte.');
    $video = (string)($in['video'] ?? ''); if ($video !== '' && !preg_match('~^https://(www\.)?(youtube\.com/(watch\?v=|shorts/)|youtu\.be/)[A-Za-z0-9_-]{11}~', $video)) $video = '';
    $evs = array_values(array_filter(array_map(fn($x) => preg_replace('/[^a-z0-9]/', '', (string)$x), (array)($in['eventos'] ?? []))));
    $P0 = sjdep(); if (in_array($ext, $P0['done'], true)) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    $why = sjCan($P0, true); if ($why !== true) out(['ok' => false, 'limite' => true, 'error' => $why], 429);
    $file = sjArte($title, $linha);
    $res = locked(function () use ($ext, $title, $desc, $body, $fonte, $fonteT, $video, $file, $evs) {
      $P = sjdep(); if (in_array($ext, $P['done'], true)) return ['dup' => true];
      $why = sjCan($P, true); if ($why !== true) return ['lim' => $why];
      if (empty($P['cfg']['on'])) { // publicação automática desligada: vai para a fila de aprovação da Redação
        $cx = rd('caixa') ?: ['msgs' => [], 'comments' => [], 'drafts' => []];
        $cx['drafts'][] = ['id' => bin2hex(random_bytes(6)), 'ext' => 'sj-' . $ext, 'created' => time(), 'title' => $title, 'description' => $desc, 'body' => $body . "\n" . SJ_AVISO, 'ed' => 'sertanejo', 'dep' => 'sj', 'org' => '', 'plantao' => false, 'head' => false, 'sugHead' => false,
          'sources' => ['Canal oficial do evento — ' . ($fonteT !== '' ? $fonteT . ' — ' : '') . $fonte], 'video' => $video, 'ia' => 'aprovado', 'iaNote' => 'Departamento Sertanejo & Rodeio (publicação automática desligada)', 'textoOk' => false,
          'img' => ['stock' => 'indisponivel'], 'imgChoice' => '', 'arte' => ['v' => 0, 'st' => 'aprovada', 'note' => 'Arte gerada pelo painel a partir do título.'], 'arteOk' => false];
        $cx['drafts'] = array_slice($cx['drafts'], -80); wr('caixa', $cx);
        $P['done'][] = $ext; array_unshift($P['pub'], ['id' => '', 'title' => $title, 'ext' => $ext, 'at' => time(), 'fonte' => $fonte, 'fila' => true]); $P['pub'] = array_slice($P['pub'], 0, 300);
        array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Enviou para aprovação na Redação: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
        wr('sjdep', $P); return ['fila' => true];
      }
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
      if (!is_array($st) || !isset($st['content'])) return ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
      $nid = bin2hex(random_bytes(6));
      $full = semAvisoIA($body) . "\nFonte: canal oficial do evento — " . ($fonteT !== '' ? $fonteT : 'página oficial') . ' — ' . $fonte . "\nTexto produzido com apoio de inteligência artificial e revisado pela redação da Televisão Studio.\n" . SJ_AVISO;
      $n = ['id' => $nid, 'created' => time(), 'ed' => 'sertanejo', 'title' => $title, 'description' => $desc, 'body' => $full, 'plantao' => false, 'head' => false, 'author' => SJ_SIGN, 'editor' => '', 'sponsored' => false,
        'video' => $video, 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'sj', 'ext' => $ext] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
      $slot = gradeJanela('sj', sjToday($P));
      if ($slot !== null && $slot > time()) { // pronta antes do horário: entra no ar sozinha no horário da grade
        gradeAgendar('sj', $n, $slot, ['evs' => $evs]);
        $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
        array_unshift($P['pub'], ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'fonte' => $fonte, 'agendada' => $slot]); $P['pub'] = array_slice($P['pub'], 0, 300);
        array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Matéria pronta; entra no ar às ' . gradeHHMM($slot) . ': “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
        wr('sjdep', $P); return ['id' => $nid, 'agendada' => $slot];
      }
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      wr('estado', $st); wr('publico', $pb); $rv = bump();
      if ($evs) { $A = rd('sjagenda') ?: []; foreach ($A as &$o) if (in_array($o['id'] ?? '', $evs, true)) $o['news'] = $nid; unset($o); wr('sjagenda', $A); }
      $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
      array_unshift($P['pub'], ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'fonte' => $fonte]); $P['pub'] = array_slice($P['pub'], 0, 300);
      array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Publicou no portal: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
      wr('sjdep', $P); return ['id' => $nid, 'rev' => $rv];
    });
    if (!empty($res['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    if (!empty($res['lim'])) out(['ok' => false, 'limite' => true, 'error' => $res['lim']], 429);
    if (!empty($res['err'])) fail($res['err'], 409);
    if (!empty($res['fila'])) { if ($file) @unlink(__DIR__ . '/' . $file); out(['ok' => true, 'fila' => true, 'msg' => 'Publicação automática desligada: a matéria foi para a fila de aprovação da Redação.']); }
    $sl = strtr(mb_strtolower($title, 'UTF-8'), ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n']);
    $sl = trim((string)preg_replace('/[^a-z0-9]+/', '-', $sl), '-'); if (strlen($sl) > 70) $sl = rtrim(substr($sl, 0, 70), '-');
    out(['ok' => true, 'id' => $res['id'], 'agendada' => !empty($res['agendada']) ? gradeHHMM((int)$res['agendada']) : null, 'url' => 'https://portaltelevisaostudio.com.br/noticia.php?n=' . ($sl ?: 'noticia') . '-' . $res['id']]);

  case 'sm_state': // STUDIO NA MÍDIA: banco de material e conteúdos (dono e equipe logada)
    me(); $S = smdep();
    out(['ok' => true, 'fotos' => $S['fotos'], 'videos' => $S['videos'], 'conteudos' => array_slice($S['conteudos'], 0, 40), 'cfg' => $S['cfg'], 'log' => array_slice($S['log'], 0, 40), 'hoje' => smHoje()]);
  case 'sm_add':
    if (!smPode(me())) fail('Você não tem acesso ao STUDIO NA MÍDIA. Peça ao dono do portal.', 403); $tipo = p('tipo', 10) === 'video' ? 'video' : 'foto'; $f = (string)($_POST['path'] ?? '');
    $rx = $tipo === 'video' ? '~^uploads/\d{4}-\d{2}/[a-f0-9]{16,40}(-w)?\.(mp4|mov|m4v|webm)$~i' : '~^uploads/\d{4}-\d{2}/[a-f0-9]{16,40}\.(jpe?g|png|webp|gif)$~i';
    if (!preg_match($rx, $f) || !is_file(__DIR__ . '/' . $f)) fail('Arquivo não encontrado. Envie de novo.');
    $r = locked(function () use ($tipo, $f) {
      $S = smdep(); $k = $tipo === 'video' ? 'videos' : 'fotos';
      foreach ($S[$k] as $x) if ($x['file'] === $f) return ['dup' => true];
      $it = ['id' => bin2hex(random_bytes(6)), 'file' => $f, 'at' => time(), 'usos' => 0, 'ultimo' => 0];
      if ($tipo === 'foto') { $sz = @getimagesize(__DIR__ . '/' . $f); if ($sz) { $it['w'] = $sz[0]; $it['h'] = $sz[1]; } }
      array_unshift($S[$k], $it); $S[$k] = array_slice($S[$k], 0, $tipo === 'video' ? 150 : 400);
      wr('smidia', $S); return ['id' => $it['id']];
    });
    out(['ok' => true] + $r);
  case 'sm_del':
    if (!smPode(me())) fail('Você não tem acesso ao STUDIO NA MÍDIA. Peça ao dono do portal.', 403); $id = preg_replace('/[^a-f0-9]/', '', p('id', 20));
    locked(function () use ($id) { $S = smdep(); foreach (['fotos', 'videos'] as $k) $S[$k] = array_values(array_filter($S[$k], fn($x) => $x['id'] !== $id)); wr('smidia', $S); });
    out(['ok' => true]);
  case 'sm_cfg':
    owner(); $l = p('link', 10);
    locked(function () use ($l) { $S = smdep(); if (in_array($l, ['wa', 'lp', 'alterna'], true)) $S['cfg']['link'] = $l; if (isset($_POST['on'])) $S['cfg']['on'] = p('on', 1) === '1'; wr('smidia', $S); });
    out(['ok' => true]);

  case 'sm_agent_state':
  case 'sm_agent_save':
  case 'sm_note':
  case 'sm_reels_chunk':
  case 'sm_reels_done':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $U = 'https://portaltelevisaostudio.com.br/';
    if ($a === 'sm_agent_state') {
      $S = smdep(); $hoje = smHoje(); $feito = false; foreach ($S['conteudos'] as $c) if (($c['dia'] ?? '') === $hoje) $feito = true;
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pc = is_array($st) ? ($st['content']['propPodcast'] ?? []) : []; $prods = [];
      foreach ((array)($pc['prods'] ?? []) as $x) { if (!is_array($x)) continue; if (($x['id'] ?? '') === 'videoaulas' && empty($x['on'])) continue; $prods[] = ['id' => (string)($x['id'] ?? ''), 'nome' => (string)($x['name'] ?? ''), 'resumo' => (string)($x['sub'] ?? ''), 'inclui' => trim((string)($x['incl'] ?? '')) !== '' ? (string)$x['incl'] : (SM_INCL[(string)($x['id'] ?? '')] ?? '')]; }
      $mp = fn($x) => ['id' => $x['id'], 'url' => $U . $x['file'], 'usos' => (int)($x['usos'] ?? 0), 'ultimoUso' => !empty($x['ultimo']) ? date('Y-m-d', (int)$x['ultimo']) : '', 'enviado' => date('Y-m-d', (int)$x['at'])];
      $pend = array_values(array_filter($S['conteudos'], fn($c) => ($c['reelsSt'] ?? '') === 'pendente'));
      $vById = []; foreach ($S['videos'] as $v) $vById[$v['id']] = $U . $v['file'];
      out(['ok' => true, 'hoje' => $hoje, 'feitoHoje' => $feito, 'ligado' => !empty($S['cfg']['on']), 'linkPreferido' => $S['cfg']['link'] ?? 'alterna',
        'fotos' => array_map($mp, $S['fotos']), 'videos' => array_map($mp, $S['videos']), 'produtos' => $prods,
        'recentes' => array_map(fn($c) => ['dia' => $c['dia'], 'produto' => $c['produto'], 'link' => $c['link'], 'reels' => $c['reels'], 'post' => $c['post'], 'stories' => $c['stories']], array_slice($S['conteudos'], 0, 40)),
        'reelsPendentes' => array_map(fn($c) => ['id' => $c['id'], 'video' => $vById[$c['video']] ?? '', 'gancho' => $c['reels']['gancho'], 'sub' => $c['reels']['sub'], 'produto' => $c['produto']], $pend),
        'whatsapp' => 'https://wa.me/5562994678645', 'landing' => $U . 'studio/']);
    }
    if ($a === 'sm_note') { $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true) ?: $_POST; $m = smTxt($in['msg'] ?? '', 200); if ($m === '') fail('Mensagem vazia.'); locked(function () use ($m, $in) { $S = smdep(); smLog($S, max(0, min(8, (int)($in['ag'] ?? 0))), $m); wr('smidia', $S); }); out(['ok' => true]); }
    if ($a === 'sm_agent_save') {
      $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
      $R = (array)($in['reels'] ?? []); $P = (array)($in['post'] ?? []); $T = (array)($in['stories'] ?? []);
      $telas = []; foreach (array_slice((array)($T['telas'] ?? []), 0, 4) as $x) { if (!is_array($x)) continue; $a1 = smTxt($x['titulo'] ?? '', 60); $b1 = smTxt($x['texto'] ?? '', 180); if ($a1 !== '' || $b1 !== '') $telas[] = ['titulo' => $a1, 'texto' => $b1, 'foto' => preg_replace('/[^a-f0-9]/', '', (string)($x['foto'] ?? ''))]; }
      $c = ['id' => bin2hex(random_bytes(6)), 'dia' => smHoje(), 'at' => time(), 'produto' => smTxt($in['produto'] ?? '', 60), 'link' => ($in['link'] ?? '') === 'lp' ? 'lp' : 'wa',
        'fotos' => array_values(array_filter(array_map(fn($v) => preg_replace('/[^a-f0-9]/', '', (string)$v), array_slice((array)($in['fotos'] ?? []), 0, 6)))),
        'video' => preg_replace('/[^a-f0-9]/', '', (string)($in['video'] ?? '')),
        'reels' => ['gancho' => smTxt($R['gancho'] ?? '', 70), 'sub' => smTxt($R['sub'] ?? '', 100), 'legenda' => mb_substr(trim(strip_tags((string)($R['legenda'] ?? ''))), 0, 900), 'hashtags' => smTags($R['hashtags'] ?? '') ?: smTagsProduto((string)($in['produto'] ?? ''))],
        'post' => ['titulo' => smTxt($P['titulo'] ?? '', 80), 'texto' => smTxt($P['texto'] ?? '', 180), 'legenda' => mb_substr(trim(strip_tags((string)($P['legenda'] ?? ''))), 0, 900), 'hashtags' => smTags($P['hashtags'] ?? '') ?: smTagsProduto((string)($in['produto'] ?? '')), 'foto' => preg_replace('/[^a-f0-9]/', '', (string)($P['foto'] ?? ''))],
        'stories' => ['gancho' => smTxt($T['gancho'] ?? '', 80), 'telas' => $telas, 'cta' => smTxt($T['cta'] ?? '', 60) ?: 'Venha gravar na Televisão Studio!'],
        'revisao' => smTxt($in['revisao'] ?? '', 300)];
      if ($c['produto'] === '' || $c['reels']['gancho'] === '' || $c['post']['titulo'] === '' || $c['stories']['gancho'] === '' || count($telas) < 2 || !$c['fotos']) fail('Faltam produto, fotos, gancho do Reels, título do Post, gancho dos Stories ou pelo menos 2 telas.');
      if (preg_match('/R\$\s?\d|\d+\s?reais|\bpre[cç]o|\bdesconto|\bpromo[cç][aã]o/ui', json_encode([$c['reels'], $c['post'], $c['stories']], JSON_UNESCAPED_UNICODE))) fail('Recusado: o conteúdo não pode ter preço, desconto ou promoção.');
      $r = locked(function () use ($c) {
        $S = smdep(); foreach ($S['conteudos'] as $x) if (($x['dia'] ?? '') === $c['dia']) return ['dup' => true];
        $fid = array_column($S['fotos'], 'id'); $vid = array_column($S['videos'], 'id');
        $c['fotos'] = array_values(array_filter($c['fotos'], fn($v) => in_array($v, $fid, true))); if (!$c['fotos']) return ['err' => 'Nenhuma das fotos existe no banco.'];
        if ($c['video'] !== '' && !in_array($c['video'], $vid, true)) $c['video'] = '';
        $c['reelsSt'] = $c['video'] !== '' ? 'pendente' : 'sem_video'; $c['reelsFile'] = '';
        foreach ($S['fotos'] as &$x) if (in_array($x['id'], $c['fotos'], true) || $x['id'] === $c['post']['foto']) { $x['usos'] = (int)($x['usos'] ?? 0) + 1; $x['ultimo'] = time(); } unset($x);
        foreach ($S['videos'] as &$x) if ($x['id'] === $c['video']) { $x['usos'] = (int)($x['usos'] ?? 0) + 1; $x['ultimo'] = time(); } unset($x);
        array_unshift($S['conteudos'], $c); $S['conteudos'] = array_slice($S['conteudos'], 0, 120);
        smLog($S, 0, 'Conteúdo do dia pronto: ' . $c['produto'] . ' — “' . mb_substr($c['reels']['gancho'], 0, 80) . '”'); wr('smidia', $S); return ['id' => $c['id'], 'reels' => $c['reelsSt']];
      });
      if (!empty($r['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'O conteúdo de hoje já foi feito.']);
      if (!empty($r['err'])) fail($r['err']);
      out(['ok' => true] + $r);
    }
    $cid = preg_replace('/[^a-f0-9]/', '', (string)($_POST['id'] ?? '')); if ($cid === '') fail('Conteúdo inválido.');
    $dir = "$D/partes/sm$cid";
    if ($a === 'sm_reels_chunk') {
      $idx = (int)($_POST['index'] ?? -1); $cnt = (int)($_POST['count'] ?? 0);
      if ($cnt < 1 || $cnt > 200 || $idx < 0 || $idx >= $cnt) fail('Envio inválido.');
      $f = $_FILES['chunk'] ?? null; if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || $f['size'] > 2 * 1048576) fail('Uma parte não chegou.');
      if (!is_dir($dir)) @mkdir($dir, 0755, true); @file_put_contents("$dir/count", (string)$cnt);
      if (!move_uploaded_file($f['tmp_name'], "$dir/$idx.part")) fail('Não foi possível salvar a parte.', 500);
      out(['ok' => true]);
    }
    // sm_reels_done
    $cnt = (int)@file_get_contents("$dir/count"); $clean = function () use ($dir) { foreach (glob("$dir/*") ?: [] as $x) @unlink($x); @rmdir($dir); };
    if ($cnt < 1) fail('Envio não encontrado.');
    for ($i = 0; $i < $cnt; $i++) if (!is_file("$dir/$i.part")) { $clean(); fail('Faltou uma parte.'); }
    $sub = 'uploads/sm'; if (!is_dir(__DIR__ . '/' . $sub)) @mkdir(__DIR__ . '/' . $sub, 0755, true);
    $novo = "$sub/$cid-reels-" . substr(bin2hex(random_bytes(3)), 0, 6) . '.mp4'; $tmp = __DIR__ . '/' . $novo . '.tmp'; $o = fopen($tmp, 'wb');
    for ($i = 0; $i < $cnt; $i++) { $in = fopen("$dir/$i.part", 'rb'); stream_copy_to_stream($in, $o); fclose($in); } fclose($o); $clean();
    if ((string)file_get_contents($tmp, false, null, 4, 4) !== 'ftyp' || filesize($tmp) < 10000) { @unlink($tmp); fail('O arquivo enviado não é um MP4 válido.'); }
    if (!@rename($tmp, __DIR__ . '/' . $novo)) { @unlink($tmp); fail('Não foi possível salvar o Reels.', 500); } @chmod(__DIR__ . '/' . $novo, 0644);
    $ok = locked(function () use ($cid, $novo) { $S = smdep(); $achou = false; foreach ($S['conteudos'] as &$c) if ($c['id'] === $cid) { $c['reelsFile'] = $novo; $c['reelsSt'] = 'pronto'; $achou = true; } unset($c); if ($achou) { smLog($S, 5, 'Reels montado e pronto para postar.'); wr('smidia', $S); } return $achou; });
    if (!$ok) fail('Conteúdo não encontrado.');
    out(['ok' => true, 'file' => $novo]);

  case 'post_get': // Cronograma de postagens: o que já foi postado nas redes (por matéria) e os posts especiais agendados
    me(); $P = rd('postagens') ?: []; out(['ok' => true, 'feitos' => $P, 'especiais' => rd('postextra') ?: []]);
  case 'post_extra_set': // post especial no cronograma (ex.: arte da grade), criado pelos agentes a pedido do dono
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $e = ['id' => preg_replace('/[^a-f0-9]/', '', (string)($in['id'] ?? '')) ?: bin2hex(random_bytes(6)), 'dia' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($in['dia'] ?? '')) ? $in['dia'] : '', 'hora' => preg_replace('/[^0-9h:]/', '', (string)($in['hora'] ?? '')),
      'quem' => in_array($in['quem'] ?? '', ['salom', 'catarina'], true) ? $in['quem'] : 'salom', 'titulo' => smTxt($in['titulo'] ?? '', 100), 'file' => preg_match('~^(midia|uploads)/[a-zA-Z0-9/_.-]{3,120}\.(png|jpe?g|webp|mp4)$~', (string)($in['file'] ?? '')) ? $in['file'] : '',
      'legenda' => mb_substr(trim(strip_tags((string)($in['legenda'] ?? ''))), 0, 1500), 'nota' => smTxt($in['nota'] ?? '', 200)];
    if ($e['dia'] === '' || $e['titulo'] === '' || $e['file'] === '' || !is_file(__DIR__ . '/' . $e['file'])) fail('Faltam dia, título ou arquivo válido.');
    locked(function () use ($e) { $L = array_values(array_filter(rd('postextra') ?: [], fn($x) => $x['id'] !== $e['id'] && ($x['dia'] ?? '') >= date('Y-m-d', time() - 20 * 86400))); $L[] = $e; wr('postextra', $L); });
    out(['ok' => true, 'id' => $e['id']]);
  case 'post_mark':
    $u = me(); $nid = preg_replace('/[^a-f0-9]/', '', p('nid', 20)); if ($nid === '') fail('Matéria inválida.');
    $on = p('on', 1) === '1';
    $P = locked(function () use ($nid, $on, $u) {
      $P = rd('postagens') ?: []; if ($on) $P[$nid] = ['by' => (string)($u['name'] ?? $u['user'] ?? ''), 'at' => time()]; else unset($P[$nid]);
      $lim = time() - 15 * 86400; $P = array_filter($P, fn($x) => ($x['at'] ?? 0) >= $lim); wr('postagens', $P); return $P;
    });
    out(['ok' => true, 'feitos' => $P]);
  case 'kit_dl': // download ou compartilhamento de kit/arte/PDF feito no painel (o registro sai no gancho da atividade)
    me(); out(['ok' => true]);

  case 'atv_get': // aba Atividade da equipe (só o dono)
    owner(); $dias = max(1, min(62, (int)($_POST['dias'] ?? 7)));
    $L = array_reverse(atvLer(time() - $dias * 86400, preg_replace('/[^a-z0-9._@-]/', '', (string)($_POST['u'] ?? ''))));
    $pess = []; foreach (users() as $k => $x) if (($x['role'] ?? '') !== 'owner') $pess[] = ['u' => $k, 'n' => $x['name'] ?: $k];
    out(['ok' => true, 'itens' => array_slice($L, 0, 1500), 'pessoas' => $pess]);

  case 'dm2_state':
  case 'dm2_publish':
  case 'dm2_note':
  case 'dm2_pauta_set':
  case 'kit_set':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'dm2_state') {
      if (rd('dm2dep') === null) locked(function () { if (rd('dm2dep') !== null) return; wr('dm2dep', dm2dep()); });
      planoAplicar(); $P = dm2dep(); $now = new DateTime('now', new DateTimeZone('America/Sao_Paulo'));
      out(['ok' => true, 'cfg' => $P['cfg'], 'podePublicar' => dm2Can($P), 'motivo' => dm2Can($P, true), 'hoje' => dm2Today($P), 'agora' => $now->format('Y-m-d H:i'), 'temas' => DM2_TEMAS,
        'feitos' => array_slice($P['done'], -600), 'recentes' => array_slice($P['pub'], 0, 60),
        'fila' => array_values(array_map(fn($x) => ['id' => $x['id'], 'dia' => $x['dia'], 'ext' => $x['ext'], 'titulo' => $x['titulo'], 'linha' => $x['linha'], 'tema' => $x['tema'], 'fontes' => $x['fontes']], array_filter(rd('dm2pautas') ?: [], fn($x) => ($x['st'] ?? '') === 'fila'))),
        'amanha' => (new DateTime('tomorrow', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'),
        'regras' => 'Foco: jornalismo de UTILIDADE PÚBLICA (quem tem direito, onde procurar, como pedir, o que levar; parágrafo final de serviço). Pelo menos 3 instituições diferentes nas fontes, com pelo menos 1 oficial pública nacional; SBD e SBEM consultadas, mas nunca as únicas fontes. Matéria: texto próprio (nada copiado), fatos checados em fonte confiável, crédito e link de cada fonte. Fontes aceitas: órgãos oficiais (Ministério da Saúde, Anvisa, SUS, INSS, Receita, Planalto/leis), sociedades médicas (SBD, SBCBM, SBEM, ADA, IDF), OMS/OPAS, estudos revisados por pares, veículos de imprensa reconhecidos e os conteúdos do Dr. Paulo Reis (drpauloreismetabolica.com.br e o canal Paulo Reis TV no YouTube). Kit de stories obrigatório.']);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    if ($a === 'dm2_note') { $m = $tx($in['msg'] ?? '', 200); if ($m === '') fail('Mensagem vazia.'); locked(function () use ($m, $in) { $P = dm2dep(); array_unshift($P['log'], ['t' => time(), 'ag' => max(0, min(8, (int)($in['ag'] ?? 0))), 'm' => $m]); $P['log'] = array_slice($P['log'], 0, 80); wr('dm2dep', $P); }); out(['ok' => true]); }
    if ($a === 'dm2_pauta_set') {
      $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $dia = (string)($in['dia'] ?? '');
      if ($ext === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dia)) fail('Faltam ext ou dia (AAAA-MM-DD).');
      $x = dm2PautaLimpa($in); $why = dm2PautaOk($x); if ($why !== '') fail($why);
      $id = locked(function () use ($ext, $dia, $x) {
        $L = rd('dm2pautas') ?: []; $id = '';
        foreach ($L as $k => $o) if (($o['ext'] ?? '') === $ext) { $id = $k; break; }
        $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        $na = count(array_filter($L, fn($o) => ($o['st'] ?? '') === 'fila' && ($o['dia'] ?? '') === $dia && ($o['ext'] ?? '') !== $ext));
        $jaPub = in_array($ext, dm2dep()['done'], true);
        if ($id !== '' && ($L[$id]['st'] ?? '') === 'publicada' && !$jaPub) return ['err' => 'Essa pauta já virou matéria.'];
        if ($id === '' && $na >= 2 && !$jaPub) return ['err' => 'Já existem 2 pautas na fila para ' . $dia . '.'];
        if ($id === '') $id = bin2hex(random_bytes(5));
        $P0 = dm2dep(); $pubN = null; foreach ($P0['pub'] as $q) if (($q['ext'] ?? '') === $ext && !empty($q['id'])) { $pubN = $q; break; } // matéria já publicada: o roteiro fica como pauta do dia dela
        $L[$id] = ['id' => $id, 'ext' => $ext, 'dia' => $pubN ? (new DateTime('@' . (int)$pubN['at']))->setTimezone(new DateTimeZone('America/Sao_Paulo'))->format('Y-m-d') : $dia, 'st' => $pubN ? 'publicada' : 'fila', 'nid' => $pubN ? $pubN['id'] : '', 'at' => (int)($L[$id]['at'] ?? time()), 'upd' => time()] + $x;
        $L = array_filter($L, fn($o) => ($o['dia'] ?? '') >= (new DateTime('-30 days'))->format('Y-m-d'));
        wr('dm2pautas', $L);
        $P = dm2dep(); array_unshift($P['log'], ['t' => time(), 'ag' => 4, 'm' => 'Pauta para ' . date('d/m', strtotime($dia)) . ' na fila, com roteiro para a Paulo Reis TV: “' . mb_substr($x['titulo'], 0, 80) . '”']); $P['log'] = array_slice($P['log'], 0, 80); wr('dm2dep', $P);
        return ['id' => $id];
      });
      if (!empty($id['err'])) fail($id['err'], 409);
      out(['ok' => true, 'id' => $id['id']]);
    }
    if ($a === 'kit_set') {
      $dep = in_array($in['dep'] ?? '', ['pr', 'dm2', 'sb', 'fm', 'rd', 'bm', 'sj', 'cul'], true) ? $in['dep'] : fail('dep precisa ser pr, dm2, sb, fm, rd, bm, sj ou cul.');
      $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $title = $tx($in['title'] ?? '', 140);
      $kit = kitLimpo($in['kit'] ?? null); if ($ext === '' || $title === '' || !$kit) fail('Faltam ext, title ou o kit (gancho e pelo menos 1 tela).');
      kitGravar($dep, $ext, $title, $kit, preg_replace('/[^a-f0-9]/', '', (string)($in['nid'] ?? '')));
      if ($dep === 'pr') locked(function () use ($title) { $P = prdep(); array_unshift($P['log'], ['t' => time(), 'ag' => 6, 'm' => 'Montou o kit de stories: “' . mb_substr($title, 0, 80) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P); });
      out(['ok' => true]);
    }
    // dm2_publish
    $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $title = $tx($in['title'] ?? '', 140); $desc = $tx($in['description'] ?? '', 300);
    $body = mb_substr(trim(strip_tags(str_replace("\r", '', (string)($in['body'] ?? '')))), 0, 15000);
    $fontes = [];
    foreach (array_slice((array)($in['fontes'] ?? []), 0, 8) as $f) { if (!is_array($f)) continue; $u = (string)($f['url'] ?? ''); if (!preg_match('~^https://[^\s"<>]{4,400}$~', $u)) continue; $fontes[] = ['nome' => $tx($f['nome'] ?? '', 160) ?: parse_url($u, PHP_URL_HOST), 'url' => $u]; }
    $tema = in_array($in['tema'] ?? '', DM2_TEMAS, true) ? $in['tema'] : 'Diabetes tipo 2';
    if ($ext === '' || $title === '' || $body === '' || $desc === '' || !$fontes) fail('Faltam ext, title, description, body ou fontes (pelo menos uma, com url https).');
    $kit = kitLimpo($in['kit'] ?? null); if (!$kit) fail('Falta o kit de stories (gancho e pelo menos 1 tela).');
    $video = (string)($in['video'] ?? ''); if ($video !== '' && !preg_match('~^https://(www\.)?(youtube\.com/(watch\?v=|shorts/)|youtu\.be/)[A-Za-z0-9_-]{11}~', $video)) $video = '';
    $P0 = dm2dep(); if (in_array($ext, $P0['done'], true)) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    $why = dm2Can($P0, true); if ($why !== true) out(['ok' => false, 'limite' => true, 'error' => $why], 429);
    if (empty($P0['cfg']['on'])) out(['ok' => false, 'desligado' => true, 'error' => 'Publicação do DM2 em foco desligada pelo dono.'], 409);
    $file = autoArte($title, 'DM2 em foco');
    $res = locked(function () use ($ext, $title, $desc, $body, $fontes, $video, $file, $tema) {
      $P = dm2dep(); if (in_array($ext, $P['done'], true)) return ['dup' => true];
      $why = dm2Can($P, true); if ($why !== true) return ['lim' => $why];
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
      if (!is_array($st) || !isset($st['content'])) return ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
      $nid = bin2hex(random_bytes(6));
      $full = semAvisoIA($body) . "\n" . implode("\n", array_map(fn($f) => 'Fonte: ' . $f['nome'] . ' — ' . $f['url'], $fontes)) . "\nTexto produzido com apoio de inteligência artificial, checado e revisado pela equipe do DM2 em foco da Televisão Studio.\n" . DM2_AVISO;
      $n = ['id' => $nid, 'created' => time(), 'ed' => 'saude', 'title' => $title, 'description' => $desc, 'body' => $full, 'plantao' => false, 'head' => false, 'author' => DM2_SIGN, 'editor' => '', 'sponsored' => false,
        'video' => $video, 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'dm2', 'tags' => ['DM2 em foco', $tema], 'ext' => $ext] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
      $slot = gradeJanela('dm2', dm2Today($P));
      if ($slot !== null && $slot > time()) { // pronta antes do horário: entra no ar sozinha no horário da grade
        gradeAgendar('dm2', $n, $slot);
        $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
        array_unshift($P['pub'], ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'tema' => $tema, 'fontes' => $fontes, 'agendada' => $slot]); $P['pub'] = array_slice($P['pub'], 0, 300);
        array_unshift($P['log'], ['t' => time(), 'ag' => 8, 'm' => 'Revisou; a matéria entra no ar às ' . gradeHHMM($slot) . ': “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
        wr('dm2dep', $P); return ['id' => $nid, 'agendada' => $slot];
      }
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      wr('estado', $st); wr('publico', $pb); $rv = bump();
      $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
      array_unshift($P['pub'], ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'tema' => $tema, 'fontes' => $fontes]); $P['pub'] = array_slice($P['pub'], 0, 300);
      array_unshift($P['log'], ['t' => time(), 'ag' => 8, 'm' => 'Revisou e publicou no portal: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
      wr('dm2dep', $P); return ['id' => $nid, 'rev' => $rv];
    });
    if (!empty($res['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    if (!empty($res['lim'])) out(['ok' => false, 'limite' => true, 'error' => $res['lim']], 429);
    if (!empty($res['err'])) fail($res['err'], 409);
    kitGravar('dm2', $ext, $title, $kit, $res['id']);
    $pid = preg_replace('/[^a-f0-9]/', '', (string)($in['pauta'] ?? ''));
    $px = isset($in['roteiro']) ? dm2PautaLimpa(['titulo' => $title, 'linha' => $desc, 'tema' => $tema, 'fontes' => $fontes] + $in) : null;
    locked(function () use ($pid, $px, $ext, $res, $title) {
      $L = rd('dm2pautas') ?: []; $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'); $hit = '';
      foreach ($L as $k => $o) if (($pid !== '' && $k === $pid) || ($o['ext'] ?? '') === $ext) { $hit = $k; break; }
      if ($hit !== '') { $L[$hit]['st'] = 'publicada'; $L[$hit]['nid'] = $res['id']; $L[$hit]['dia'] = $hoje; $L[$hit]['titulo'] = $title; if ($px && dm2PautaOk($px) === '') { $L[$hit]['roteiro'] = $px['roteiro']; $L[$hit]['tvkit'] = $px['tvkit']; } }
      elseif ($px && dm2PautaOk($px) === '') { $id = bin2hex(random_bytes(5)); $L[$id] = ['id' => $id, 'ext' => $ext, 'dia' => $hoje, 'st' => 'publicada', 'nid' => $res['id'], 'at' => time(), 'upd' => time()] + $px; }
      wr('dm2pautas', $L);
    });
    out(['ok' => true, 'id' => $res['id'], 'agendada' => !empty($res['agendada']) ? gradeHHMM((int)$res['agendada']) : null, 'url' => admUrl($res['id'], $title)]);

  case 'yt_info': // agentes: duração e título de um vídeo do YouTube (mesma consulta do botão de duração do painel)
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $vid = preg_replace('/[^A-Za-z0-9_-]/', '', (string)($_POST['id'] ?? '')); if (strlen($vid) !== 11) fail('Link inválido.');
    out(['ok' => true] + ytInfo($vid, true) + ['migr' => is_file($D . '/.migr-codigo-1') ? json_decode((string)file_get_contents($D . '/.migr-codigo-1'), true) : null]);
  case 'sb_state':
  case 'sb_publish':
  case 'sb_note':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'sb_state') {
      if (rd('sbdep') === null) locked(function () { if (rd('sbdep') !== null) return; wr('sbdep', sbdep()); });
      planoAplicar(); $P = sbdep(); $now = new DateTime('now', new DateTimeZone('America/Sao_Paulo'));
      $outras = []; foreach (array_slice((rd('publico') ?: [])['news'] ?? [], 0, 120) as $n) if (($n['ed'] ?? '') === 'saude' && ($n['dep'] ?? '') !== 'sb' && (int)($n['created'] ?? 0) > time() - 7 * 86400) $outras[] = (string)($n['title'] ?? '');
      out(['ok' => true, 'cfg' => $P['cfg'], 'podePublicar' => sbCan($P), 'motivo' => sbCan($P, true), 'hoje' => sbToday($P), 'agora' => $now->format('Y-m-d H:i'), 'temas' => SB_TEMAS,
        'feitos' => array_slice($P['done'], -600), 'recentes' => array_slice($P['pub'], 0, 60), 'saudeDeOutrasEquipes' => array_slice($outras, 0, 40),
        'regras' => 'Saúde em geral, de utilidade pública, sem repetir diabetes (DM2 em foco e Dr. Paulo já cobrem). Pelo menos 3 fontes de instituições diferentes, com pelo menos 1 oficial pública; texto próprio de 400 a 800 palavras; nada inventado; sem dose de remédio, sem promessa de cura, sem antes e depois. O portal recusa automaticamente o que não cumprir.']);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    if ($a === 'sb_note') { $m = $tx($in['msg'] ?? '', 200); if ($m === '') fail('Mensagem vazia.'); locked(function () use ($m, $in) { $P = sbdep(); array_unshift($P['log'], ['t' => time(), 'ag' => max(0, min(11, (int)($in['ag'] ?? 0))), 'm' => $m]); $P['log'] = array_slice($P['log'], 0, 80); wr('sbdep', $P); }); out(['ok' => true]); }
    // sb_publish
    $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $title = $tx($in['title'] ?? '', 140); $desc = $tx($in['description'] ?? '', 300);
    $body = mb_substr(trim(strip_tags(str_replace("\r", '', (string)($in['body'] ?? '')))), 0, 15000);
    $fontes = [];
    foreach (array_slice((array)($in['fontes'] ?? []), 0, 8) as $f) { if (!is_array($f)) continue; $u = (string)($f['url'] ?? ''); if (!preg_match('~^https://[^\s"<>]{4,400}$~', $u)) continue; $fontes[] = ['nome' => $tx($f['nome'] ?? '', 160) ?: parse_url($u, PHP_URL_HOST), 'url' => $u]; }
    $tema = in_array($in['tema'] ?? '', SB_TEMAS, true) ? $in['tema'] : 'Bem-estar';
    if ($ext === '' || $title === '' || $body === '' || $desc === '' || !$fontes) fail('Faltam ext, title, description, body ou fontes (com url https).');
    $why = sbConfere($title, $desc, $body, $fontes); if ($why !== '') { locked(function () use ($why, $title) { $P = sbdep(); array_unshift($P['log'], ['t' => time(), 'ag' => 11, 'm' => $why . ' “' . mb_substr($title, 0, 70) . '”']); $P['log'] = array_slice($P['log'], 0, 80); wr('sbdep', $P); }); out(['ok' => false, 'recusada' => true, 'error' => $why], 422); }
    $kit = kitLimpo($in['kit'] ?? null); if (!$kit) fail('Falta o kit de stories (gancho e pelo menos 1 tela).');
    $rev = $tx($in['revisao'] ?? '', 400); if ($rev === '') fail('Falta o parecer da revisão final (campo revisao).');
    $P0 = sbdep(); if (in_array($ext, $P0['done'], true)) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    $why = sbCan($P0, true); if ($why !== true) out(['ok' => false, 'limite' => true, 'error' => $why], 429);
    if (empty($P0['cfg']['on'])) out(['ok' => false, 'desligado' => true, 'error' => 'Publicação do Saúde & Bem-estar desligada pelo dono.'], 409);
    $file = autoArte($title, 'Saúde & Bem-estar');
    $res = locked(function () use ($ext, $title, $desc, $body, $fontes, $file, $tema, $rev) {
      $P = sbdep(); if (in_array($ext, $P['done'], true)) return ['dup' => true];
      $why = sbCan($P, true); if ($why !== true) return ['lim' => $why];
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
      if (!is_array($st) || !isset($st['content'])) return ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
      $nid = bin2hex(random_bytes(6));
      $full = semAvisoIA($body) . "\n" . implode("\n", array_map(fn($f) => 'Fonte: ' . $f['nome'] . ' — ' . $f['url'], $fontes)) . "\nTexto produzido com apoio de inteligência artificial, checado e revisado pela equipe de Saúde & Bem-estar da Televisão Studio.\n" . SB_AVISO;
      $n = ['id' => $nid, 'created' => time(), 'ed' => 'saude', 'title' => $title, 'description' => $desc, 'body' => $full, 'plantao' => false, 'head' => false, 'author' => SB_SIGN, 'editor' => '', 'sponsored' => false,
        'video' => '', 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'sb', 'tags' => ['Saúde', $tema], 'ext' => $ext] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
      $item = ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'tema' => $tema, 'fontes' => $fontes, 'rev' => $rev];
      $slot = gradeJanela('sb', sbToday($P));
      if ($slot !== null && $slot > time()) {
        gradeAgendar('sb', $n, $slot);
        $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
        array_unshift($P['pub'], $item + ['agendada' => $slot]); $P['pub'] = array_slice($P['pub'], 0, 300);
        array_unshift($P['log'], ['t' => time(), 'ag' => 11, 'm' => 'Revisão final aprovada; entra no ar às ' . gradeHHMM($slot) . ': “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
        wr('sbdep', $P); return ['id' => $nid, 'agendada' => $slot];
      }
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      wr('estado', $st); wr('publico', $pb); $rv = bump();
      $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
      array_unshift($P['pub'], $item); $P['pub'] = array_slice($P['pub'], 0, 300);
      array_unshift($P['log'], ['t' => time(), 'ag' => 11, 'm' => 'Revisão final aprovada e publicada: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
      wr('sbdep', $P); return ['id' => $nid, 'rev' => $rv];
    });
    if (!empty($res['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    if (!empty($res['lim'])) out(['ok' => false, 'limite' => true, 'error' => $res['lim']], 429);
    if (!empty($res['err'])) fail($res['err'], 409);
    kitGravar('sb', $ext, $title, $kit, $res['id']);
    out(['ok' => true, 'id' => $res['id'], 'agendada' => !empty($res['agendada']) ? gradeHHMM((int)$res['agendada']) : null, 'url' => admUrl($res['id'], $title)]);
  case 'sb_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; $P = sbdep();
    out(['ok' => true, 'cfg' => $P['cfg'], 'sign' => SB_SIGN, 'aviso' => SB_AVISO, 'temas' => SB_TEMAS, 'hoje' => sbToday($P), 'podePublicar' => sbCan($P), 'motivo' => sbCan($P, true), 'pub' => array_slice($P['pub'], 0, 60), 'log' => $P['log']]);
  case 'sb_cfg':
    owner();
    locked(function () { $P = sbdep(); $P['cfg']['on'] = p('on', 1) === '1'; $P['cfg']['perDay'] = max(1, min(6, (int)p('perDay', 3))); wr('sbdep', $P); });
    out(['ok' => true]);
  case 'fm_state':
  case 'fm_publish':
  case 'fm_note':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    if ($a === 'fm_state') {
      if (rd('fmdep') === null) locked(function () { if (rd('fmdep') !== null) return; wr('fmdep', fmdep()); });
      planoAplicar(); $P = fmdep(); $now = new DateTime('now', new DateTimeZone('America/Sao_Paulo'));
      $outras = []; foreach (array_slice((rd('publico') ?: [])['news'] ?? [], 0, 150) as $n) if (in_array($n['ed'] ?? '', ['entretenimento', 'sertanejo'], true) && ($n['dep'] ?? '') !== 'fm' && (int)($n['created'] ?? 0) > time() - 7 * 86400) $outras[] = (string)($n['title'] ?? '');
      out(['ok' => true, 'cfg' => $P['cfg'], 'podePublicar' => fmCan($P), 'motivo' => fmCan($P, true), 'hoje' => fmToday($P), 'agora' => $now->format('Y-m-d H:i'), 'temas' => FM_TEMAS,
        'feitos' => array_slice($P['done'], -600), 'recentes' => array_slice($P['pub'], 0, 60), 'entretenimentoDeOutrasEquipes' => array_slice($outras, 0, 40),
        'regras' => 'Entretenimento só com fato divulgado oficialmente (artista, assessoria, emissora, plataforma, gravadora). Nada de vida íntima (relacionamentos, gravidez, saúde, corpo, família, finanças pessoais), nada de boato, nada de linguagem de fofoca. Pelo menos 2 fontes de instituições diferentes, sem link de rede social; parecer APROVADO dos 2 advogados no campo juridico; texto próprio de 350 a 700 palavras; sem foto de terceiros (o portal faz a arte). O portal recusa automaticamente o que não cumprir.']);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    if ($a === 'fm_note') { $m = $tx($in['msg'] ?? '', 200); if ($m === '') fail('Mensagem vazia.'); locked(function () use ($m, $in) { $P = fmdep(); array_unshift($P['log'], ['t' => time(), 'ag' => max(0, min(12, (int)($in['ag'] ?? 0))), 'm' => $m]); $P['log'] = array_slice($P['log'], 0, 80); wr('fmdep', $P); }); out(['ok' => true]); }
    // fm_publish
    $ext = preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')); $title = $tx($in['title'] ?? '', 140); $desc = $tx($in['description'] ?? '', 300);
    $body = mb_substr(trim(strip_tags(str_replace("\r", '', (string)($in['body'] ?? '')))), 0, 15000);
    $fontes = [];
    foreach (array_slice((array)($in['fontes'] ?? []), 0, 8) as $f) { if (!is_array($f)) continue; $u = (string)($f['url'] ?? ''); if (!preg_match('~^https://[^\s"<>]{4,400}$~', $u)) continue; $fontes[] = ['nome' => $tx($f['nome'] ?? '', 160) ?: parse_url($u, PHP_URL_HOST), 'url' => $u]; }
    $tema = in_array($in['tema'] ?? '', FM_TEMAS, true) ? $in['tema'] : 'TV e bastidores oficiais';
    if ($ext === '' || $title === '' || $body === '' || $desc === '' || !$fontes) fail('Faltam ext, title, description, body ou fontes (com url https).');
    $jur = array_values(array_filter((array)($in['juridico'] ?? []), 'is_array')); $jur = array_map(fn($j) => ['adv' => (int)($j['adv'] ?? 0), 'parecer' => $tx($j['parecer'] ?? '', 300)], array_slice($jur, 0, 2));
    $why = fmConfere($title, $desc, $body, $fontes, $jur); if ($why !== '') { locked(function () use ($why, $title) { $P = fmdep(); array_unshift($P['log'], ['t' => time(), 'ag' => 11, 'm' => $why . ' “' . mb_substr($title, 0, 70) . '”']); $P['log'] = array_slice($P['log'], 0, 80); wr('fmdep', $P); }); out(['ok' => false, 'recusada' => true, 'error' => $why], 422); }
    $kit = kitLimpo($in['kit'] ?? null); if (!$kit) fail('Falta o kit de stories (gancho e pelo menos 1 tela).');
    $rev = $tx($in['revisao'] ?? '', 400); if ($rev === '') fail('Falta o parecer da revisão final (campo revisao).');
    $P0 = fmdep(); if (in_array($ext, $P0['done'], true)) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    $why = fmCan($P0, true); if ($why !== true) out(['ok' => false, 'limite' => true, 'error' => $why], 429);
    if (empty($P0['cfg']['on'])) out(['ok' => false, 'desligado' => true, 'error' => 'Publicação do Famosos & TV desligada pelo dono.'], 409);
    $file = autoArte($title, 'Famosos & TV');
    $res = locked(function () use ($ext, $title, $desc, $body, $fontes, $file, $tema, $rev, $jur) {
      $P = fmdep(); if (in_array($ext, $P['done'], true)) return ['dup' => true];
      $why = fmCan($P, true); if ($why !== true) return ['lim' => $why];
      $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $pb = rd('publico') ?: [];
      if (!is_array($st) || !isset($st['content'])) return ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
      $nid = bin2hex(random_bytes(6));
      $full = semAvisoIA($body) . "\n" . implode("\n", array_map(fn($f) => 'Fonte: ' . $f['nome'] . ' — ' . $f['url'], $fontes)) . "\nTexto produzido com apoio de inteligência artificial, checado e aprovado pela revisão jurídica e editorial da Televisão Studio.\n" . FM_AVISO;
      $n = ['id' => $nid, 'created' => time(), 'ed' => 'entretenimento', 'title' => $title, 'description' => $desc, 'body' => $full, 'plantao' => false, 'head' => false, 'author' => FM_SIGN, 'editor' => '', 'sponsored' => false,
        'video' => '', 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', 'dep' => 'fm', 'tags' => ['Famosos & TV', $tema], 'ext' => $ext] + ($file ? ['file' => $file, 'fileKind' => 'image'] : []);
      $item = ['id' => $nid, 'title' => $title, 'ext' => $ext, 'at' => time(), 'tema' => $tema, 'fontes' => $fontes, 'rev' => $rev, 'jur' => $jur];
      $slot = gradeJanela('fm', fmToday($P));
      if ($slot !== null && $slot > time()) {
        gradeAgendar('fm', $n, $slot);
        $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
        array_unshift($P['pub'], $item + ['agendada' => $slot]); $P['pub'] = array_slice($P['pub'], 0, 300);
        array_unshift($P['log'], ['t' => time(), 'ag' => 11, 'm' => 'Aprovada pelos 2 advogados e pela revisão final; entra no ar às ' . gradeHHMM($slot) . ': “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
        wr('fmdep', $P); return ['id' => $nid, 'agendada' => $slot];
      }
      $st['content']['news'] = array_merge([$n], $st['content']['news'] ?? []); $pb['news'] = array_merge([$n], $pb['news'] ?? []);
      wr('estado', $st); wr('publico', $pb); $rv = bump();
      $P['done'][] = $ext; $P['done'] = array_slice($P['done'], -1500);
      array_unshift($P['pub'], $item); $P['pub'] = array_slice($P['pub'], 0, 300);
      array_unshift($P['log'], ['t' => time(), 'ag' => 11, 'm' => 'Aprovada pelos 2 advogados e pela revisão final; publicada: “' . mb_substr($title, 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 80);
      wr('fmdep', $P); return ['id' => $nid, 'rev' => $rv];
    });
    if (!empty($res['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi publicada.']);
    if (!empty($res['lim'])) out(['ok' => false, 'limite' => true, 'error' => $res['lim']], 429);
    if (!empty($res['err'])) fail($res['err'], 409);
    kitGravar('fm', $ext, $title, $kit, $res['id']);
    out(['ok' => true, 'id' => $res['id'], 'agendada' => !empty($res['agendada']) ? gradeHHMM((int)$res['agendada']) : null, 'url' => admUrl($res['id'], $title)]);
  case 'fm_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; $P = fmdep();
    out(['ok' => true, 'cfg' => $P['cfg'], 'sign' => FM_SIGN, 'aviso' => FM_AVISO, 'temas' => FM_TEMAS, 'hoje' => fmToday($P), 'podePublicar' => fmCan($P), 'motivo' => fmCan($P, true), 'pub' => array_slice($P['pub'], 0, 60), 'log' => $P['log']]);
  case 'fm_cfg':
    owner();
    locked(function () { $P = fmdep(); $P['cfg']['on'] = p('on', 1) === '1'; $P['cfg']['perDay'] = max(1, min(6, (int)p('perDay', 3))); wr('fmdep', $P); });
    out(['ok' => true]);
  case 'dm2_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; $P = dm2dep();
    out(['ok' => true, 'cfg' => $P['cfg'], 'sign' => DM2_SIGN, 'aviso' => DM2_AVISO, 'hoje' => dm2Today($P), 'podePublicar' => dm2Can($P), 'motivo' => dm2Can($P, true), 'pub' => array_slice($P['pub'], 0, 60), 'log' => $P['log']]);
  case 'dm2_cfg':
    owner();
    locked(function () { $P = dm2dep(); $P['cfg']['on'] = p('on', 1) === '1'; $P['cfg']['perDay'] = max(1, min(6, (int)p('perDay', 2))); wr('dm2dep', $P); });
    out(['ok' => true]);
  case 'dm2_pautas':
    me(); $L = array_values(rd('dm2pautas') ?: []);
    usort($L, fn($a, $b) => strcmp(($b['dia'] ?? '') . sprintf('%012d', $b['at'] ?? 0), ($a['dia'] ?? '') . sprintf('%012d', $a['at'] ?? 0)));
    foreach ($L as &$x) $x['url'] = !empty($x['nid']) ? admUrl((string)$x['nid'], (string)$x['titulo']) : ''; unset($x);
    out(['ok' => true, 'hoje' => (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'), 'pautas' => array_slice($L, 0, 30)]);
  case 'kit_list':
    me(); $dep = in_array(p('dep', 10), ['pr', 'dm2', 'sb', 'fm', 'rd', 'bm', 'sj', 'cul'], true) ? p('dep', 10) : 'dm2';
    $K = array_values(array_filter(rd('kits') ?: [], fn($x) => ($x['dep'] ?? '') === $dep));
    usort($K, fn($a, $b) => ($b['at'] ?? 0) <=> ($a['at'] ?? 0)); $K = array_slice($K, 0, 60);
    $news = (rd('publico') ?: [])['news'] ?? []; $byId = []; $byExt = []; $byTit = [];
    foreach ($news as $n) { $byId[$n['id'] ?? ''] = $n; if (!empty($n['ext'])) $byExt[($n['dep'] ?? '') . ':' . $n['ext']] = $n; $byTit[mb_strtolower(trim((string)($n['title'] ?? '')))] = $n; }
    foreach ($K as &$x) {
      $n = $byId[$x['nid'] ?? ''] ?? $byExt[$dep . ':' . $x['ext']] ?? $byTit[mb_strtolower(trim((string)$x['title']))] ?? null;
      $x['pub'] = $n ? ['id' => $n['id'], 'title' => $n['title'] ?? $x['title'], 'url' => admUrl((string)$n['id'], (string)($n['title'] ?? '')), 'file' => $n['file'] ?? '', 'created' => $n['created'] ?? 0] : null;
    } unset($x);
    if (in_array($dep, ['rd', 'bm', 'sj', 'cul'], true)) { // matérias já no ar sem kit: kit automático feito só com o texto da própria matéria
      $tem = []; foreach ($K as $x) if (!empty($x['pub']['id'])) $tem[$x['pub']['id']] = 1;
      $st = json_decode((string)(rdRaw('estado') ?? '{}'), true) ?: []; $bmTit = [];
      foreach ($st['content']['draftsPublished'] ?? [] as $dp) if (($dp['dep'] ?? '') === 'bm') $bmTit[mb_strtolower(trim((string)($dp['title'] ?? '')))] = 1;
      $OUT = ['pr', 'dm2', 'sb', 'fm', 'sj', 'cul', 'bm'];
      $isDep = function ($n) use ($dep, $bmTit, $OUT) {
        $d = (string)($n['dep'] ?? ''); $bm = $d === 'bm' || ($n['auto'] ?? '') === 'bm' || isset($bmTit[mb_strtolower(trim((string)($n['title'] ?? '')))]);
        if ($dep === 'bm') return $bm; if ($dep === 'rd') return !$bm && !in_array($d, $OUT, true) && empty($n['sponsored']) && ($n['ed'] ?? '') !== 'horoscopo';
        return $d === $dep;
      };
      $L = array_values(array_filter($news, $isDep)); usort($L, fn($a, $b) => ($b['created'] ?? 0) <=> ($a['created'] ?? 0));
      foreach (array_slice($L, 0, 40) as $n) {
        if (isset($tem[$n['id'] ?? ''])) continue; $kit = kitAuto($n, $dep); if (!$kit) continue;
        $K[] = ['dep' => $dep, 'ext' => 'n-' . $n['id'], 'title' => (string)$n['title'], 'nid' => $n['id'], 'at' => (int)($n['created'] ?? 0), 'auto' => true, 'kit' => $kit,
          'pub' => ['id' => $n['id'], 'title' => $n['title'], 'url' => admUrl((string)$n['id'], (string)$n['title']), 'file' => $n['file'] ?? '', 'created' => $n['created'] ?? 0]];
      }
      $K = array_values(array_filter($K, fn($x) => !empty($x['pub'])));
      usort($K, fn($a, $b) => (($b['pub']['created'] ?? 0) ?: ($b['at'] ?? 0)) <=> (($a['pub']['created'] ?? 0) ?: ($a['at'] ?? 0)));
    }
    out(['ok' => true, 'kits' => $K]);

  /* ---------- Guia Gastronômico e Agenda Cultural: público ---------- */
  case 'guia_pub':
    header('Cache-Control: public, max-age=300');
    out(['ok' => true] + guiaPublico());
  case 'cine_pub': // página Cinema & Teatro (filmes + espetáculos de teatro e dança da Agenda Cultural)
    header('Cache-Control: public, max-age=300');
    $tea = array_values(array_filter(culAgenda(), fn($e) => in_array($e['tipo'] ?? '', ['teatro', 'danca'], true) && ($e['status'] ?? '') !== 'cancelado'));
    out(['ok' => true, 'aviso' => 'Os horários das sessões mudam toda semana: confira sempre no site oficial de cada cinema e teatro. A Televisão Studio não vende ingressos.', 'filmes' => cinePublico(),
      'teatro' => array_map(fn($e) => array_intersect_key($e, array_flip(['id', 'titulo', 'tipo', 'cidade', 'local', 'data', 'fim', 'hora', 'gratuito', 'preco', 'ingressos', 'fonte', 'status', 'obs', 'news'])), array_slice($tea, 0, 60))]);

  case 'cul_agenda':
    try { culPendentes(); } catch (Throwable $e) {}
    header('Cache-Control: public, max-age=300');
    out(['ok' => true, 'aviso' => CUL_AVISO, 'eventos' => array_map(fn($e) => array_intersect_key($e, array_flip(['id', 'titulo', 'tipo', 'cidade', 'uf', 'local', 'data', 'fim', 'hora', 'gratuito', 'preco', 'ingressos', 'fonte', 'status', 'obs', 'destaque', 'news'])), culAgenda())]);

  /* ---------- Guia Gastronômico e Agenda Cultural: agentes ---------- */
  case 'guia_state':
  case 'guia_upsert':
  case 'guia_note':
  case 'cul_state':
  case 'cul_agenda_upsert':
  case 'cul_publish':
  case 'cul_note':
  case 'cine_state':
  case 'cine_upsert':
    $k = (string)($_SERVER['HTTP_X_TVS_AGENT'] ?? $_POST['agent_key'] ?? '');
    if ($k === '' || !hash_equals(AGENT_KEY_HASH, hash('sha256', $k))) { usleep(300000); fail('Chave dos agentes inválida.', 401); }
    $tz = new DateTimeZone('America/Sao_Paulo'); $now = new DateTime('now', $tz);
    if ($a === 'guia_state') {
      $G = guiaDb(); $porCid = []; $porCat = [];
      foreach ($G['itens'] as $x) { $porCid[$x['cidade']] = ($porCid[$x['cidade']] ?? 0) + 1; $porCat[$x['cat']] = ($porCat[$x['cat']] ?? 0) + 1; }
      out(['ok' => true, 'agora' => $now->format('Y-m-d H:i'), 'total' => count($G['itens']), 'porCidade' => $porCid, 'porCategoria' => $porCat, 'categorias' => array_map(fn($c) => ['k' => $c[0], 'n' => $c[1], 'g' => $c[2]], GUIA_CATS),
        'restaurantes' => array_map(fn($x) => ['id' => $x['id'], 'nome' => $x['nome'], 'cat' => $x['cat'], 'bairro' => $x['bairro'], 'cidade' => $x['cidade'], 'fonte' => $x['fonte'] ?? '', 'upd' => $x['upd'] ?? 0, 'parceiro' => !empty($x['parceiro']['on'])], $G['itens'])]);
    }
    if ($a === 'cul_state') {
      try { culPendentes(); } catch (Throwable $e) {}
      $P = culdep(); $sem = $now->format('o-\WW'); $pubSem = array_values(array_filter($P['pub'], fn($x) => ($x['semana'] ?? '') === $sem));
      out(['ok' => true, 'cfg' => $P['cfg'], 'agora' => $now->format('Y-m-d H:i'), 'diaSemana' => (int)$now->format('N'), 'semana' => $sem,
        'materiaDaSemana' => ['feita' => (bool)array_filter($pubSem, fn($x) => $x['tipo'] === 'semana') || (bool)array_filter($P['agendadas'], fn($x) => ($x['m']['semana'] ?? '') === $sem && $x['m']['tipo'] === 'semana'), 'extraFeita' => (bool)array_filter($pubSem, fn($x) => $x['tipo'] === 'grande'), 'cinemaFeita' => in_array('cinema:' . $sem, $P['done'], true)],
        'agendadas' => array_map(fn($x) => ['title' => $x['m']['title'], 'quando' => date('c', (int)$x['quando'])], $P['agendadas']), 'feitos' => array_slice($P['done'], -400), 'recentes' => array_slice($P['pub'], 0, 30), 'tipos' => CUL_TIPOS, 'agenda' => culAgenda()]);
    }
    if ($a === 'cine_state') {
      $C = cineDb();
      out(['ok' => true, 'agora' => $now->format('Y-m-d H:i'), 'diaSemana' => (int)$now->format('N'), 'classificacoes' => CINE_CLASS,
        'filmes' => array_map(fn($x) => ['id' => $x['id'], 'titulo' => $x['titulo'], 'estreia' => $x['estreia'], 'status' => $x['status'], 'cinemas' => count($x['cinemas'] ?? []), 'upd' => date('Y-m-d', (int)($x['upd'] ?? 0)), 'trailer' => $x['trailer'] !== ''], $C['filmes']),
        'teatro' => array_map(fn($e) => ['id' => $e['id'], 'titulo' => $e['titulo'], 'data' => $e['data'], 'tipo' => $e['tipo']], array_values(array_filter(culAgenda(), fn($e) => in_array($e['tipo'] ?? '', ['teatro', 'danca'], true)))),
        'regra' => 'Teatro e dança entram pela cul_agenda_upsert (tipo teatro ou danca) e aparecem sozinhos na página Cinema & Teatro. Filmes entram pela cine_upsert.']);
    }
    $in = json_decode((string)($_POST['data'] ?? file_get_contents('php://input')), true); if (!is_array($in)) fail('Envie os dados em JSON.');
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n);
    $url = fn($v) => preg_match('~^https://[^\s"<>]{4,400}$~', (string)$v) ? (string)$v : '';
    if ($a === 'cine_upsert') {
      $L = array_slice((array)($in['filmes'] ?? []), 0, 25); $ok = 0; $err = [];
      locked(function () use ($L, &$ok, &$err) {
        $C = cineDb();
        foreach ($L as $i => $f) {
          if (!is_array($f)) { $err[] = $i; continue; }
          $x = cineLimpa($f); $id = preg_replace('/[^a-z0-9]/', '', (string)($f['id'] ?? '')); $pos = -1;
          foreach ($C['filmes'] as $j => $o) if (($id !== '' && $o['id'] === $id) || mb_strtolower($o['titulo']) === mb_strtolower($x['titulo'])) { $pos = $j; break; }
          if ($pos >= 0 && ($C['filmes'][$pos]['por'] ?? '') === 'painel') { $err[] = $i; continue; }
          if ($pos >= 0 && !array_key_exists('cinemas', $f)) $x['cinemas'] = $C['filmes'][$pos]['cinemas'];
          if ($x['titulo'] === '' || $x['estreia'] === '' || $x['fonte'] === '') { $err[] = $i; continue; }
          if ($pos >= 0) $C['filmes'][$pos] = array_merge($C['filmes'][$pos], $x, ['upd' => time()]);
          else $C['filmes'][] = ['id' => bin2hex(random_bytes(5)), 'at' => time(), 'upd' => time(), 'por' => 'agente'] + $x;
          $ok++;
        }
        $velho = time() - 90 * 86400; $C['filmes'] = array_values(array_filter($C['filmes'], fn($o) => (int)($o['upd'] ?? 0) >= $velho)); $C['filmes'] = array_slice($C['filmes'], -400);
        wr('cinema', $C);
        if ($ok) { $P = culdep(); array_unshift($P['log'], ['t' => time(), 'ag' => 7, 'm' => 'Atualizou Cinema & Teatro: ' . $ok . ' filme(s)']); $P['log'] = array_slice($P['log'], 0, 80); wr('culdep', $P); }
      });
      out(['ok' => true, 'gravados' => $ok, 'recusados' => $err, 'regra' => 'Cada filme precisa de titulo, estreia (AAAA-MM-DD, data oficial de estreia no Brasil) e fonte oficial (https). status "saiu" tira o filme da página. Filme sem atualização há 21 dias some da página.']);
    }
    if ($a === 'guia_note' || $a === 'cul_note') {
      $m = $tx($in['msg'] ?? '', 200); if ($m === '') fail('Mensagem vazia.'); $key = $a === 'guia_note' ? 'guia' : 'culdep';
      locked(function () use ($m, $in, $key) { $P = $key === 'guia' ? guiaDb() : culdep(); array_unshift($P['log'], ['t' => time(), 'ag' => max(0, min($key === 'guia' ? 6 : 8, (int)($in['ag'] ?? 0))), 'm' => $m]); $P['log'] = array_slice($P['log'], 0, 80); wr($key, $P); });
      out(['ok' => true]);
    }
    if ($a === 'guia_upsert') {
      $L = array_slice((array)($in['restaurantes'] ?? []), 0, 10); $ok = 0; $err = [];
      locked(function () use ($L, &$ok, &$err) {
        $G = guiaDb();
        foreach ($L as $i => $r) {
          if (!is_array($r)) { $err[] = $i; continue; }
          $pos = -1; $rid = preg_replace('/[^a-z0-9]/', '', (string)($r['id'] ?? ''));
          $key = mb_strtolower(trim((string)($r['nome'] ?? '')) . '|' . trim((string)($r['cidade'] ?? 'Goiânia')));
          foreach ($G['itens'] as $j => $o) if (($rid !== '' && $o['id'] === $rid) || mb_strtolower($o['nome'] . '|' . $o['cidade']) === $key) { $pos = $j; break; }
          $x = guiaLimpa($r, $pos >= 0 ? $G['itens'][$pos] : []);
          if ($x['nome'] === '' || $x['endereco'] === '' || $x['fonte'] === '' || !preg_match('~^https://~', $x['fonte'])) { $err[] = $i; continue; }
          if ($pos >= 0) { if (($G['itens'][$pos]['por'] ?? '') === 'painel') { $err[] = $i; continue; } $G['itens'][$pos] = array_merge($G['itens'][$pos], $x, ['upd' => time()]); }
          else $G['itens'][] = ['id' => bin2hex(random_bytes(5)), 'at' => time(), 'upd' => time(), 'por' => 'agente', 'parceiro' => ['on' => false]] + $x;
          $ok++;
        }
        $G['itens'] = array_slice($G['itens'], -3000);
        if ($ok) { array_unshift($G['log'], ['t' => time(), 'ag' => 1, 'm' => 'Atualizou o Guia Gastronômico: ' . $ok . ' restaurante(s)']); $G['log'] = array_slice($G['log'], 0, 80); }
        wr('guia', $G);
      });
      out(['ok' => true, 'gravados' => $ok, 'recusados' => $err, 'regra' => 'Cada restaurante precisa de nome, endereço e fonte oficial (https). Restaurantes editados pelo dono no painel não são alterados pelos agentes. Dados de contrato não são aceitos por aqui.']);
    }
    if ($a === 'cul_agenda_upsert') {
      $evs = array_slice((array)($in['eventos'] ?? []), 0, 40); $ok = 0; $err = [];
      locked(function () use ($evs, $tx, $url, &$ok, &$err) {
        $A = rd('culagenda') ?: [];
        foreach ($evs as $i => $e) {
          if (!is_array($e)) continue;
          $d = (string)($e['data'] ?? ''); $f = (string)($e['fim'] ?? ''); $fonte = $url($e['fonte'] ?? '');
          $x = ['titulo' => $tx($e['titulo'] ?? '', 140), 'tipo' => in_array($e['tipo'] ?? '', CUL_TIPOS, true) ? $e['tipo'] : 'outros', 'cidade' => $tx($e['cidade'] ?? '', 80) ?: 'Goiânia', 'uf' => 'GO', 'local' => $tx($e['local'] ?? '', 140),
            'data' => $d, 'fim' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $f) ? $f : '', 'hora' => preg_match('/^\d{2}:\d{2}$/', (string)($e['hora'] ?? '')) ? $e['hora'] : '', 'gratuito' => !empty($e['gratuito']), 'preco' => $tx($e['preco'] ?? '', 80),
            'ingressos' => $url($e['ingressos'] ?? ''), 'fonte' => $fonte, 'status' => in_array($e['status'] ?? '', ['confirmado', 'adiado', 'cancelado', 'esgotado'], true) ? $e['status'] : 'confirmado', 'obs' => $tx($e['obs'] ?? '', 200), 'destaque' => !empty($e['destaque']), 'at' => time()];
          if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) || $x['titulo'] === '' || $fonte === '') { $err[] = $i; continue; }
          $key = mb_strtolower($x['titulo'] . '|' . $x['cidade'] . '|' . $d); $id = preg_replace('/[^a-z0-9]/', '', (string)($e['id'] ?? '')); $pos = -1;
          foreach ($A as $j => $o) if (($id !== '' && ($o['id'] ?? '') === $id) || mb_strtolower(($o['titulo'] ?? '') . '|' . ($o['cidade'] ?? '') . '|' . ($o['data'] ?? '')) === $key) { $pos = $j; break; }
          if ($pos >= 0) { if (($A[$pos]['por'] ?? '') === 'painel') { $err[] = $i; continue; } $x['id'] = $A[$pos]['id']; $x['criado'] = $A[$pos]['criado'] ?? time(); if (!empty($A[$pos]['news'])) $x['news'] = $A[$pos]['news']; $A[$pos] = $x; }
          else { $x['id'] = bin2hex(random_bytes(5)); $x['criado'] = time(); $A[] = $x; }
          $ok++;
        }
        $lim = (new DateTime('-3 days', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
        $A = array_values(array_filter($A, fn($o) => max($o['data'] ?? '', $o['fim'] ?? '') >= $lim)); $A = array_slice($A, -1500);
        wr('culagenda', $A);
        if ($ok) { $P = culdep(); array_unshift($P['log'], ['t' => time(), 'ag' => 2, 'm' => 'Atualizou a Agenda Cultural: ' . $ok . ' evento(s)']); $P['log'] = array_slice($P['log'], 0, 80); wr('culdep', $P); }
      });
      out(['ok' => true, 'gravados' => $ok, 'recusados' => $err, 'regra' => 'Cada evento precisa de titulo, data (AAAA-MM-DD) e fonte oficial (https). Só eventos em Goiás.']);
    }
    // cul_publish
    $tipo = in_array($in['tipo'] ?? '', ['grande', 'cinema'], true) ? $in['tipo'] : 'semana'; $sem = $now->format('o-\WW');
    $ext = $tipo === 'semana' ? 'semana:' . $sem : ($tipo === 'cinema' ? 'cinema:' . $sem : preg_replace('/[^a-zA-Z0-9_.:-]/', '', (string)($in['ext'] ?? '')));
    $m = ['ext' => $ext, 'tipo' => $tipo, 'semana' => $sem, 'title' => $tx($in['title'] ?? '', 140), 'description' => $tx($in['description'] ?? '', 300), 'body' => mb_substr(trim(strip_tags(str_replace("\r", '', (string)($in['body'] ?? '')))), 0, 15000), 'fontes' => [],
      'eventos' => array_values(array_filter(array_map(fn($x) => preg_replace('/[^a-z0-9]/', '', (string)$x), (array)($in['eventos'] ?? []))))];
    foreach (array_slice((array)($in['fontes'] ?? []), 0, 10) as $f) { if (is_array($f) && ($u = $url($f['url'] ?? '')) !== '') $m['fontes'][] = ['nome' => $tx($f['nome'] ?? '', 160) ?: (string)parse_url($u, PHP_URL_HOST), 'url' => $u]; }
    if ($ext === '' || $m['title'] === '' || $m['description'] === '' || $m['body'] === '' || !$m['fontes']) fail('Faltam ext (na matéria de grande evento), title, description, body ou fontes.');
    $res = locked(function () use ($m, $tipo, $sem, $now) {
      $P = culdep(); if (empty($P['cfg']['on'])) return ['err' => 'Publicação da Cultura desligada pelo dono.'];
      if (in_array($m['ext'], $P['done'], true)) return ['dup' => true];
      foreach ($P['agendadas'] as $x) if (($x['m']['ext'] ?? '') === $m['ext']) return ['dup' => true];
      if ($tipo === 'grande') {
        foreach ($P['pub'] as $x) if (($x['semana'] ?? '') === $sem && ($x['tipo'] ?? '') === 'grande') return ['lim' => 'A matéria extra de grande evento desta semana já saiu.'];
        $h = (int)$now->format('G'); if ($h < 7 || $h >= 22) return ['lim' => 'Fora do horário de publicação (7h às 22h).'];
        $P['done'][] = $m['ext']; wr('culdep', $P); $n = culPublicaAgora($m); return $n ? ['id' => $n['id']] : ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
      }
      // matéria da semana: sai na sexta às 7h; a de Cinema & Teatro, na sexta às 8h (se já passou desse horário na semana, sai agora)
      $sexta = (clone $now)->setISODate((int)$now->format('o'), (int)$now->format('W'), 5)->setTime($tipo === 'cinema' ? 8 : 7, 0);
      $P['done'][] = $m['ext']; $P['done'] = array_slice($P['done'], -800);
      if ($now < $sexta) { $P['agendadas'][] = ['quando' => $sexta->getTimestamp(), 'm' => $m]; array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Matéria da semana pronta, agendada para sexta às 7h: “' . mb_substr($m['title'], 0, 80) . '”']); $P['log'] = array_slice($P['log'], 0, 80); wr('culdep', $P); return ['agendada' => $sexta->format('d/m H:i')]; }
      wr('culdep', $P); $n = culPublicaAgora($m); return $n ? ['id' => $n['id']] : ['err' => 'O painel do portal ainda não foi salvo nenhuma vez.'];
    });
    if (!empty($res['dup'])) out(['ok' => false, 'duplicado' => true, 'error' => 'Esta matéria já foi feita.']);
    if (!empty($res['lim'])) out(['ok' => false, 'limite' => true, 'error' => $res['lim']], 429);
    if (!empty($res['err'])) fail($res['err'], 409);
    if (!empty($res['agendada'])) out(['ok' => true, 'agendada' => $res['agendada'], 'msg' => 'Matéria guardada; vai ao ar sozinha na sexta às 7h.']);
    out(['ok' => true, 'id' => $res['id'], 'agendada' => !empty($res['agendada']) ? gradeHHMM((int)$res['agendada']) : null, 'url' => admUrl($res['id'], $m['title'])]);

  /* ---------- Guia Gastronômico e Agenda Cultural: painel ---------- */
  case 'guia_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; $G = guiaDb(); $T = guiaTop($G); $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d');
    foreach ($G['itens'] as &$x) { $x['fim'] = guiaFim($x['parceiro'] ?? []); $x['ativo'] = guiaAtivo($x, $hoje); } unset($x);
    out(['ok' => true, 'cfg' => $G['cfg'], 'cats' => array_map(fn($c) => ['k' => $c[0], 'n' => $c[1], 'g' => $c[2]], GUIA_CATS), 'itens' => $G['itens'], 'top' => $T['top'], 'fila' => $T['fila'], 'log' => $G['log'], 'hoje' => $hoje]);
  case 'guia_save':
    me(); $in = json_decode((string)($_POST['data'] ?? ''), true); if (!is_array($in)) fail('Dados inválidos.');
    $r = locked(function () use ($in) {
      $G = guiaDb(); $id = preg_replace('/[^a-z0-9]/', '', (string)($in['id'] ?? '')); $pos = -1;
      foreach ($G['itens'] as $j => $o) if ($o['id'] === $id) { $pos = $j; break; }
      $old = $pos >= 0 ? $G['itens'][$pos] : []; $x = guiaLimpa($in, $old); if ($x['nome'] === '') return ['err' => 'Informe o nome do restaurante.'];
      $pc = (array)($in['parceiro'] ?? []); $po = (array)($old['parceiro'] ?? []);
      $mo = in_array((int)($pc['ctMonths'] ?? 0), [1, 2, 3, 6, 12], true) ? (int)$pc['ctMonths'] : (int)($po['ctMonths'] ?? 1);
      $bt = in_array($pc['bonus']['tipo'] ?? '', ['', 'cortesia', 'meses'], true) ? ($pc['bonus']['tipo'] ?? '') : '';
      $x['parceiro'] = ['on' => !empty($pc['on']), 'cliente' => mb_substr(trim(strip_tags((string)($pc['cliente'] ?? ''))), 0, 80), 'ctStart' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($pc['ctStart'] ?? '')) ? $pc['ctStart'] : (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'),
        'ctMonths' => $mo, 'valor' => max(0, (float)str_replace(',', '.', (string)($pc['valor'] ?? ($G['cfg']['precos'][(string)$mo] ?? 0)))), 'bonus' => ['tipo' => $bt, 'meses' => $bt === 'meses' ? max(1, min(12, (int)($pc['bonus']['meses'] ?? 1))) : 0],
        'obs' => mb_substr(trim(strip_tags((string)($pc['obs'] ?? ''))), 0, 500), 'ordem' => (int)($po['ordem'] ?? 99), 'desde' => (int)($po['desde'] ?? time()), 'visto' => $po['visto'] ?? ''];
      if ($pos >= 0) $G['itens'][$pos] = array_merge($old, $x, ['upd' => time(), 'por' => 'painel']);
      else { $id = bin2hex(random_bytes(5)); $G['itens'][] = ['id' => $id, 'at' => time(), 'upd' => time(), 'por' => 'painel'] + $x; }
      wr('guia', $G); return ['id' => $id ?: $old['id']];
    });
    if (!empty($r['err'])) fail($r['err']); out(['ok' => true, 'id' => $r['id']]);
  case 'guia_acao':
    me(); $id = preg_replace('/[^a-z0-9]/', '', p('id', 20)); $acao = p('acao', 20);
    $r = locked(function () use ($id, $acao) {
      $G = guiaDb(); $pos = -1; foreach ($G['itens'] as $j => $o) if ($o['id'] === $id) { $pos = $j; break; }
      if ($pos < 0) return ['err' => 'Restaurante não encontrado.'];
      if ($acao === 'excluir') { array_splice($G['itens'], $pos, 1); wr('guia', $G); return ['msg' => 'Restaurante excluído do guia.']; }
      if ($acao === 'ocultar') { $G['itens'][$pos]['oculto'] = empty($G['itens'][$pos]['oculto']); wr('guia', $G); return ['msg' => !empty($G['itens'][$pos]['oculto']) ? 'Restaurante escondido do site.' : 'Restaurante de volta ao site.']; }
      if ($acao === 'visto') { $G['itens'][$pos]['parceiro']['visto'] = guiaFim($G['itens'][$pos]['parceiro']); wr('guia', $G); return ['msg' => 'Aviso marcado como visto.']; }
      if (preg_match('/^renovar(\d+)$/', $acao, $m) && in_array((int)$m[1], [1, 2, 3, 6, 12], true)) {
        $c = $G['itens'][$pos]['parceiro']; $fim = guiaFim($c); $hoje = (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'); $n = (int)$m[1];
        if ($fim !== '' && $fim >= $hoje && !empty($c['on'])) $c = array_merge($c, ['ctMonths' => (int)$c['ctMonths'] + $n, 'valor' => (float)($c['valor'] ?? 0) + (float)($G['cfg']['precos'][$m[1]] ?? 0), 'visto' => '']); // em vigor: soma os meses ao contrato atual
        else $c = array_merge($c, ['on' => true, 'ctStart' => $hoje, 'ctMonths' => $n, 'valor' => (float)($G['cfg']['precos'][$m[1]] ?? 0), 'bonus' => ['tipo' => '', 'meses' => 0], 'visto' => '', 'desde' => time()]);
        $G['itens'][$pos]['parceiro'] = $c;
        wr('guia', $G); return ['msg' => 'Contrato renovado por ' . $m[1] . ' mês(es).'];
      }
      if ($acao === 'subir' || $acao === 'descer') {
        $T = guiaTop($G); $ord = array_merge($T['top'], $T['fila']); $k = array_search($id, $ord, true); if ($k === false) return ['err' => 'Só parceiros com contrato em vigor têm posição.'];
        $j = $acao === 'subir' ? $k - 1 : $k + 1; if ($j < 0 || $j >= count($ord)) return ['msg' => 'Já está no limite.'];
        [$ord[$k], $ord[$j]] = [$ord[$j], $ord[$k]];
        foreach ($G['itens'] as &$o) { $q = array_search($o['id'], $ord, true); if ($q !== false) $o['parceiro']['ordem'] = $q + 1; } unset($o);
        wr('guia', $G); return ['msg' => 'Posição atualizada.'];
      }
      return ['err' => 'Ação inválida.'];
    });
    if (!empty($r['err'])) fail($r['err']); out(['ok' => true, 'msg' => $r['msg']]);
  case 'guia_cfg':
    owner(); $in = json_decode((string)($_POST['data'] ?? ''), true); if (!is_array($in)) fail('Dados inválidos.');
    locked(function () use ($in) { $G = guiaDb(); foreach (['1', '2', '3', '6', '12'] as $m) if (isset($in['precos'][$m])) $G['cfg']['precos'][$m] = max(0, (float)str_replace(',', '.', (string)$in['precos'][$m])); if (isset($in['vagas'])) $G['cfg']['vagas'] = max(1, min(30, (int)$in['vagas'])); wr('guia', $G); });
    out(['ok' => true]);
  case 'cul_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; try { culPendentes(); } catch (Throwable $e) {} $P = culdep();
    out(['ok' => true, 'cfg' => $P['cfg'], 'sign' => CUL_SIGN, 'aviso' => CUL_AVISO, 'pub' => array_slice($P['pub'], 0, 40), 'agendadas' => array_map(fn($x) => ['title' => $x['m']['title'], 'quando' => (int)$x['quando']], $P['agendadas']), 'log' => $P['log'], 'filmes' => array_map(fn($x) => ['id' => $x['id'], 'titulo' => $x['titulo'], 'estreia' => $x['estreia'], 'status' => $x['status'], 'cinemas' => count($x['cinemas'] ?? []), 'trailer' => ($x['trailer'] ?? '') !== ''], array_reverse(cineDb()['filmes'])), 'agenda' => culAgenda()]);
  case 'cul_cfg':
    owner(); locked(function () { $P = culdep(); $P['cfg']['on'] = p('on', 1) === '1'; wr('culdep', $P); }); out(['ok' => true]);
  case 'cine_del':
    me(); $id = preg_replace('/[^a-z0-9]/', '', p('id', 20));
    locked(function () use ($id) { $C = cineDb(); foreach ($C['filmes'] as &$o) if ($o['id'] === $id) { $o['status'] = 'saiu'; $o['por'] = 'painel'; } unset($o); wr('cinema', $C); }); out(['ok' => true]);
  case 'cul_evento_del':
    me(); $id = preg_replace('/[^a-z0-9]/', '', p('id', 20));
    locked(function () use ($id) { $A = rd('culagenda') ?: []; wr('culagenda', array_values(array_filter($A, fn($o) => ($o['id'] ?? '') !== $id))); }); out(['ok' => true]);
  case 'cul_evento_save':
    me(); $e = json_decode((string)($_POST['data'] ?? ''), true); if (!is_array($e)) fail('Dados inválidos.');
    $tx = fn($v, $n) => mb_substr(trim(strip_tags((string)$v)), 0, $n); $u = fn($v) => preg_match('~^https?://[^\s"<>]{4,400}$~', (string)$v) ? (string)$v : '';
    $x = ['titulo' => $tx($e['titulo'] ?? '', 140), 'tipo' => in_array($e['tipo'] ?? '', CUL_TIPOS, true) ? $e['tipo'] : 'outros', 'cidade' => $tx($e['cidade'] ?? '', 80) ?: 'Goiânia', 'uf' => 'GO', 'local' => $tx($e['local'] ?? '', 140), 'data' => (string)($e['data'] ?? ''), 'fim' => preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($e['fim'] ?? '')) ? $e['fim'] : '',
      'hora' => preg_match('/^\d{2}:\d{2}$/', (string)($e['hora'] ?? '')) ? $e['hora'] : '', 'gratuito' => !empty($e['gratuito']), 'preco' => $tx($e['preco'] ?? '', 80), 'ingressos' => $u($e['ingressos'] ?? ''), 'fonte' => $u($e['fonte'] ?? ''), 'status' => 'confirmado', 'obs' => $tx($e['obs'] ?? '', 200), 'destaque' => !empty($e['destaque']), 'at' => time(), 'por' => 'painel'];
    if ($x['titulo'] === '' || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $x['data'])) fail('Informe o nome do evento e a data.');
    $id = preg_replace('/[^a-z0-9]/', '', (string)($e['id'] ?? ''));
    locked(function () use ($x, $id) { $A = rd('culagenda') ?: []; $pos = -1; foreach ($A as $j => $o) if ($id !== '' && ($o['id'] ?? '') === $id) $pos = $j;
      if ($pos >= 0) { $x['id'] = $id; $x['criado'] = $A[$pos]['criado'] ?? time(); $A[$pos] = $x; } else { $x['id'] = bin2hex(random_bytes(5)); $x['criado'] = time(); $A[] = $x; } wr('culagenda', $A); });
    out(['ok' => true]);

  case 'sj_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; $P = sjdep();
    out(['ok' => true, 'cfg' => $P['cfg'], 'sign' => SJ_SIGN, 'aviso' => SJ_AVISO, 'hoje' => sjToday($P), 'podePublicar' => sjCan($P), 'motivo' => sjCan($P, true), 'pub' => array_slice($P['pub'], 0, 60), 'log' => $P['log'], 'agenda' => sjAgenda()]);
  case 'sj_cfg':
    owner();
    locked(function () { $P = sjdep(); $P['cfg']['on'] = p('on', 1) === '1'; $P['cfg']['perDay'] = max(1, min(6, (int)p('perDay', 4))); wr('sjdep', $P); });
    out(['ok' => true]);
  case 'sj_evento_del':
    me(); $id = preg_replace('/[^a-z0-9]/', '', (string)($_POST['id'] ?? ''));
    locked(function () use ($id) { $A = rd('sjagenda') ?: []; $A = array_values(array_filter($A, fn($o) => ($o['id'] ?? '') !== $id)); wr('sjagenda', $A); });
    out(['ok' => true]);

  case 'dash_live':
    owner(); $d = stRead('d-' . (new DateTime('now', new DateTimeZone('America/Sao_Paulo')))->format('Y-m-d'));
    out(['ok' => true, 'live' => stLive(), 'pv' => (int)($d['pv'] ?? 0), 'uv' => count($d['uv'] ?? [])]);
  case 'dash':
    owner();
    $tz = new DateTimeZone('America/Sao_Paulo'); $today = new DateTime('today', $tz);
    $files = glob(stDir() . '/d-*.php') ?: []; $days = [];
    foreach ($files as $f) if (preg_match('/d-(\d{4}-\d{2}-\d{2})\.php$/', $f, $m)) $days[$m[1]] = 1;
    ksort($days); $first = array_key_first($days);
    $series = []; $hours = array_fill(0, 24, 0); $ref = []; $dev = []; $nw = []; $pg = []; $mon = []; $yrs = [];
    $c30 = (clone $today)->modify('-29 days')->format('Y-m-d'); $c365 = (clone $today)->modify('-400 days')->format('Y-m-d');
    foreach (array_keys($days) as $k) {
      if ($k < $c365 && substr($k, 0, 4) !== $today->format('Y')) { $d = stRead('d-' . $k); $y = substr($k, 0, 4); $yrs[$y]['pv'] = ($yrs[$y]['pv'] ?? 0) + (int)($d['pv'] ?? 0); $yrs[$y]['uv'] = ($yrs[$y]['uv'] ?? 0) + count($d['uv'] ?? []); continue; }
      $d = stRead('d-' . $k); $pv = (int)($d['pv'] ?? 0); $uv = count($d['uv'] ?? []);
      $mm = substr($k, 0, 7); $mon[$mm]['pv'] = ($mon[$mm]['pv'] ?? 0) + $pv; $mon[$mm]['uv'] = ($mon[$mm]['uv'] ?? 0) + $uv;
      $y = substr($k, 0, 4); $yrs[$y]['pv'] = ($yrs[$y]['pv'] ?? 0) + $pv; $yrs[$y]['uv'] = ($yrs[$y]['uv'] ?? 0) + $uv;
      if ($k >= $c30) {
        foreach (($d['h'] ?? []) as $i => $v) $hours[$i] += (int)$v;
        foreach (($d['ref'] ?? []) as $r => $v) $ref[$r] = ($ref[$r] ?? 0) + (int)$v;
        foreach (($d['dev'] ?? []) as $r => $v) $dev[$r] = ($dev[$r] ?? 0) + (int)$v;
        foreach (($d['nw'] ?? []) as $r => $v) $nw[$r] = ($nw[$r] ?? 0) + (int)$v;
        foreach (($d['pg'] ?? []) as $r => $v) $pg[$r] = ($pg[$r] ?? 0) + (int)$v;
      }
    }
    for ($i = 29; $i >= 0; $i--) { $k = (clone $today)->modify("-$i days")->format('Y-m-d'); $d = isset($days[$k]) ? stRead('d-' . $k) : []; $series[] = ['d' => $k, 'pv' => (int)($d['pv'] ?? 0), 'uv' => count($d['uv'] ?? [])]; }
    $td = stRead('d-' . $today->format('Y-m-d'));
    arsort($nw); $top = []; $P = rd('publico') ?: []; $byId = [];
    foreach (($P['news'] ?? []) as $n) $byId[$n['id'] ?? ''] = $n;
    foreach (array_slice($nw, 0, 12, true) as $id => $v) if (isset($byId[$id])) $top[] = ['id' => $id, 'title' => $byId[$id]['title'] ?? '', 'ed' => $byId[$id]['ed'] ?? '', 'v' => $v];
    $edv = []; foreach ($nw as $id => $v) if (isset($byId[$id])) { $e = $byId[$id]['ed'] ?? 'outros'; $edv[$e] = ($edv[$e] ?? 0) + $v; }
    ksort($mon); ksort($yrs);
    out(['ok' => true, 'desde' => $first, 'live' => stLive(), 'hoje' => ['pv' => (int)($td['pv'] ?? 0), 'uv' => count($td['uv'] ?? []), 'h' => $td['h'] ?? array_fill(0, 24, 0)],
      'serie' => $series, 'meses' => $mon, 'anos' => $yrs, 'horas30' => $hours, 'ref' => $ref, 'dev' => $dev, 'top' => $top, 'edv' => $edv, 'pg' => $pg]);

  case 'auto_get':
    owner(); $A = autoCfg(); $r = [];
    foreach (AUTO_DEPS as $k => $nm) $r[$k] = ['nome' => $nm, 'on' => !empty($A['cfg'][$k]['on']), 'perDay' => (int)$A['cfg'][$k]['perDay'], 'hoje' => autoToday($A, $k), 'recentes' => array_values(array_slice(array_filter($A['pub'], fn($x) => ($x['dep'] ?? '') === $k), 0, 15))];
    out(['ok' => true, 'deps' => $r]);
  case 'auto_cfg':
    owner(); $dep = (string)($_POST['dep'] ?? ''); if (!isset(AUTO_DEPS[$dep])) fail('Departamento inválido.');
    locked(function () use ($dep) { $A = autoCfg(); $A['cfg'][$dep]['on'] = p('on', 1) === '1'; $A['cfg'][$dep]['perDay'] = max(1, min(60, (int)p('perDay', 4))); wr('autopub', $A); });
    out(['ok' => true]);

  case 'pr_get':
    $uu = me(); if (($uu['role'] ?? '') !== 'owner') $GLOBALS['SO_EQUIPE'] = true; $P = prdep(); $pubIds = array_column($P['pub'], 'id');
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $cx = rd('caixa') ?: []; $esp = []; $seen = [];
    foreach (array_merge($cx['drafts'] ?? [], $st['content']['drafts'] ?? []) as $d) if (($d['dep'] ?? '') === 'pr' && !isset($seen[$d['id'] ?? ''])) { $seen[$d['id'] ?? ''] = 1; $esp[] = ['id' => $d['id'] ?? '', 'at' => (int)($d['created'] ?? 0), 'title' => $d['title'] ?? '', 'description' => $d['description'] ?? '', 'body' => $d['body'] ?? '', 'nota' => preg_replace('/^Administração:\s*/u', '', (string)($d['iaNote'] ?? '')), 'notaAdm' => strpos((string)($d['iaNote'] ?? ''), 'Administração:') === 0]; }
    $rv = array_map(fn($f) => ['id' => $f['id'], 'at' => (int)$f['at'], 'title' => $f['n']['title'], 'description' => $f['n']['description'], 'body' => $f['n']['body']], admdep()['fila']);
    out(['ok' => true, 'cfg' => $P['cfg'], 'sign' => PR_SIGN, 'tags' => PR_TAGS, 'hoje' => prToday($P), 'podePublicar' => prCan($P), 'pautas' => array_slice($P['pautas'], 0, 60), 'pub' => array_values(array_filter(array_slice($P['pub'], 0, 80), fn($x) => ($x['id'] ?? '') !== '')), 'log' => $P['log'], 'fonte' => prFonte(), 'espera' => $esp, 'revisao' => $rv, 'agora' => time()]);
  case 'plano_get':
    owner(); $I = planoInfo(); out(['ok' => true, 'fase' => $I['fase'], 'atual' => $I['atual'], 'prox' => $I['prox'], 'fases' => PLANO]);
  case 'plano_adiar':
    owner(); $r = locked(function () { $I = planoInfo(); if (!$I['prox']) return null; $A = autoCfg(); $A['plano'] = $A['plano'] ?? []; $A['plano']['adiar'] = (array)($A['plano']['adiar'] ?? []);
      $nova = (new DateTime($I['prox']['data']))->modify('+15 days')->format('Y-m-d'); $A['plano']['adiar'][$I['prox']['fase']] = $nova; wr('autopub', $A); return $nova; });
    if (!$r) fail('Não há aumento previsto para adiar.');
    out(['ok' => true, 'msg' => 'Aumento adiado para ' . date('d/m/Y', strtotime($r)) . '.']);
  case 'pr_decidir': // o dono (ou colaborador) decide: publicar ou recusar uma matéria do Dr. Paulo Reis
    $u = me(); $id = preg_replace('/[^a-f0-9]/', '', p('id', 20)); $acao = p('acao', 10) === 'publicar' ? 'publicar' : 'recusar'; $orig = p('origem', 10) === 'revisao' ? 'revisao' : 'espera';
    $fix = ['title' => (string)($_POST['title'] ?? ''), 'description' => (string)($_POST['description'] ?? ''), 'body' => (string)($_POST['body'] ?? '')];
    if ($id === '') fail('Matéria inválida.');
    $quem = trim((string)($u['name'] ?? '')) ?: 'O dono';
    $res = locked(function () use ($id, $acao, $orig, $fix, $quem) {
      $A = admdep();
      if ($orig === 'revisao') {
        $i = null; foreach ($A['fila'] as $k => $f) if ($f['id'] === $id) $i = $k; if ($i === null) return ['err' => 'Esta matéria já saiu da fila de revisão.'];
        $f = $A['fila'][$i]; array_splice($A['fila'], $i, 1);
        if ($acao === 'publicar') { $n = prPublicar(admFix($f['n'], $fix), (string)($f['n']['ext'] ?? $id), (string)($f['pauta'] ?? ''), $quem); if (!$n) return ['err' => 'Estado do portal indisponível.'];
          $A['rev'][$n['id']] = ['st' => 'ok', 'nota' => 'Publicada por ' . $quem, 'at' => time(), 'ag' => 0]; admLog($A, 0, $quem . ' publicou direto (Dr. Paulo Reis): “' . mb_substr($n['title'], 0, 90) . '”'); wr('admdep', $A); return ['ok' => true, 'url' => admUrl($n['id'], $n['title'])]; }
        $P = prdep(); $P['pub'] = array_values(array_filter($P['pub'], fn($x) => ($x['adm'] ?? '') !== $id)); array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => $quem . ' recusou: “' . mb_substr($f['n']['title'], 0, 90) . '”']); wr('prdep', $P);
        admLog($A, 0, $quem . ' recusou (Dr. Paulo Reis): “' . mb_substr($f['n']['title'], 0, 90) . '”'); wr('admdep', $A); return ['ok' => true];
      }
      // matéria esperando decisão (rascunho do departamento)
      $cx = rd('caixa') ?: []; $st = json_decode((string)(rdRaw('estado') ?? 'null'), true); $d = null;
      foreach (($cx['drafts'] ?? []) as $k => $x) if ((string)($x['id'] ?? '') === $id) { $d = $x; array_splice($cx['drafts'], $k, 1); wr('caixa', $cx); break; }
      if (!$d && is_array($st)) foreach (($st['content']['drafts'] ?? []) as $x) if ((string)($x['id'] ?? '') === $id) $d = $x;
      if (!$d || ($d['dep'] ?? '') !== 'pr') return ['err' => 'Matéria não encontrada.'];
      if ($acao === 'publicar') {
        $P = prdep(); $sign = trim((string)($P['cfg']['sign'] ?? '')) ?: PR_SIGN;
        $n = admFix(['id' => bin2hex(random_bytes(6)), 'title' => $d['title'] ?? '', 'description' => $d['description'] ?? '', 'body' => $d['body'] ?? '', 'plantao' => false, 'head' => false, 'author' => $sign, 'editor' => '', 'sponsored' => false, 'video' => $d['video'] ?? '', 'vfile' => '', 'vsrc' => 'link', 'source' => 'upload', '_draft' => $id], $fix);
        $n['_espera'] = (string)$d['id']; if (!empty($d['file']) && empty($n['file'])) { $n['file'] = $d['file']; $n['fileKind'] = 'image'; }
        $n = prPublicar($n, (string)($d['ext'] ?? $id), '', $quem); if (!$n) return ['err' => 'Estado do portal indisponível.'];
        $P = prdep(); foreach ($P['pautas'] as &$x) if (($x['st'] ?? '') === 'revisao' && ($x['news'] ?? '') === '') { $x['st'] = 'publicada'; $x['news'] = $n['id']; $x['at'] = time(); break; } unset($x); wr('prdep', $P);
        $A['rev'][$n['id']] = ['st' => 'ok', 'nota' => 'Publicada por ' . $quem, 'at' => time(), 'ag' => 0]; admLog($A, 0, $quem . ' decidiu e publicou (Dr. Paulo Reis): “' . mb_substr($n['title'], 0, 90) . '”'); wr('admdep', $A);
        return ['ok' => true, 'url' => admUrl($n['id'], $n['title'])];
      }
      if (is_array($st) && isset($st['content'])) { $st['content']['drafts'] = array_values(array_filter($st['content']['drafts'] ?? [], fn($x) => (string)($x['id'] ?? '') !== $id)); $d['ia'] = 'reprovado'; $st['content']['draftsRejected'] = array_slice(array_merge([$d], $st['content']['draftsRejected'] ?? []), 0, 200); wr('estado', $st); bump(); }
      $P = prdep(); $P['pub'] = array_values(array_filter($P['pub'], fn($x) => ($x['espera'] ?? '') !== (string)$d['id'])); array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => $quem . ' recusou: “' . mb_substr((string)$d['title'], 0, 90) . '”']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P);
      return ['ok' => true];
    });
    if (!empty($res['err'])) fail($res['err'], 404);
    out(['ok' => true, 'msg' => $acao === 'publicar' ? 'Matéria publicada.' : 'Matéria recusada.'] + (isset($res['url']) ? ['url' => $res['url']] : []));
  case 'pr_pauta_add':
    $u = me(); $t = p('titulo', 160); $o = mb_substr(trim(strip_tags((string)($_POST['orientacao'] ?? ''))), 0, 3000);
    if ($t === '' && $o === '') fail('Escreva o assunto da pauta.');
    $links = array_values(array_filter(array_map('trim', explode("\n", (string)($_POST['links'] ?? ''))), fn($x) => preg_match('~^https://(www\.)?drpauloreismetabolica\.com\.br/~', $x)));
    $x = ['id' => bin2hex(random_bytes(5)), 'titulo' => $t, 'orientacao' => $o, 'links' => array_slice($links, 0, 12), 'por' => $u['name'], 'de' => 'portal', 'criada' => time(), 'st' => 'fila'];
    locked(function () use ($x) { $P = prdep(); array_unshift($P['pautas'], $x); $P['pautas'] = array_slice($P['pautas'], 0, 120); array_unshift($P['log'], ['t' => time(), 'ag' => 0, 'm' => 'Recebeu a pauta “' . mb_substr($x['titulo'] ?: $x['orientacao'], 0, 80) . '” · entra na frente da fila']); $P['log'] = array_slice($P['log'], 0, 60); wr('prdep', $P); });
    out(['ok' => true]);
  case 'pr_pauta_del':
    me(); $pid = preg_replace('/[^a-z0-9]/', '', p('id', 20));
    locked(function () use ($pid) { $P = prdep(); $P['pautas'] = array_values(array_filter($P['pautas'], fn($x) => !($x['id'] === $pid && ($x['st'] ?? '') !== 'publicada'))); wr('prdep', $P); });
    out(['ok' => true]);
  case 'pr_cfg':
    owner();
    locked(function () { $P = prdep(); $P['cfg']['on'] = p('on', 1) === '1'; $P['cfg']['perDay'] = max(1, min(6, (int)p('perDay', 2))); $P['cfg']['sign'] = p('sign', 120); wr('prdep', $P); });
    out(['ok' => true]);

  /* ---------- Painel ---------- */
  case 'full':
    $u = me();
    $r = locked(function () {
      if (slimAll()) bump();
      $raw = rdRaw('estado'); if ($raw === null) return ['empty' => true];
      $c = rd('caixa'); $v = rd('votos');
      if (($c && (($c['msgs'] ?? []) || ($c['comments'] ?? []) || ($c['drafts'] ?? []))) || $v) {
        $st = json_decode($raw, true); $pb = rd('publico') ?: [];
        if ($c) {
          $st['messages'] = array_slice(array_merge($c['msgs'] ?? [], $st['messages'] ?? []), 0, 1000);
          $st['content']['comments'] = array_slice(array_merge($c['comments'] ?? [], $st['content']['comments'] ?? []), 0, 300);
          if (!empty($c['drafts'])) $st['content']['drafts'] = array_merge($st['content']['drafts'] ?? [], $c['drafts']);
        }
        foreach ($v ?: [] as $pid => $arr) foreach ($arr as $i => $n) {
          $st['content']['pollVotes'][$pid][$i] = ($st['content']['pollVotes'][$pid][$i] ?? 0) + $n;
          $pb['pollVotes'][$pid][$i] = ($pb['pollVotes'][$pid][$i] ?? 0) + $n;
        }
        $fix = function (&$pv) { foreach ($pv as $pid => $arr) { $m = $arr ? max(array_keys($arr)) : -1; $o = []; for ($i = 0; $i <= $m; $i++) $o[] = $arr[$i] ?? 0; $pv[$pid] = $o; } };
        if (isset($st['content']['pollVotes'])) $fix($st['content']['pollVotes']);
        if (isset($pb['pollVotes'])) $fix($pb['pollVotes']);
        wr('estado', $st); wr('publico', $pb); wr('caixa', ['msgs' => [], 'comments' => [], 'drafts' => []]); wr('votos', []); bump();
        $raw = rdRaw('estado');
      }
      return ['raw' => $raw];
    });
    $tail = ',"account":' . json_encode(acct($u), JSON_UNESCAPED_UNICODE) . ',"uploadMax":' . uploadMax() . ',"bigMax":' . BIG_MAX . ',"adstats":' . json_encode((object)(rd('anuncios') ?: [])) . '}';
    if (!empty($r['empty'])) { echo '{"ok":true,"empty":true,"rev":' . rev() . $tail; exit; }
    echo '{"ok":true,"rev":' . rev() . ',"state":' . $r['raw'] . $tail;
    exit;

  case 'save':
    me();
    $st = (string)($_POST['state'] ?? ''); $pub = (string)($_POST['public'] ?? '');
    if (json_decode($st) === null || json_decode($pub) === null) fail('Dados inválidos.');
    $base = (int)($_POST['rev'] ?? -1);
    $map = []; $st = mediaStr($st, $map); $pub = mediaStr($pub, $map);
    $r = locked(function () use ($st, $pub, $base) {
      if ($base !== rev()) return null;
      $S = json_decode($st); if (is_object($S) && draftsArchive($S)) $st = json_encode($S, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
      try { $GLOBALS['ATV_D'] = atvDiff(json_decode((string)(rdRaw('estado') ?? '{}')), $S); } catch (Throwable $e) {}
      wrRaw('estado', $st); wrRaw('publico', $pub); return bump();
    });
    if ($r === null) out(['ok' => false, 'conflict' => true, 'error' => 'Outra pessoa alterou o painel ao mesmo tempo. Recarregando os dados mais recentes.'], 409);
    if (!empty($GLOBALS['ATV_D'])) { $uu = me(false); if ($uu) foreach (array_slice($GLOBALS['ATV_D'], 0, 30) as $x) atvAdd($uu, $x[0], $x[1], $x[2]); }
    out(['ok' => true, 'rev' => $r, 'media' => (object)$map]);

  /* salva só as partes que mudaram (o pacote fica pequeno, mesmo com o portal grande) */
  case 'save_parts':
    me();
    $map = [];
    $parts = json_decode(mediaStr((string)($_POST['parts'] ?? ''), $map)); $pparts = json_decode(mediaStr((string)($_POST['pparts'] ?? '{}'), $map));
    if (!is_object($parts) || !is_object($pparts)) fail('Dados inválidos.');
    $base = (int)($_POST['rev'] ?? -1);
    $r = locked(function () use ($parts, $pparts, $base) {
      if ($base !== rev()) return null;
      $S = json_decode((string)(rdRaw('estado') ?? '{}')); if (!is_object($S)) $S = new stdClass;
      $S0 = json_decode(json_encode($S));
      $S = applyParts($S, $parts); draftsArchive($S);
      try { $GLOBALS['ATV_D'] = atvDiff($S0, $S); } catch (Throwable $e) {}
      wr('estado', $S);
      if (get_object_vars($pparts)) { $P = json_decode((string)(rdRaw('publico') ?? '{}')); if (!is_object($P)) $P = new stdClass; wr('publico', applyParts($P, $pparts)); }
      return bump();
    });
    if ($r === null) out(['ok' => false, 'conflict' => true, 'error' => 'Outra pessoa alterou o painel ao mesmo tempo. Recarregando os dados mais recentes.'], 409);
    if (!empty($GLOBALS['ATV_D'])) { $uu = me(false); if ($uu) foreach (array_slice($GLOBALS['ATV_D'], 0, 30) as $x) atvAdd($uu, $x[0], $x[1], $x[2]); }
    out(['ok' => true, 'rev' => $r, 'media' => (object)$map]);

  /* Resumo do dia: matérias publicadas por departamento, com os títulos (dono e quem tiver a permissão "resumo") */
  case 'resumo_dia':
    $u = me();
    if (($u['role'] ?? '') !== 'owner') {
      $S0 = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $ok = false;
      foreach (($S0['team'] ?? []) as $tm) if (strtolower((string)($tm['user'] ?? '')) === strtolower((string)($u['user'] ?? ''))) $ok = in_array('resumo', (array)($tm['perms'] ?? []), true);
      if (!$ok) fail('Você não tem acesso ao Resumo. Peça ao dono do portal.', 403);
    }
    $tz = new DateTimeZone('America/Sao_Paulo'); $hoje = (new DateTime('now', $tz))->format('Y-m-d');
    $dia = preg_match('/^\d{4}-\d{2}-\d{2}$/', (string)($_POST['d'] ?? '')) ? (string)$_POST['d'] : $hoje; if ($dia > $hoje) $dia = $hoje;
    $ini = (new DateTime($dia, $tz))->getTimestamp(); $fim = $ini + 86400;
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $news = $st['content']['news'] ?? [];
    $DEPS = ['rd' => 'Redação', 'bm' => 'Brasília e Mundo', 'sj' => 'Sertanejo & Rodeio', 'pr' => 'Dr. Paulo Reis', 'dm2' => 'DM2 em foco', 'sb' => 'Saúde & Bem-estar', 'fm' => 'Famosos & TV', 'cul' => 'Agenda Cultural', 'pl' => 'Plantão', 'pub' => 'Matérias publicitárias'];
    $fase = PLANO[0]; foreach (PLANO as $f) if ($dia >= $f[0]) $fase = $f; // meta da fase do plano em vigor naquele dia
    $meta = ['rd' => $fase[2], 'bm' => $fase[3], 'sj' => $fase[4], 'pr' => $fase[5], 'dm2' => $fase[6], 'sb' => $dia >= '2026-12-29' ? $fase[7] : 0, 'fm' => $dia >= '2026-12-30' ? ($fase[8] ?? 0) : 0]; if ($dia < '2026-12-26') { $meta['rd'] += $meta['dm2']; $meta['dm2'] = 0; }
    $G = []; foreach ($DEPS as $k => $nm) $G[$k] = ['nome' => $nm, 'meta' => $meta[$k] ?? null, 'itens' => []]; $primeira = null;
    foreach ($news as $n) {
      $c = (int)($n['created'] ?? 0); if ($primeira === null || ($c > 0 && $c < $primeira)) $primeira = $c;
      if ($c < $ini || $c >= $fim) continue;
      $dep = !empty($n['sponsored']) ? 'pub' : (!empty($n['plantao']) ? 'pl' : (in_array($n['dep'] ?? '', ['pr', 'sj', 'dm2', 'sb', 'fm', 'cul'], true) ? $n['dep'] : ((($n['auto'] ?? '') === 'bm' || ($n['dep'] ?? '') === 'bm' || !empty($n['bm'])) ? 'bm' : (($n['ed'] ?? '') === 'sertanejo' ? 'sj' : 'rd'))));
      $sl = strtr(mb_strtolower((string)($n['title'] ?? ''), 'UTF-8'), ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','é'=>'e','ê'=>'e','í'=>'i','ó'=>'o','ô'=>'o','õ'=>'o','ú'=>'u','ü'=>'u','ç'=>'c']);
      $sl = trim((string)preg_replace('/[^a-z0-9]+/', '-', $sl), '-'); if (strlen($sl) > 70) $sl = rtrim(substr($sl, 0, 70), '-');
      $G[$dep]['itens'][] = ['t' => (string)($n['title'] ?? ''), 'at' => $c, 'ed' => (string)($n['ed'] ?? ''), 'edicao' => gradeEdicao($c), 'url' => 'https://portaltelevisaostudio.com.br/noticia.php?n=' . ($sl ?: 'noticia') . '-' . ($n['id'] ?? '')];
    }
    $tot = 0; $totMeta = 0; $feitoGrade = true;
    foreach ($G as $k => &$g) { usort($g['itens'], fn($a, $b) => $a['at'] <=> $b['at']); $g['n'] = count($g['itens']); $tot += $g['n']; if ($g['meta'] !== null) { $totMeta += $g['meta']; if ($g['n'] < $g['meta']) $feitoGrade = false; } } unset($g);
    $nGrade = 0; foreach (['rd', 'bm', 'sj', 'pr', 'dm2', 'sb', 'fm'] as $k) $nGrade += min($G[$k]['n'], (int)$G[$k]['meta']);
    $fechado = $dia < $hoje || $feitoGrade || gradeHora() >= 23;
    $ult = 0; foreach ($G as $g) foreach ($g['itens'] as $x) $ult = max($ult, $x['at']);
    out(['ok' => true, 'dia' => $dia, 'hoje' => $hoje, 'desde' => $primeira ? (new DateTime('@' . $primeira))->setTimezone($tz)->format('Y-m-d') : $hoje, 'fechado' => $fechado,
      'total' => $tot, 'grade' => $nGrade, 'metaGrade' => $totMeta, 'ultima' => $ult, 'deps' => $G]);

  case 'dash2':
    owner();
    $per = (int)($_POST['p'] ?? 30); if (!in_array($per, [1, 7, 30, 90], true)) $per = 30;
    $tz = new DateTimeZone('America/Sao_Paulo'); $today = new DateTime('today', $tz); $cur = []; $prev = [];
    for ($i = $per - 1; $i >= 0; $i--) $cur[] = (clone $today)->modify("-$i days")->format('Y-m-d');
    for ($i = 2 * $per - 1; $i >= $per; $i--) $prev[] = (clone $today)->modify("-$i days")->format('Y-m-d');
    $C = dashAgg($cur); $P = dashAgg($prev); $PB = rd('publico') ?: []; $tit = [];
    foreach (($PB['news'] ?? []) as $n) if (isset($C['nw'][$n['id'] ?? ''])) $tit[$n['id']] = ['t' => $n['title'] ?? '', 'ed' => $n['ed'] ?? ''];
    $edv = []; foreach ($C['nw'] as $id => $v) if (isset($tit[$id])) { $e = $tit[$id]['ed'] ?: 'outros'; $edv[$e] = ($edv[$e] ?? 0) + $v; } arsort($edv);
    $nw = []; foreach ($C['nw'] as $id => $v) if (isset($tit[$id])) $nw[] = ['id' => $id, 'title' => $tit[$id]['t'], 'ed' => $tit[$id]['ed'], 'v' => $v];
    unset($P['serie_full']);
    $prevLite = array_intersect_key($P, array_flip(['pv', 'uv', 'v2uv', 'v2pv', 'single', 'tm', 'tmn', 'cv', 'serie']));
    out(['ok' => true, 'p' => $per, 'ini' => $cur[0], 'cur' => array_merge($C, ['nw' => $nw, 'edv' => $edv]), 'prev' => $prevLite, 'cvDesde' => '2026-12-27']);

  /* grade de publicação de hoje, por departamento (faixa "Meta de hoje" no painel) */
  case 'grade_info':
    me();
    $tz = new DateTimeZone('America/Sao_Paulo'); $AU = autoCfg();
    $feitas = ['rd' => autoToday($AU, 'rd'), 'bm' => autoToday($AU, 'bm'), 'sj' => sjToday(sjdep()), 'pr' => prToday(prdep()), 'dm2' => dm2Today(dm2dep()), 'sb' => sbToday(sbdep()), 'fm' => fmToday(fmdep())];
    $hoje = (new DateTime('now', $tz))->format('Y-m-d'); $eHoje = fn($t) => (new DateTime('@' . (int)$t))->setTimezone($tz)->format('Y-m-d') === $hoje;
    $itens = []; // o que já ocupa os horários de hoje, em ordem: no ar, agendada, em revisão ou esperando o dono
    foreach (['rd', 'bm'] as $dep) { $L = []; foreach (array_reverse($AU['pub']) as $x) if (($x['dep'] ?? '') === $dep && empty($x['pl']) && $eHoje($x['at'])) $L[] = ['t' => $x['title'] ?? '', 'st' => 'noar', 'at' => (int)$x['at']]; $itens[$dep] = $L; }
    foreach (['sj' => sjdep(), 'dm2' => dm2dep(), 'pr' => prdep(), 'sb' => sbdep(), 'fm' => fmdep()] as $dep => $P) { $L = [];
      foreach (array_reverse($P['pub'] ?? []) as $x) { if (!$eHoje($x['at'] ?? 0)) continue;
        $s = !empty($x['adm']) ? 'revisao' : (!empty($x['espera']) || !empty($x['fila']) ? 'espera' : (!empty($x['agendada']) ? 'agendada' : 'noar'));
        $L[] = ['t' => $x['title'] ?? '', 'st' => $s, 'at' => (int)($x['noAr'] ?? $x['at']), 'slot' => (int)($x['agendada'] ?? $x['slot'] ?? 0)]; }
      $itens[$dep] = $L; }
    // previsão da Redação e de Brasília: quais rascunhos da fila saem nos próximos horários (a mais recente primeiro, como a publicação automática)
    $prev = ['rd' => [], 'bm' => []];
    $st = json_decode((string)(rdRaw('estado') ?? 'null'), true) ?: []; $cx = rd('caixa') ?: []; $gate = admGate();
    $pool = array_merge($cx['drafts'] ?? [], $st['content']['drafts'] ?? []); usort($pool, fn($a, $b) => ((int)($b['created'] ?? 0)) <=> ((int)($a['created'] ?? 0)));
    foreach (['rd', 'bm'] as $dep) {
      $cf = $AU['cfg'][$dep] ?? []; if (empty($cf['on'])) continue;
      $hs = gradeHoras($dep); $livres = array_slice($hs, $feitas[$dep]); $k = 0;
      foreach ($pool as $d) { if ($k >= count($livres)) break;
        if ((($d['dep'] ?? '') === 'bm') !== ($dep === 'bm') || in_array($d['dep'] ?? '', ['pr', 'sj'], true) || !empty($d['plantao'])) continue;
        if (((int)($d['created'] ?? 0) < time() - 24 * 3600) && empty($d['lib'])) continue;
        if (!isset(AUTO_EDS[$d['ed'] ?? '']) || !empty($d['admNo']) || ($gate && admPrecisa($d) && empty($d['admOk']))) continue;
        if (in_array($d['ext'] ?? $d['id'] ?? '', $AU['done'], true) || (autoSens($d) && empty($d['libSens']))) continue;
        $prev[$dep][] = ['id' => (string)($d['id'] ?? ''), 'h' => $livres[$k]]; $k++; }
    }
    $G = []; foreach (GRADE_BASE as $dep => $_) $G[$dep] = ['meta' => gradeQuota($dep), 'horas' => gradeHoras($dep), 'feitas' => $feitas[$dep], 'itens' => $itens[$dep] ?? [], 'prev' => $prev[$dep] ?? [], 'auto' => in_array($dep, ['rd', 'bm'], true) ? !empty($AU['cfg'][$dep]['on']) : true];
    $amanha = (new DateTime('tomorrow', $tz))->format('Y-m-d'); $G['dm2']['pautas'] = array_values(array_map(fn($x) => ['t' => $x['titulo'] ?? '', 'dia' => $x['dia'] ?? ''], array_filter(rd('dm2pautas') ?: [], fn($x) => ($x['st'] ?? '') === 'fila' && ($x['dia'] ?? '') >= $hoje)));
    out(['ok' => true, 'agora' => (new DateTime('now', $tz))->format('c'), 'ts' => time(), 'hora' => gradeHora(), 'amanha' => $amanha, 'grade' => $G, 'edicoes' => GRADE_EDICOES]);
  case 'fila_descartadas':
    me();
    $ar = json_decode((string)(rdRaw('rascunhos-arquivo') ?? '[]'), true); if (!is_array($ar)) $ar = []; $lim = time() - 7 * 86400; $L = [];
    foreach ($ar as $x) if (($x['motivo'] ?? '') === 'descartada' && (int)($x['arquivado'] ?? 0) >= $lim) $L[] = ['id' => $x['item']['id'] ?? '', 'title' => $x['item']['title'] ?? '', 'ed' => $x['item']['ed'] ?? '', 'dep' => $x['item']['dep'] ?? '', 'created' => (int)($x['item']['created'] ?? 0), 'descartada' => (int)$x['arquivado']];
    out(['ok' => true, 'itens' => array_slice($L, 0, 200)]);

  /* rascunhos arquivados (mais de 15 dias): consulta e devolve para a fila */
  case 'drafts_archive':
    me();
    $ar = rd('rascunhos-arquivo') ?: [];
    out(['ok' => true, 'itens' => array_map(fn($x) => ['col' => $x['col'] ?? '', 'arquivado' => $x['arquivado'] ?? 0, 'id' => $x['item']['id'] ?? '', 'title' => $x['item']['title'] ?? ($x['item']['snap']['title'] ?? '')], array_slice($ar, 0, 300))]);
  case 'draft_unarchive':
    me(); $id = preg_replace('/[^A-Za-z0-9_-]/', '', p('id', 40)); if ($id === '') fail('Rascunho inválido.');
    $r = locked(function () use ($id) {
      $ar = json_decode((string)(rdRaw('rascunhos-arquivo') ?? '[]')); if (!is_array($ar)) return null; $hit = null;
      foreach ($ar as $i => $x) if (($x->item->id ?? '') === $id) { $hit = $x; array_splice($ar, $i, 1); break; }
      if (!$hit) return null;
      $S = json_decode((string)(rdRaw('estado') ?? '{}')); if (!is_object($S)) return null;
      if (!isset($S->content) || !is_object($S->content)) $S->content = new stdClass;
      $it = $hit->item; $col = (string)$hit->col; if ($col === 'drafts') { $it->created = time(); if (($hit->motivo ?? '') === 'descartada') $it->recuperada = 1; }
      $S->content->$col = array_merge([$it], (array)($S->content->$col ?? []));
      wr('estado', $S); wr('rascunhos-arquivo', $ar); return bump();
    });
    if ($r === null) fail('Rascunho não encontrado no arquivo.');
    out(['ok' => true, 'rev' => $r]);

  case 'adreset':
    me(); wr('anuncios', []); out(['ok' => true]);


  case 'upload_chunk':
    me();
    $id = (string)($_POST['id'] ?? ''); $idx = (int)($_POST['index'] ?? -1); $cnt = (int)($_POST['count'] ?? 0);
    if (!preg_match('/^[a-f0-9]{32}$/', $id) || $cnt < 1 || $cnt > BIG_MAX / 1048576 + 1 || $idx < 0 || $idx >= $cnt) fail('Envio inválido.');
    $f = $_FILES['chunk'] ?? null;
    if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK || $f['size'] > 2 * 1048576) fail('Uma parte do arquivo não chegou. Tente de novo.');
    $dir = "$D/partes/$id";
    if (!is_dir($dir)) { @mkdir($dir, 0755, true); @file_put_contents("$dir/count", (string)$cnt); }
    if (!move_uploaded_file($f['tmp_name'], "$dir/$idx.part")) fail('Não foi possível salvar uma parte do arquivo. Verifique o espaço e a permissão da pasta "dados".', 500);
    out(['ok' => true]);

  case 'upload_finish':
    me();
    $id = (string)($_POST['id'] ?? '');
    if (!preg_match('/^[a-f0-9]{32}$/', $id)) fail('Envio inválido.');
    $dir = "$D/partes/$id"; $cnt = (int)@file_get_contents("$dir/count");
    $clean = function () use ($dir) { foreach (glob("$dir/*") ?: [] as $x) @unlink($x); @rmdir($dir); };
    if ($cnt < 1) fail('Envio não encontrado. Tente de novo.');
    for ($i = 0; $i < $cnt; $i++) if (!is_file("$dir/$i.part")) { $clean(); fail('Faltou uma parte do arquivo. Envie de novo.'); }
    $tmp = "$dir/junto.bin"; $out = fopen($tmp, 'wb'); $tot = 0;
    for ($i = 0; $i < $cnt; $i++) { $in = fopen("$dir/$i.part", 'rb'); $tot += stream_copy_to_stream($in, $out); fclose($in); @unlink("$dir/$i.part"); if ($tot > BIG_MAX) { fclose($out); $clean(); fail('Arquivo maior que o limite de ' . round(BIG_MAX / 1073741824, 1) . ' GB.'); } }
    fclose($out);
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($tmp) ?: '';
    $ext = IMG[$mime] ?? VID[$mime] ?? null;
    if (!$ext) { $clean(); fail('Formato não aceito. Envie JPG, PNG, WEBP, GIF, MP4, MOV ou WEBM.'); }
    $sub = date('Y-m'); if (!is_dir("$UP/$sub")) { @mkdir("$UP/$sub", 0755, true); @file_put_contents("$UP/$sub/index.html", ''); }
    $name = bin2hex(random_bytes(10)) . '.' . $ext;
    if (!@rename($tmp, "$UP/$sub/$name")) { $clean(); fail('Não foi possível salvar o arquivo. Verifique o espaço e a permissão da pasta "uploads".', 500); }
    @chmod("$UP/$sub/$name", 0644); $clean();
    foreach (glob("$D/partes/*", GLOB_ONLYDIR) ?: [] as $old) if (filemtime($old) < time() - 86400) { foreach (glob("$old/*") ?: [] as $x) @unlink($x); @rmdir($old); }
    out(['ok' => true, 'path' => "uploads/$sub/$name", 'kind' => isset(IMG[$mime]) ? 'image' : 'video']);

  case 'upload':
    me();
    $f = $_FILES['file'] ?? null;
    if (!$f || ($f['error'] ?? 1) !== UPLOAD_ERR_OK) {
      $e = (int)($f['error'] ?? 4);
      fail($e === UPLOAD_ERR_INI_SIZE || $e === UPLOAD_ERR_FORM_SIZE ? 'Arquivo maior que o limite do servidor (' . round(uploadMax() / 1048576) . ' MB). Para vídeos longos, use um link do YouTube.' : 'O arquivo não chegou. Tente de novo.');
    }
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']) ?: '';
    $ext = IMG[$mime] ?? VID[$mime] ?? null;
    if (!$ext) fail('Formato não aceito. Envie JPG, PNG, WEBP, GIF, MP4, MOV ou WEBM.');
    $sub = date('Y-m'); if (!is_dir("$UP/$sub")) { @mkdir("$UP/$sub", 0755, true); @file_put_contents("$UP/$sub/index.html", ''); }
    $name = bin2hex(random_bytes(10)) . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], "$UP/$sub/$name")) fail('Não foi possível salvar o arquivo. Verifique a permissão da pasta "uploads".', 500);
    @chmod("$UP/$sub/$name", 0644);
    out(['ok' => true, 'path' => "uploads/$sub/$name", 'kind' => isset(IMG[$mime]) ? 'image' : 'video']);

  default:
    fail('Ação desconhecida.', 404);
}
