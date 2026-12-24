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
function tvs_site(): string { $h = $_SERVER['HTTP_HOST'] ?? 'portaltelevisaostudio.com.br'; $h = preg_replace('/[^a-z0-9.\-:]/i', '', $h); return 'https://' . $h; }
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
  if ($svg !== '' && preg_match('#data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)#', $svg, $m)) return [$m[1], $m[2]];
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
function tvs_news_img(array $n): string {
  $f = (string)($n['file'] ?? '');
  if (($n['fileKind'] ?? '') === 'image' && str_starts_with($f, 'uploads/') && !str_ends_with($f, '.svg')) return tvs_site() . '/' . $f;
  if (tvs_story_raster((string)$n['id'])) return tvs_site() . '/imagem.php?n=' . rawurlencode((string)$n['id']);
  return tvs_site() . '/compartilhar.jpg';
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
function tvs_iso(int $t): string { $d = new DateTime('@' . $t); $d->setTimezone(new DateTimeZone('America/Sao_Paulo')); return $d->format('c'); }

/* moldura das páginas (mesmo visual do portal) */
function tvs_head(string $title, string $desc, string $canon, string $img, string $type = 'website', string $extra = '', bool $index = true): void {
  $name = tvs_name();
  header('Content-Type: text/html; charset=utf-8');
  header('Cache-Control: public, max-age=300');
  echo '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>', h($title), '</title><meta name="description" content="', h($desc), '">',
    '<link rel="canonical" href="', h($canon), '">',
    '<meta name="robots" content="', $index ? 'index,follow,max-image-preview:large,max-snippet:-1' : 'noindex,follow', '">',
    '<meta property="og:site_name" content="', h($name), '"><meta property="og:locale" content="pt_BR"><meta property="og:type" content="', h($type), '">',
    '<meta property="og:title" content="', h($title), '"><meta property="og:description" content="', h($desc), '"><meta property="og:url" content="', h($canon), '">',
    '<meta property="og:image" content="', h($img), '"><meta name="twitter:card" content="summary_large_image">',
    '<link rel="icon" href="/logo.png"><meta name="theme-color" content="#0e0e10">', $extra,
    '<style>
:root{--o1:#ffb300;--o2:#ff7a00;--o3:#ff3d00;--bg:#0b0b0d;--card:#151518;--line:#26262b;--tx:#f4f4f5;--mu:#a1a1aa}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--tx);font:17px/1.65 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
a{color:var(--o1)}a:hover{color:#ffd166}
.top{position:sticky;top:0;z-index:5;background:rgba(11,11,13,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.top .in{max-width:1080px;margin:0 auto;padding:10px 18px;display:flex;align-items:center;gap:14px}
.brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#fff;font-weight:800;letter-spacing:.02em}.brand img{width:40px;height:40px}
.brand small{display:block;font-weight:500;font-size:11px;letter-spacing:.3em;color:var(--mu);text-transform:uppercase;line-height:1}
.nav{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}.nav a{color:#e4e4e7;text-decoration:none;font-weight:600;font-size:14px;padding:8px 12px;border-radius:99px}
.nav a:hover,.nav a.on{background:linear-gradient(90deg,var(--o1),var(--o3));color:#140600}
.wrap{max-width:760px;margin:0 auto;padding:26px 18px 40px}
.ed{display:inline-block;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#140600;background:linear-gradient(90deg,var(--o1),var(--o3));padding:4px 10px;border-radius:99px}
.when{color:var(--mu);font-size:14px;margin-left:8px}
h1{font-size:clamp(26px,5vw,38px);line-height:1.2;margin:14px 0 10px;letter-spacing:-.01em}
.lead{font-size:19px;color:#d4d4d8;margin:0 0 14px}
.by{color:var(--mu);font-size:14px;margin:0 0 18px}
.hero{width:100%;border-radius:16px;margin:6px 0 22px;border:1px solid var(--line);aspect-ratio:16/9;object-fit:cover;background:#000}
.body p{margin:0 0 16px}.body p.src{font-size:14px;color:var(--mu);border-top:1px solid var(--line);padding-top:12px;margin-top:22px}.body p.note{font-size:13px;color:var(--mu)}
.share{display:flex;gap:10px;flex-wrap:wrap;margin:24px 0}.btn{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:99px;font-weight:700;font-size:15px;text-decoration:none;border:1px solid var(--line);color:#fff;background:var(--card);cursor:pointer}
.btn.p{border:0;color:#140600;background:linear-gradient(90deg,var(--o1),var(--o3))}
.more h2{font-size:20px;margin:34px 0 12px}.list{list-style:none;margin:0;padding:0}.list li{border-bottom:1px solid var(--line)}
.list a{display:block;padding:14px 0;color:#fff;text-decoration:none;font-weight:650}.list a span{display:block;color:var(--mu);font-size:13px;font-weight:500}.list a:hover{color:var(--o1)}
.pg{display:flex;gap:10px;margin:22px 0}
footer{border-top:1px solid var(--line);color:var(--mu);font-size:13px;text-align:center;padding:24px 18px 40px}
</style></head><body>',
    '<header class="top"><div class="in"><a class="brand" href="/"><img src="/logo.png" alt="" width="40" height="40"><span><small>Televisão</small>Studio</span></a>',
    '<nav class="nav" aria-label="Principal"><a href="/">Início</a><a href="/noticias.php">Notícias</a><a href="/#aovivo">Ao vivo</a></nav></div></header>';
}
function tvs_foot(): void {
  $s = tvs_settings();
  echo '<footer><p>', h(tvs_name()), (trim((string)($s['address'] ?? '')) ? ' · ' . h($s['address']) : ''), '</p>',
    '<p>Conteúdo produzido com apoio de inteligência artificial e revisado pela redação. Sempre com crédito às fontes.</p></footer>',
    // audiência anônima (sem cookie); quem está logado no painel não conta
    '<script>(function(){try{if(localStorage.getItem("tvs_tok"))return;}catch(e){}var r=document.referrer,h="";try{h=r?new URL(r).hostname.toLowerCase():"";}catch(e){}',
    'var c=!h||h===location.hostname?"direto":/google\\./.test(h)?"google":/whatsapp|wa\\.me|l\\.wl\\.co/.test(h)?"whatsapp":/instagram/.test(h)?"instagram":/facebook|fb\\./.test(h)?"facebook":/youtube|youtu\\.be/.test(h)?"youtube":/tiktok/.test(h)?"tiktok":/twitter|(^|\\.)x\\.com|t\\.co$/.test(h)?"x":"outro";',
    'function s(t){var f=new FormData();f.append("a","hit");f.append("t",t);if(t==="pv"){f.append("p",', json_encode($GLOBALS['TVS_PAGE'] ?? 'arquivo'), ');f.append("n",', json_encode($GLOBALS['TVS_NID'] ?? ''), ');f.append("m",/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)?"1":"0");',
    'var p=0;try{p=!sessionStorage.getItem("tvs_ses");sessionStorage.setItem("tvs_ses","1");}catch(e){}if(p)f.append("r",c);}try{navigator.sendBeacon("/api.php",f)||fetch("/api.php",{method:"POST",body:f});}catch(e){}}',
    's("pv");setInterval(function(){if(document.visibilityState==="visible")s("hb");},60000);})();</script></body></html>';
}
function tvs_404(): never {
  http_response_code(404);
  tvs_head('Página não encontrada | ' . tvs_name(), 'Esta notícia não está mais disponível.', tvs_site() . '/noticias.php', tvs_site() . '/compartilhar.jpg', 'website', '', false);
  echo '<main class="wrap"><h1>Notícia não encontrada</h1><p class="lead">Ela pode ter sido retirada do ar. Veja as últimas notícias:</p><p><a class="btn p" href="/noticias.php">Ver notícias</a></p></main>';
  tvs_foot(); exit;
}
