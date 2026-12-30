<?php
/* =========================================================
   TELEVISÃO STUDIO — base das páginas para o Google
   Lê o conteúdo público do portal (o mesmo que o site mostra)
   e gera páginas de notícia com endereço próprio.
   ========================================================= */
declare(strict_types=1);
if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === 'seo-base.php') { http_response_code(404); exit; }

$D = is_dir(dirname(__DIR__) . '/dados') ? dirname(__DIR__) . '/dados' : __DIR__ . '/dados';

function tvs_pub(): array {
  global $D; static $c = null;
  if ($c !== null) return $c;
  $f = "$D/publico.php";
  if (!is_file($f)) return $c = [];
  $s = (string)file_get_contents($f); $p = strpos($s, "\n");
  $j = $p === false ? null : json_decode(substr($s, $p + 1), true);
  return $c = is_array($j) ? $j : [];
}
function tvs_settings(): array { $p = tvs_pub(); return is_array($p['settings'] ?? null) ? $p['settings'] : []; }
function tvs_portal_on(): bool { return (tvs_settings()['portalOn'] ?? false) === true; }
function tvs_site(): string { $h = $_SERVER['HTTP_HOST'] ?? 'portaltelevisaostudio.com.br'; $h = preg_replace('/[^a-z0-9.\-:]/i', '', $h); $h = preg_replace('/^www\./i', '', $h); return 'https://' . $h; } // sem www: um endereço só para o Google
function tvs_name(): string { $s = tvs_settings(); return trim((string)($s['siteName'] ?? '')) ?: 'Televisão Studio'; }
function h(?string $s): string { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

/* notícias publicadas, da mais nova para a mais antiga (sem matérias pagas fora do ar) */
function tvs_news(): array {
  if (!tvs_portal_on()) return [];
  $l = array_values(array_filter(tvs_pub()['news'] ?? [], fn($n) => is_array($n) && !empty($n['id']) && trim((string)($n['title'] ?? '')) !== ''));
  usort($l, fn($a, $b) => (int)($b['created'] ?? 0) <=> (int)($a['created'] ?? 0));
  return $l;
}
function tvs_slug(string $t): string {
  $t = mb_strtolower($t, 'UTF-8');
  $t = strtr($t, ['á'=>'a','à'=>'a','â'=>'a','ã'=>'a','ä'=>'a','é'=>'e','è'=>'e','ê'=>'e','ë'=>'e','í'=>'i','ì'=>'i','î'=>'i','ï'=>'i','ó'=>'o','ò'=>'o','ô'=>'o','õ'=>'o','ö'=>'o','ú'=>'u','ù'=>'u','û'=>'u','ü'=>'u','ç'=>'c','ñ'=>'n']);
  $t = trim(preg_replace('/[^a-z0-9]+/', '-', $t), '-');
  if (strlen($t) > 70) $t = rtrim(substr($t, 0, 70), '-');
  return $t ?: 'noticia';
}
function tvs_news_path(array $n): string { return '/noticia.php?n=' . tvs_slug((string)$n['title']) . '-' . $n['id']; }
function tvs_news_url(array $n): string { return tvs_site() . tvs_news_path($n); }
function tvs_find(string $q): ?array {
  $id = preg_replace('/^.*-/', '', $q);
  foreach (tvs_news() as $n) if ((string)$n['id'] === $id) return $n;
  return null;
}
const TVS_EDS = ['cidade' => 'Cidade', 'politica' => 'Política', 'economia' => 'Economia', 'esportes' => 'Esportes', 'entretenimento' => 'Entretenimento', 'sertanejo' => 'Sertanejo', 'saude' => 'Saúde', 'internacional' => 'Internacional', 'horoscopo' => 'Horóscopo'];
function tvs_ed(?string $k): string { return TVS_EDS[$k ?? ''] ?? 'Notícias'; }

/* imagem da notícia: foto enviada; senão a imagem da arte do story; senão a marca */
/** a foto de dentro de uma arte (embutida ou já guardada como arquivo em uploads/m/) */
function tvs_raster_of(string $f): ?array {
  if (preg_match('#^data:image/(jpeg|png|webp);base64,(.+)$#s', $f, $m)) return [$m[1], $m[2]];
  $svg = '';
  if (str_starts_with($f, 'data:image/svg+xml;base64,')) $svg = base64_decode(substr($f, 26)) ?: '';
  elseif (preg_match('#^uploads/m/[a-f0-9]{32}\.(svg|jpg|png|webp)$#', $f, $m)) {
    $path = __DIR__ . '/' . $f; if (!is_file($path)) return null;
    if ($m[1] !== 'svg') return [$m[1] === 'jpg' ? 'jpeg' : $m[1], base64_encode((string)file_get_contents($path))];
    $svg = (string)file_get_contents($path);
  }
  if ($svg !== '' && preg_match_all('#data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)#', $svg, $mm, PREG_SET_ORDER)) {
    usort($mm, fn($a, $b) => strlen($b[2]) <=> strlen($a[2])); // a maior imagem da arte é a foto (a menor é o logo)
    if (strlen($mm[0][2]) > 60000) return [$mm[0][1], $mm[0][2]];
  }
  return null;
}
function tvs_story_raster(string $newsId): ?array {
  foreach (tvs_pub()['stories'] ?? [] as $s) {
    if (($s['newsId'] ?? '') !== $newsId) continue;
    $r = tvs_raster_of((string)($s['file'] ?? '')); if ($r) return $r;
  }
  foreach (tvs_pub()['news'] ?? [] as $n) if ((string)($n['id'] ?? '') === $newsId) return tvs_raster_of((string)($n['file'] ?? ''));
  return null;
}
/** JPG 1200×675 já pronto da matéria (gerado pelo portal ou pela equipe de imagens) */
function tvs_og_file(string $id): string {
  $id = preg_replace('/[^a-f0-9]/', '', $id); if ($id === '') return '';
  $g = glob(__DIR__ . "/uploads/og/$id-*.jpg") ?: []; return $g ? 'uploads/og/' . basename($g[0]) : '';
}
function tvs_news_img(array $n): string {
  $f = (string)($n['file'] ?? '');
  // foto/capa original grande o bastante (ex.: capa do post do blog do Dr. Paulo Reis): usa direto, sem nada por cima
  $big = tvs_big_photo($n); if ($big !== '') return tvs_site() . '/' . $big;
  $og = tvs_og_file((string)($n['id'] ?? '')); if ($og !== '') return tvs_site() . '/' . $og;
  // senão: JPG 1200×675 gerado pelo portal (com a foto da arte, quando houver)
  if (function_exists('imagettftext') && function_exists('imagejpeg')) return tvs_site() . '/imagem.php?n=' . rawurlencode((string)$n['id']);
  if (($n['fileKind'] ?? '') === 'image' && str_starts_with($f, 'uploads/') && !str_ends_with($f, '.svg')) return tvs_site() . '/' . $f;
  if (tvs_story_raster((string)$n['id'])) return tvs_site() . '/imagem.php?n=' . rawurlencode((string)$n['id']) . '&foto=1';
  return tvs_site() . '/compartilhar.jpg';
}
/** arquivo de imagem da própria matéria com pelo menos 1200 px de largura (JPG/PNG/WebP), ou '' */
function tvs_big_photo(array $n): string {
  $f = (string)($n['file'] ?? '');
  if (($n['fileKind'] ?? '') !== 'image' || !preg_match('~^uploads/[\w/.-]+\.(jpe?g|png|webp)$~i', $f)) return '';
  $sz = @getimagesize(__DIR__ . '/' . $f); return ($sz && $sz[0] >= 1200) ? $f : '';
}
/** foto (binário) da matéria: arquivo enviado, foto dentro da arte ou do story */
function tvs_news_photo(array $n): ?string {
  $f = (string)($n['file'] ?? '');
  if (($n['fileKind'] ?? '') === 'image' && preg_match('~^uploads/[\w/.-]+\.(jpe?g|png|webp)$~i', $f) && is_file(__DIR__ . '/' . $f)) return (string)file_get_contents(__DIR__ . '/' . $f);
  $r = tvs_story_raster((string)($n['id'] ?? ''));
  return $r ? (base64_decode($r[1], true) ?: null) : null;
}
/** monta (uma vez) o JPG 1200×675 da matéria e devolve o caminho do arquivo em cache */
function tvs_og_jpg(array $n): string {
  if (!function_exists('imagettftext') || !function_exists('imagejpeg')) return '';
  $id = preg_replace('/[^a-f0-9]/', '', (string)($n['id'] ?? '')); if ($id === '') return '';
  $dir = __DIR__ . '/uploads/og'; if (!is_dir($dir)) { @mkdir($dir, 0755, true); @file_put_contents("$dir/index.html", ''); }
  $out = "$dir/$id-" . substr(md5((string)($n['title'] ?? '') . '|' . ($n['file'] ?? '') . '|v3'), 0, 8) . '.jpg';
  if (is_file($out)) return $out;
  $W = 1200; $H = 675; $im = imagecreatetruecolor($W, $H); if (!$im) return '';
  $fb = __DIR__ . '/fonts/Inter-ExtraBold.otf'; $fm = __DIR__ . '/fonts/Inter-SemiBold.otf';
  if (!is_file($fb) || !is_file($fm)) return '';
  $c = fn($r, $g, $b, $a = 0) => imagecolorallocatealpha($im, $r, $g, $b, $a);
  // fundo: foto (cortada para 16:9) ou degradê da marca
  $photo = tvs_news_photo($n); $hasPhoto = false;
  if ($photo && ($src = @imagecreatefromstring($photo))) {
    $sw = imagesx($src); $sh = imagesy($src); $r = max($W / $sw, $H / $sh); $cw = (int)round($W / $r); $ch = (int)round($H / $r);
    imagecopyresampled($im, $src, 0, 0, (int)(($sw - $cw) / 2), (int)(($sh - $ch) / 2), $W, $H, $cw, $ch); imagedestroy($src); $hasPhoto = true;
    for ($y = 0; $y < $H; $y++) { $t = $y / $H; $a = (int)max(0, 127 - (int)(127 * min(1, 0.15 + $t * 1.1))); imageline($im, 0, $y, $W, $y, $c(8, 6, 5, $a)); }
  } else {
    for ($y = 0; $y < $H; $y++) for ($x = 0; $x < $W; $x += 4) { $t = ($x / $W + $y / $H) / 2; $r = (int)(34 - 28 * $t); $g = (int)(19 - 15 * $t); $b = (int)(8 - 5 * $t); imagefilledrectangle($im, $x, $y, $x + 3, $y, $c(max(0, $r), max(0, $g), max(0, $b))); }
    for ($i = 0; $i < 40; $i++) imagefilledellipse($im, (int)($W * .92), 0, 1300 - $i * 30, 1300 - $i * 30, $c(255, 122, 0, 126 - (int)($i * 0.32)));
  }
  imagefilledrectangle($im, 0, $H - 14, $W, $H, $c(255, 122, 0));
  // selo da editoria
  $tag = mb_strtoupper(!empty($n['sponsored']) ? 'Publicidade' : tvs_ed($n['ed'] ?? null));
  $bb = imagettfbbox(22, 0, $fb, $tag); $tw = $bb[2] - $bb[0] + 44;
  imagefilledrectangle($im, 64 + 26, 60, 64 + $tw - 26, 112, $c(255, 122, 0)); imagefilledellipse($im, 64 + 26, 86, 52, 52, $c(255, 122, 0)); imagefilledellipse($im, 64 + $tw - 26, 86, 52, 52, $c(255, 122, 0));
  imagettftext($im, 22, 0, 64 + 22, 95, $c(22, 7, 0), $fb, $tag);
  // título (até 4 linhas)
  $title = trim((string)($n['title'] ?? '')); $size = mb_strlen($title) > 80 ? 46 : 54; $maxW = $W - 128; $lines = []; $l = '';
  foreach (preg_split('/\s+/u', $title) as $w) { $try = trim("$l $w"); $b2 = imagettfbbox($size, 0, $fb, $try); if ($b2[2] - $b2[0] > $maxW && $l !== '') { $lines[] = $l; $l = $w; } else $l = $try; }
  if ($l !== '') $lines[] = $l;
  if (count($lines) > 4) { $lines = array_slice($lines, 0, 4); $lines[3] = rtrim($lines[3], ' ,.;:') . '…'; }
  $lh = (int)($size * 1.36); $y0 = $H - 110 - (count($lines) - 1) * $lh;
  foreach ($lines as $i => $t) { imagettftext($im, $size, 0, 66, $y0 + $i * $lh + 3, $c(0, 0, 0, 60), $fb, $t); imagettftext($im, $size, 0, 64, $y0 + $i * $lh, $c(255, 255, 255), $fb, $t); }
  imagettftext($im, 20, 0, 64, $H - 44, $c(255, 179, 0), $fm, 'TELEVISÃO STUDIO · portaltelevisaostudio.com.br');
  imageinterlace($im, true);
  $ok = imagejpeg($im, $out, 84); imagedestroy($im);
  if (!$ok) return '';
  foreach (glob("$dir/$id-*.jpg") ?: [] as $old) if ($old !== $out) @unlink($old);
  return $out;
}
function tvs_desc(array $n): string {
  $d = trim((string)($n['description'] ?? ''));
  if ($d === '') $d = trim(preg_split('/\n+/', (string)($n['body'] ?? ''))[0] ?? '');
  return mb_strlen($d) > 160 ? rtrim(mb_substr($d, 0, 157)) . '…' : $d;
}
function tvs_linkify(string $t): string {
  $t = h($t);
  return preg_replace_callback('#https?://[^\s<)\];,]+#', function ($m) {
    $u = rtrim($m[0], '.:'); $rest = substr($m[0], strlen($u));
    $own = preg_match('~^https://(www\.)?drpauloreismetabolica\.com\.br/~', html_entity_decode($u)); // site parceiro: link normal (ajuda o Google a ligar os dois sites)
    return '<a href="' . $u . '" rel="' . ($own ? 'noopener' : 'nofollow noopener') . '" target="_blank">' . $u . '</a>' . $rest;
  }, $t);
}
function tvs_date(int $t): string { $d = new DateTime('@' . $t); $d->setTimezone(new DateTimeZone('America/Sao_Paulo')); return $d->format('d/m/Y \à\s H:i'); }
function tvs_edicao(int $t): string { $h = (int)(new DateTime('@' . $t))->setTimezone(new DateTimeZone('America/Sao_Paulo'))->format('G'); return $h < 10 ? 'Edição da Manhã' : ($h < 14 ? 'Edição do Meio-dia' : ($h < 18 ? 'Edição da Tarde' : 'Edição da Noite')); }
function tvs_iso(int $t): string { $d = new DateTime('@' . $t); $d->setTimezone(new DateTimeZone('America/Sao_Paulo')); return $d->format('c'); }

/* moldura das páginas (mesmo visual do portal) */
function tvs_head(string $title, string $desc, string $canon, string $img, string $type = 'website', string $extra = '', bool $index = true): void {
  $name = tvs_name();
  if (preg_match('/^www\./i', (string)($_SERVER['HTTP_HOST'] ?? ''))) { header('Location: ' . tvs_site() . ($_SERVER['REQUEST_URI'] ?? '/'), true, 301); exit; } // www leva ao endereço sem www
  header('Content-Type: text/html; charset=utf-8');
  header('Cache-Control: public, max-age=300');
  header("Content-Security-Policy: frame-ancestors 'self'");
  echo '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><script>(function(){try{if(!/^https?:$/.test(location.protocol))return;var h=location.hostname.toLowerCase().replace(/^www\./,\'\');if(/(^|\.)claude\.ai$|(^|\.)claudeusercontent\.com$|^localhost$|^127\.0\.0\.1$|^\[::1\]$/.test(h))return;var ok=[\'portaltelevisaostudio.com.br\',\'televisaostudio.com.br\'];if(ok.indexOf(h)<0){location.replace(\'https://portaltelevisaostudio.com.br\'+location.pathname+location.search+location.hash);return}if(window.top!==window.self){try{var t=window.top.location.hostname.toLowerCase().replace(/^www\./,\'\');if(ok.indexOf(t)<0)throw 0}catch(e){try{window.top.location.replace(location.href)}catch(x){}document.addEventListener(\'DOMContentLoaded\',function(){document.body.innerHTML=\'<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#000;color:#fff;font:600 16px system-ui;text-align:center;padding:20px"><a href="https://portaltelevisaostudio.com.br\'+location.pathname+\'" target="_top" style="color:#ffb300">Abra este conteúdo no site oficial da Televisão Studio</a></div>\'})}}}catch(e){}})();</script><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>', h($title), '</title><meta name="description" content="', h($desc), '">',
    '<link rel="canonical" href="', h($canon), '">',
    '<meta name="robots" content="', $index ? 'index,follow,max-image-preview:large,max-snippet:-1' : 'noindex,follow', '">',
    '<meta property="og:site_name" content="', h($name), '"><meta property="og:locale" content="pt_BR"><meta property="og:type" content="', h($type), '">',
    '<meta property="og:title" content="', h($title), '"><meta property="og:description" content="', h($desc), '"><meta property="og:url" content="', h($canon), '">',
    '<meta property="og:image" content="', h($img), '">', (str_contains($img, '/uploads/og/') || (str_contains($img, '/imagem.php') && !str_contains($img, 'foto=1')) ? '<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="675">' : ''), '<meta name="twitter:card" content="summary_large_image">',
    '<link rel="icon" href="/logo.png"><meta name="theme-color" content="#0e0e10"><link rel="alternate" type="application/rss+xml" title="', h($name), ' — últimas notícias" href="/feed.php">', $extra,
    '<style>
:root{--o1:#ffb300;--o2:#ff7a00;--o3:#ff3d00;--bg:#0b0b0d;--card:#151518;--line:#26262b;--tx:#f4f4f5;--mu:#a1a1aa}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
a{color:var(--o1)}a:hover{color:#ffd166}
.top{position:sticky;top:0;z-index:5;background:rgba(11,11,13,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.top .in{max-width:1080px;margin:0 auto;padding:10px 18px;display:flex;align-items:center;gap:14px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#fff;font-weight:800;letter-spacing:.02em}.brand img{width:40px;height:40px}
.brand small{display:block;font-weight:500;font-size:11px;letter-spacing:.3em;color:var(--mu);text-transform:uppercase;line-height:1}
.nav{margin-left:auto;display:flex;gap:2px;flex-wrap:nowrap;white-space:nowrap}.nav a{color:#e4e4e7;text-decoration:none;font-weight:600;font-size:14px;padding:8px 12px;border-radius:99px}
@media (max-width:480px){.top .in{gap:8px;padding:10px 12px}.brand{gap:8px}.brand img{width:34px;height:34px}.brand small{font-size:9px;letter-spacing:.22em}.nav a{font-size:13px;padding:7px 8px}}
.nav a:hover,.nav a.on{background:linear-gradient(90deg,var(--o1),var(--o3));color:#140600}
.wrap{max-width:760px;margin:0 auto;padding:26px 18px 40px}
.ed{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#140600;background:linear-gradient(90deg,var(--o1),var(--o3));padding:4px 10px;border-radius:99px}
.when{color:var(--mu);font-size:14px;margin-left:8px}
.ult410{margin:18px 0;padding-left:18px;line-height:1.5}.ult410 li{margin:8px 0}.ult410 a{color:#fff}
.edicao{display:inline-block;margin-left:8px;padding:1px 9px;border-radius:99px;border:1px solid rgba(255,122,0,.5);color:#ffb300;font-size:12px;font-weight:700}
h1{font-size:clamp(26px,5vw,38px);line-height:1.2;margin:14px 0 10px;letter-spacing:-.01em}
.lead{font-size:19px;color:#d4d4d8;margin:0 0 14px}
.by{color:var(--mu);font-size:14px;margin:0 0 18px}
.hero{display:block;width:100%;height:auto;max-height:80vh;border-radius:16px;margin:6px 0 22px;border:1px solid var(--line);object-fit:contain;background:#000}
.body p{margin:0 0 16px}.body p.src{font-size:14px;color:var(--mu);border-top:1px solid var(--line);padding-top:12px;margin-top:22px}.body p.note{font-size:13px;color:var(--mu)}
.share{display:flex;gap:10px;flex-wrap:wrap;margin:24px 0}.btn{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:99px;font-weight:700;font-size:15px;text-decoration:none;border:1px solid var(--line);color:#fff;background:var(--card);cursor:pointer}
.btn.p{border:0;color:#140600;background:linear-gradient(90deg,var(--o1),var(--o3))}
.more h2{font-size:20px;margin:34px 0 12px}.list{list-style:none;margin:0;padding:0}.list li{border-bottom:1px solid var(--line)}
.list a{display:block;padding:14px 0;color:#fff;text-decoration:none;font-weight:650}.list a span{display:block;color:var(--mu);font-size:13px;font-weight:500}.list a:hover{color:var(--o1)}
.pg{display:flex;gap:10px;margin:22px 0}
footer{border-top:1px solid var(--line);color:var(--mu);font-size:13px;text-align:center;padding:24px 18px 40px}
.inst h2{font-size:22px;margin:30px 0 10px}.inst p{margin:0 0 14px}.il{margin:0 0 16px;padding-left:20px}.il li{margin:0 0 10px}.ct{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:26px 0}.ct p{margin:4px 0}
</style></head><body>',
    '<header class="top"><div class="in"><a class="brand" href="/"><img src="/logo.png" alt="" width="40" height="40"><span><small>Televisão</small>Studio</span></a>',
    '<nav class="nav" aria-label="Principal"><a href="/">Início</a><a href="/noticias.php">Notícias</a><a href="/#aovivo">Ao vivo</a></nav></div></header>';
}
/* textos institucionais (Quem somos, Política editorial), editáveis no painel */
function tvs_inst(): array { $p = tvs_pub(); return is_array($p['institucional'] ?? null) ? $p['institucional'] : []; }
function tvs_texto(string $t): string {
  $o = ''; $ul = false;
  foreach (preg_split('/\R/', trim($t)) as $l) {
    $l = trim($l);
    if (str_starts_with($l, '- ')) { if (!$ul) { $o .= '<ul class="il">'; $ul = true; } $it = substr($l, 2); $pp = explode(': ', $it, 2);
      $o .= '<li>' . (count($pp) === 2 && mb_strlen($pp[0]) < 40 ? '<b>' . h($pp[0]) . ':</b> ' . h($pp[1]) : h($it)) . '</li>'; continue; }
    if ($ul) { $o .= '</ul>'; $ul = false; }
    if ($l === '') continue;
    if (str_starts_with($l, '## ')) { $o .= '<h2>' . h(substr($l, 3)) . '</h2>'; continue; }
    $o .= '<p>' . h($l) . '</p>';
  }
  return $o . ($ul ? '</ul>' : '');
}
function tvs_foot(): void {
  $s = tvs_settings();
  echo '<footer><p>', h(tvs_name()), (trim((string)($s['address'] ?? '')) ? ' · ' . h($s['address']) : ''), '</p>',
    '<p><a href="/quem-somos.php">Quem somos</a> · <a href="/politica-editorial.php">Política editorial</a> · <a href="/noticias.php">Notícias</a></p>',
    '<p>Conteúdo produzido com apoio de inteligência artificial e revisado pela redação. Sempre com crédito às fontes.</p></footer>',
    // audiência anônima (sem cookie); quem está logado no painel não conta
    '<script>(function(){try{if(localStorage.getItem("tvs_tok"))return;}catch(e){}var r=document.referrer,h="";try{h=r?new URL(r).hostname.toLowerCase():"";}catch(e){}',
    'var c=!h||h===location.hostname?"direto":/google\\./.test(h)?"google":/whatsapp|wa\\.me|l\\.wl\\.co/.test(h)?"whatsapp":/instagram/.test(h)?"instagram":/facebook|fb\\./.test(h)?"facebook":/youtube|youtu\\.be/.test(h)?"youtube":/tiktok/.test(h)?"tiktok":/twitter|(^|\\.)x\\.com|t\\.co$/.test(h)?"x":"outro";',
    'function s(t){var f=new FormData();f.append("a","hit");f.append("t",t);if(t==="pv"){f.append("p",', json_encode($GLOBALS['TVS_PAGE'] ?? 'arquivo'), ');f.append("n",', json_encode($GLOBALS['TVS_NID'] ?? ''), ');f.append("m",/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)?"1":"0");',
    'var p=0;try{p=!sessionStorage.getItem("tvs_ses");sessionStorage.setItem("tvs_ses","1");}catch(e){}if(p)f.append("r",c);}try{navigator.sendBeacon("/api.php",f)||fetch("/api.php",{method:"POST",body:f});}catch(e){}}',
    's("pv");setInterval(function(){if(document.visibilityState==="visible")s("hb");},60000);})();</script></body></html>';
}
/** endereço de matéria que saiu do ar: 410 (removida de propósito) para o Google tirar logo do índice; endereço inválido continua 404 */
function tvs_404(bool $removida = false): never {
  http_response_code($removida ? 410 : 404);
  tvs_head(($removida ? 'Notícia retirada do ar' : 'Página não encontrada') . ' | ' . tvs_name(), 'Esta notícia não está mais disponível.', tvs_site() . '/noticias.php', tvs_site() . '/compartilhar.jpg', 'website', '', false);
  $ult = '';
  try { foreach (array_slice(tvs_news(), 0, 6) as $x) $ult .= '<li><a href="' . h(tvs_news_path($x)) . '">' . h((string)$x['title']) . '</a></li>'; } catch (Throwable $e) {}
  echo '<main class="wrap"><h1>', $removida ? 'Esta notícia foi retirada do ar' : 'Notícia não encontrada', '</h1><p class="lead">', $removida ? 'O conteúdo não está mais disponível no portal.' : 'O endereço pode estar incompleto ou a notícia não existe mais.', ' Veja as últimas notícias:</p>',
    $ult ? '<ul class="ult410">' . $ult . '</ul>' : '', '<p><a class="btn p" href="/noticias.php">Ver todas as notícias</a></p></main>';
  tvs_foot(); exit;
}
