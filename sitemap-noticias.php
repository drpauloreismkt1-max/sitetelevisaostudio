<?php
/* Mapa de notícias para o Google Notícias: só as publicadas nas últimas 48 horas */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=300');
$lim = time() - 48 * 3600; $name = tvs_name();
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">', "\n";
foreach (tvs_news() as $n) {
  if ((int)($n['created'] ?? 0) < $lim || !empty($n['sponsored'])) continue;
  echo '<url><loc>', h(tvs_news_url($n)), '</loc><news:news><news:publication><news:name>', h($name), '</news:name><news:language>pt</news:language></news:publication>',
    '<news:publication_date>', tvs_iso((int)$n['created']), '</news:publication_date><news:title>', h((string)$n['title']), '</news:title></news:news><image:image><image:loc>', h(tvs_news_img($n)), '</image:loc></image:image></url>', "\n";
}
echo '</urlset>';
