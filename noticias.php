<?php
/* Lista de todas as notícias, com links para cada página (ajuda o Google a encontrar tudo) */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';

$all = tvs_news(); $per = 30; $pg = max(1, (int)($_GET['p'] ?? 1)); $ed = (string)($_GET['ed'] ?? '');
if ($ed !== '' && isset(TVS_EDS[$ed])) $all = array_values(array_filter($all, fn($n) => ($n['ed'] ?? '') === $ed)); else $ed = '';
$pages = max(1, (int)ceil(count($all) / $per)); if ($pg > $pages) $pg = $pages;
$qs = fn($p) => '/noticias.php' . ($ed !== '' || $p > 1 ? '?' . http_build_query(array_filter(['ed' => $ed, 'p' => $p > 1 ? $p : null])) : '');
$name = tvs_name();
$title = ($ed !== '' ? TVS_EDS[$ed] . ' — ' : '') . 'Notícias de Goiás e do Brasil | TV Studio · ' . $name . ($pg > 1 ? ' — página ' . $pg : '');
$desc = 'Últimas notícias de Goiânia, Aparecida, Goiás, Brasília e do mundo, com crédito às fontes. ' . $name . '.';
tvs_head($title, $desc, tvs_site() . $qs($pg), tvs_site() . '/compartilhar.jpg', 'website', '', tvs_portal_on());

echo '<main class="wrap"><h1>', $ed !== '' ? h(TVS_EDS[$ed]) : 'Notícias', '</h1><p class="lead">', h($desc), '</p><p class="by">';
echo '<a href="/noticias.php">Todas</a>'; foreach (TVS_EDS as $k => $v) echo ' · <a href="/noticias.php?ed=', $k, '">', h($v), '</a>';
echo '</p>';
if (!$all) echo '<p>Nenhuma notícia publicada ainda.</p>';
else {
  echo '<ul class="list">';
  foreach (array_slice($all, ($pg - 1) * $per, $per) as $n)
    echo '<li><a href="', h(tvs_news_path($n)), '">', h((string)$n['title']), '<span>', h(tvs_ed($n['ed'] ?? null)), ' · ', h(tvs_date((int)($n['created'] ?? 0))), '</span></a></li>';
  echo '</ul><div class="pg">', $pg > 1 ? '<a class="btn" href="' . h($qs($pg - 1)) . '">‹ Mais recentes</a>' : '', $pg < $pages ? '<a class="btn" href="' . h($qs($pg + 1)) . '">Mais antigas ›</a>' : '', '</div>';
}
echo '</main>';
tvs_foot();
