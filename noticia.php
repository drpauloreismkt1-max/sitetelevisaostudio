<?php
/* Página de uma notícia, com endereço próprio para o Google e para compartilhar */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';

$q = (string)($_GET['n'] ?? '');
if (trim($q) === '') { header('Location: ' . tvs_site() . '/noticias.php', true, 301); exit; } // endereço sem matéria: leva à lista de notícias
$n = $q !== '' ? tvs_find($q) : null;
if (!$n) tvs_404((bool)preg_match('/(^|-)[a-f0-9]{12}$/', $q)); // endereço de matéria com código válido que não existe mais = retirada do ar (410)

$canon = tvs_news_url($n);
if ($q !== substr(tvs_news_path($n), strlen('/noticia.php?n='))) { header('Location: ' . $canon, true, 301); exit; } // título mudou: leva ao endereço certo

$name = tvs_name(); $title = (string)$n['title']; $desc = tvs_desc($n); $img = tvs_news_img($n);
$created = (int)($n['created'] ?? time()); $mod = (int)($n['updated'] ?? $created);
$ed = tvs_ed($n['ed'] ?? null);
$ld = [
  '@context' => 'https://schema.org', '@type' => 'NewsArticle',
  'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $canon],
  'headline' => mb_substr($title, 0, 110), 'description' => $desc, 'image' => [$img],
  'datePublished' => tvs_iso($created), 'dateModified' => tvs_iso(max($mod, $created)),
  'articleSection' => $ed, 'inLanguage' => 'pt-BR',
  'author' => !empty($n['author']) ? ['@type' => 'Person', 'name' => (string)$n['author']] : ['@type' => 'Organization', 'name' => 'Redação ' . $name, 'url' => tvs_site() . '/'],
  'publisher' => ['@type' => 'NewsMediaOrganization', 'name' => $name, 'alternateName' => ['TV Studio', 'Portal Televisão Studio'], 'url' => tvs_site() . '/', 'logo' => ['@type' => 'ImageObject', 'url' => tvs_site() . '/logo.png', 'width' => 620, 'height' => 620]],
];
if (!empty($n['sponsored'])) $ld['@type'] = 'Article';
// matérias do departamento Dr. Paulo Reis: assunto, palavras-chave e o médico citado, para o Google e as IAs
$tags = array_values(array_filter(array_map('strval', (array)($n['tags'] ?? []))));
if ($tags) $ld['keywords'] = implode(', ', $tags);
if (($n['dep'] ?? '') === 'pr') {
  $ld['about'] = array_map(fn($t) => ['@type' => 'Thing', 'name' => $t], $tags);
  $ld['mentions'] = [['@type' => 'Physician', 'name' => 'Dr. Paulo Reis', 'url' => 'https://drpauloreismetabolica.com.br/', 'medicalSpecialty' => 'Cirurgia metabólica']];
}
$ytv = preg_match('~(?:v=|shorts/|youtu\.be/)([A-Za-z0-9_-]{11})~', (string)($n['video'] ?? ''), $ym) ? $ym[1] : '';
if ($ytv) $ld['video'] = ['@type' => 'VideoObject', 'name' => mb_substr($title, 0, 100), 'description' => $desc, 'thumbnailUrl' => 'https://i.ytimg.com/vi/' . $ytv . '/hqdefault.jpg', 'uploadDate' => tvs_iso($created), 'embedUrl' => 'https://www.youtube.com/embed/' . $ytv];
$crumbs = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
  ['@type' => 'ListItem', 'position' => 1, 'name' => 'Início', 'item' => tvs_site() . '/'],
  ['@type' => 'ListItem', 'position' => 2, 'name' => 'Notícias', 'item' => tvs_site() . '/noticias.php'],
  ['@type' => 'ListItem', 'position' => 3, 'name' => mb_substr($title, 0, 80), 'item' => $canon]]];
$autor = !empty($n['author']) ? (string)$n['author'] : 'Redação ' . $name;
$extra = '<meta property="article:published_time" content="' . h(tvs_iso($created)) . '"><meta property="article:modified_time" content="' . h(tvs_iso(max($mod, $created))) . '"><meta property="og:updated_time" content="' . h(tvs_iso(max($mod, $created))) . '"><meta property="article:author" content="' . h($autor) . '"><meta name="author" content="' . h($autor) . '"><meta property="article:section" content="' . h($ed) . '">' .
  '<script type="application/ld+json">' . json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>' .
  '<script type="application/ld+json">' . json_encode($crumbs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>';

tvs_head($title . ' | TV Studio', $desc, $canon, $img, 'article', $extra);

$paras = '';
foreach (preg_split('/\n+/', (string)($n['body'] ?? '')) as $p) {
  $p = trim($p); if ($p === '') continue;
  $cls = str_starts_with($p, 'Fontes:') || str_starts_with($p, 'Fonte:') ? ' class="src"' : (str_starts_with($p, 'Imagem:') || str_starts_with($p, 'Texto produzido') ? ' class="note"' : '');
  if (preg_match('~^Fonte: (.+?) — (.+) — (https://(www\.)?drpauloreismetabolica\.com\.br/\S+)$~u', $p, $fm)) { $paras .= '<p class="src">Fonte: ' . h($fm[1]) . ' — <a href="' . h($fm[3]) . '" rel="noopener" target="_blank">' . h($fm[2]) . '</a></p>'; continue; }
  $paras .= '<p' . $cls . '>' . tvs_linkify($p) . '</p>';
}
$by = [];
if (!empty($n['author'])) $by[] = 'Por <b>' . h($n['author']) . '</b>';
if (!empty($n['editor'])) $by[] = 'Edição: <b>' . h($n['editor']) . '</b>';
$wa = 'https://wa.me/?text=' . rawurlencode($title . ' ' . $canon);

echo '<main class="wrap"><article>',
  '<p><span class="ed">', !empty($n['sponsored']) ? 'Publicidade' : h($ed), '</span><time class="when" datetime="', h(tvs_iso($created)), '">', h(tvs_date($created)), '</time>', (empty($n['plantao']) && empty($n['sponsored'])) ? ' <span class="edicao">' . h(tvs_edicao($created)) . '</span>' : '', '</p>',
  '<h1>', h($title), '</h1>',
  ($n['description'] ?? '') !== '' ? '<p class="lead">' . h((string)$n['description']) . '</p>' : '',
  $by ? '<p class="by">' . implode(' · ', $by) . '</p>' : '<p class="by">Redação ' . h($name) . '</p>',
  !str_ends_with($img, '/compartilhar.jpg') ? '<img class="hero" src="' . h($img) . '" alt="' . h($title) . '" width="1200" height="675">' : '',
  $ytv ? '<div style="position:relative;aspect-ratio:' . (str_contains((string)$n['video'], '/shorts/') ? '9/16;max-width:360px' : '16/9') . ';margin:18px auto;border-radius:14px;overflow:hidden;background:#000"><iframe src="https://www.youtube.com/embed/' . h($ytv) . '?rel=0&playsinline=1" referrerpolicy="strict-origin-when-cross-origin" title="' . h($title) . '" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; web-share" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>' : '',
  '<div class="body">', $paras, '</div>',
  $tags ? '<p class="tags" style="display:flex;flex-wrap:wrap;gap:8px;margin:14px 0">' . implode('', array_map(fn($t) => '<span style="padding:5px 11px;border-radius:999px;border:1px solid rgba(255,122,0,.5);color:#ffb300;font-size:13px">' . h($t) . '</span>', $tags)) . '</p>' : '',
  '<div class="share"><a class="btn p" href="', h($wa), '" target="_blank" rel="noopener">Compartilhar no WhatsApp</a>',
  '<button class="btn" type="button" onclick="navigator.clipboard&&navigator.clipboard.writeText(\'', h($canon), '\');this.textContent=\'Link copiado\'">Copiar link</button>',
  '<a class="btn" href="/#aovivo">Assistir ao vivo</a></div></article>';

$more = array_values(array_filter(tvs_news(), fn($x) => $x['id'] !== $n['id']));
if ($more) {
  echo '<section class="more"><h2>Mais notícias</h2><ul class="list">';
  foreach (array_slice($more, 0, 8) as $m) echo '<li><a href="', h(tvs_news_path($m)), '">', h((string)$m['title']), '<span>', h(tvs_ed($m['ed'] ?? null)), ' · ', h(tvs_date((int)($m['created'] ?? 0))), '</span></a></li>';
  echo '</ul><p><a href="/noticias.php">Ver todas as notícias ›</a></p></section>';
}
echo '</main>';
$GLOBALS['TVS_PAGE'] = 'materia'; $GLOBALS['TVS_NID'] = (string)($n['id'] ?? ''); tvs_foot();
