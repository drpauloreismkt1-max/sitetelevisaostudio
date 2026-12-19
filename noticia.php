<?php
/* Página de uma notícia, com endereço próprio para o Google e para compartilhar */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';

$q = (string)($_GET['n'] ?? '');
$n = $q !== '' ? tvs_find($q) : null;
if (!$n) tvs_404();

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
  'publisher' => ['@type' => 'NewsMediaOrganization', 'name' => $name, 'url' => tvs_site() . '/', 'logo' => ['@type' => 'ImageObject', 'url' => tvs_site() . '/logo.png', 'width' => 620, 'height' => 620]],
];
if (!empty($n['sponsored'])) $ld['@type'] = 'Article';
$crumbs = ['@context' => 'https://schema.org', '@type' => 'BreadcrumbList', 'itemListElement' => [
  ['@type' => 'ListItem', 'position' => 1, 'name' => 'Início', 'item' => tvs_site() . '/'],
  ['@type' => 'ListItem', 'position' => 2, 'name' => 'Notícias', 'item' => tvs_site() . '/noticias.php'],
  ['@type' => 'ListItem', 'position' => 3, 'name' => mb_substr($title, 0, 80), 'item' => $canon]]];
$extra = '<meta property="article:published_time" content="' . h(tvs_iso($created)) . '"><meta property="article:section" content="' . h($ed) . '">' .
  '<script type="application/ld+json">' . json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>' .
  '<script type="application/ld+json">' . json_encode($crumbs, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>';

tvs_head($title . ' | ' . $name, $desc, $canon, $img, 'article', $extra);

$paras = '';
foreach (preg_split('/\n+/', (string)($n['body'] ?? '')) as $p) {
  $p = trim($p); if ($p === '') continue;
  $cls = str_starts_with($p, 'Fontes:') || str_starts_with($p, 'Fonte:') ? ' class="src"' : (str_starts_with($p, 'Imagem:') || str_starts_with($p, 'Texto produzido') ? ' class="note"' : '');
  $paras .= '<p' . $cls . '>' . tvs_linkify($p) . '</p>';
}
$by = [];
if (!empty($n['author'])) $by[] = 'Por <b>' . h($n['author']) . '</b>';
if (!empty($n['editor'])) $by[] = 'Edição: <b>' . h($n['editor']) . '</b>';
$wa = 'https://wa.me/?text=' . rawurlencode($title . ' ' . $canon);

echo '<main class="wrap"><article>',
  '<p><span class="ed">', !empty($n['sponsored']) ? 'Publicidade' : h($ed), '</span><time class="when" datetime="', h(tvs_iso($created)), '">', h(tvs_date($created)), '</time></p>',
  '<h1>', h($title), '</h1>',
  ($n['description'] ?? '') !== '' ? '<p class="lead">' . h((string)$n['description']) . '</p>' : '',
  $by ? '<p class="by">' . implode(' · ', $by) . '</p>' : '<p class="by">Redação ' . h($name) . '</p>',
  !str_ends_with($img, '/compartilhar.jpg') ? '<img class="hero" src="' . h($img) . '" alt="' . h($title) . '" width="1200" height="675">' : '',
  '<div class="body">', $paras, '</div>',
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
tvs_foot();
