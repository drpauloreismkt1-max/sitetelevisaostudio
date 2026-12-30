<?php
/* Imagem da notícia (Google Notícias, Discover e WhatsApp): JPG 1200×675 pronto; senão gera (se o servidor tiver GD);
   com ?foto=1, devolve só a foto de dentro da arte (usada pela equipe de imagens). */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
$id = preg_replace('/[^a-f0-9]/', '', (string)($_GET['n'] ?? ''));
$n = null;
if ($id !== '' && tvs_portal_on()) foreach (tvs_pub()['news'] ?? [] as $x) if ((string)($x['id'] ?? '') === $id) { $n = $x; break; }
if (!$n) { http_response_code(404); header('X-Robots-Tag: noindex'); header('Content-Type: text/plain; charset=utf-8'); echo 'Imagem não encontrada.'; exit; }
$send = function (string $type, string $bin, int $age) { header('Content-Type: ' . $type); header('Cache-Control: public, max-age=' . $age); header('X-Content-Type-Options: nosniff'); echo $bin; exit; };
if (!isset($_GET['foto'])) {
  $og = tvs_og_file($id); if ($og !== '') $send('image/jpeg', (string)file_get_contents(__DIR__ . '/' . $og), 604800);
  $f = tvs_og_jpg($n); if ($f !== '' && is_file($f)) $send('image/jpeg', (string)file_get_contents($f), 604800);
}
$ph = tvs_news_photo($n);
if ($ph !== null && ($sz = @getimagesizefromstring($ph))) $send((string)$sz['mime'], $ph, 86400);
header('Location: /compartilhar.jpg', true, 302);
