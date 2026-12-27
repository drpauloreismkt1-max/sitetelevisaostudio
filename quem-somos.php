<?php
/* Quem somos (texto editável no painel, aba Quem somos e Política) */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
$I = tvs_inst(); $q = is_array($I['quem'] ?? null) ? $I['quem'] : [];
$tit = trim((string)($q['titulo'] ?? '')) ?: 'Quem somos'; $sub = trim((string)($q['sub'] ?? ''));
$txt = (string)($q['texto'] ?? 'A Televisão Studio é uma empresa de comunicação de Goiânia: TV digital, portal de notícias e produtora de conteúdo com estúdio próprio.');
$s = tvs_settings(); $name = tvs_name();
$desc = $sub ?: mb_substr(preg_replace('/\s+/', ' ', strip_tags(preg_replace('/^## .*$/m', '', $txt))), 0, 155);
$ld = '<script type="application/ld+json">' . json_encode(['@context' => 'https://schema.org', '@type' => 'AboutPage', 'name' => $tit . ' | ' . $name, 'url' => tvs_site() . '/quem-somos.php', 'about' => ['@type' => 'NewsMediaOrganization', 'name' => 'Televisão Studio', 'alternateName' => ['TV Studio', 'Portal Televisão Studio'], 'url' => tvs_site() . '/', 'logo' => tvs_site() . '/logo.png', 'address' => trim((string)($s['address'] ?? '')) ?: null]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>';
tvs_head($tit . ' | ' . $name, $desc, tvs_site() . '/quem-somos.php', tvs_site() . '/compartilhar.jpg', 'website', $ld, true);
echo '<main class="wrap inst"><h1>', h($tit), '</h1>', $sub ? '<p class="lead">' . h($sub) . '</p>' : '', tvs_texto($txt);
$soc = array_filter((array)(tvs_pub()['socials'] ?? []), fn($x) => is_array($x) && !empty($x['url']));
$addr = trim((string)($s['address'] ?? ''));
if ($addr || $soc) {
  echo '<div class="ct">', $addr ? '<p><b>Endereço:</b> ' . h($addr) . '</p>' : '';
  foreach ($soc as $x) echo '<p><b>', h((string)($x['label'] ?? 'Rede social')), ':</b> <a href="', h((string)$x['url']), '" target="_blank" rel="noopener">', h(preg_replace('~^https?://(www\.)?~', '', rtrim((string)$x['url'], '/'))), '</a></p>';
  echo '<p><a class="btn p" href="/#contato">Fale com a gente</a></p></div>';
}
echo '<p class="by"><a href="/politica-editorial.php">Conheça a nossa Política editorial</a></p></main>';
tvs_foot();
