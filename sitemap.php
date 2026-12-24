<?php
/* Mapa do site para o Google: página inicial, lista e todas as notícias */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=600');
$s = tvs_site(); $news = tvs_news();
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">', "\n";
$last = $news ? tvs_iso((int)$news[0]['created']) : tvs_iso(time());
echo '<url><loc>', h($s . '/'), '</loc><lastmod>', $last, '</lastmod><changefreq>hourly</changefreq><priority>1.0</priority></url>', "\n";
echo '<url><loc>', h($s . '/studio/'), '</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>', "\n";
echo '<url><loc>', h($s . '/quem-somos.php'), '</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>', "\n";
echo '<url><loc>', h($s . '/politica-editorial.php'), '</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>', "\n";
if ($news) echo '<url><loc>', h($s . '/noticias.php'), '</loc><lastmod>', $last, '</lastmod><changefreq>hourly</changefreq><priority>0.9</priority></url>', "\n";
foreach ($news as $n) {
  $img = tvs_news_img($n);
  echo '<url><loc>', h(tvs_news_url($n)), '</loc><lastmod>', tvs_iso((int)($n['updated'] ?? $n['created'] ?? time())), '</lastmod>',
    !str_ends_with($img, '/compartilhar.jpg') ? '<image:image><image:loc>' . h($img) . '</image:loc></image:image>' : '', '</url>', "\n";
}
echo '</urlset>';
