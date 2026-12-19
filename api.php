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

function out(array $a, int $code = 200): never { http_response_code($code); echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }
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
function wrRaw(string $n, string $json): void {
  global $D; $f = "$D/$n.php"; $t = "$D/.tmp-" . bin2hex(random_bytes(6)) . '.php';
  if (file_put_contents($t, HEAD . $json) === false) fail('Não foi possível gravar no servidor. Verifique a permissão da pasta "dados".', 500);
  rename($t, $f);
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

if ($_SERVER['REQUEST_METHOD'] === 'POST' && empty($_POST) && empty($_FILES) && (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 && stripos((string)($_SERVER['CONTENT_TYPE'] ?? ''), 'json') === false)
  fail('O envio passou do limite do servidor (' . round(uploadMax() / 1048576) . ' MB).', 413);
$a = (string)($_GET['a'] ?? $_POST['a'] ?? '');
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($a !== 'ping' && $a !== 'pub' && !$post) fail('Método não permitido.', 405);

switch ($a) {
  /* ---------- Público ---------- */
  case 'ping':
    out(['ok' => true, 'php' => PHP_VERSION, 'setup' => !users(), 'uploadMax' => uploadMax(), 'bigMax' => BIG_MAX, 'write' => is_writable($D) && is_writable($UP)]);

  case 'pub':
    $raw = rdRaw('publico');
    if ($raw === null) out(['ok' => true, 'empty' => true]);
    $votes = rd('votos') ?: [];
    echo '{"ok":true,"rev":' . rev() . ',"votes":' . json_encode((object)$votes) . ',"content":' . $raw . '}';
    exit;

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
          $st[$id][$pl]['v'] = ($st[$id][$pl]['v'] ?? 0) + min(50, max(0, (int)($o['v'] ?? 0)));
          $st[$id][$pl]['c'] = ($st[$id][$pl]['c'] ?? 0) + min(50, max(0, (int)($o['c'] ?? 0)));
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
        $title = $tx($d['title'] ?? '', 140); $body = mb_substr(trim(strip_tags((string)($d['body'] ?? ''))), 0, 15000);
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

  /* ---------- Painel ---------- */
  case 'full':
    $u = me();
    $r = locked(function () {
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
    $r = locked(function () use ($st, $pub, $base) {
      if ($base !== rev()) return null;
      wrRaw('estado', $st); wrRaw('publico', $pub); return bump();
    });
    if ($r === null) out(['ok' => false, 'conflict' => true, 'error' => 'Outra pessoa alterou o painel ao mesmo tempo. Recarregando os dados mais recentes.'], 409);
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
