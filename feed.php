<?php
/* Feed RSS das últimas 30 matérias (agregadores, parceiros e automações de distribuição) */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
header('Content-Type: application/rss+xml; charset=utf-8');
header('Cache-Control: public, max-age=300');
$name = tvs_name(); $site = tvs_site(); $itens = []; $ult = 0;
foreach (tvs_news() as $n) {
  if (!empty($n['sponsored'])) continue;
  $itens[] = $n; $ult = max($ult, (int)($n['created'] ?? 0));
  if (count($itens) >= 30) break;
}
$rfc = fn(int $t) => (new DateTime('@' . $t))->setTimezone(new DateTimeZone('America/Sao_Paulo'))->format(DATE_RSS);
echo '<?xml version="1.0" encoding="UTF-8"?>', "\n",
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/">', "\n",
  '<channel><title>', h($name), ' — notícias de Goiás e do Brasil</title><link>', h($site), '/</link>',
  '<atom:link href="', h($site), '/feed.php" rel="self" type="application/rss+xml"/>',
  '<description>Últimas notícias do portal ', h($name), ' (TV Studio): Goiânia, Goiás, Brasil e mundo, saúde, sertanejo e cultura.</description>',
  '<language>pt-BR</language><lastBuildDate>', $rfc($ult ?: time()), '</lastBuildDate>',
  '<image><url>', h($site), '/logo.png</url><title>', h($name), '</title><link>', h($site), '/</link></image>', "\n";
foreach ($itens as $n) {
  $url = tvs_news_url($n); $img = tvs_news_img($n);
  echo '<item><title>', h((string)($n['title'] ?? '')), '</title><link>', h($url), '</link><guid isPermaLink="true">', h($url), '</guid>',
    '<pubDate>', $rfc((int)($n['created'] ?? time())), '</pubDate>',
    '<dc:creator>', h(!empty($n['author']) ? (string)$n['author'] : 'Redação ' . $name), '</dc:creator>',
    '<category>', h(tvs_ed($n['ed'] ?? null)), '</category>',
    '<description>', h(tvs_desc($n)), '</description>',
    $img ? '<media:content url="' . h($img) . '" medium="image" width="1200" height="675"/>' : '',
    '</item>', "\n";
}
echo '</channel></rss>';
