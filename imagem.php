<?php
/* Imagem da notícia em JPG 1200×675 (Google Notícias, Google Discover e WhatsApp).
   Usa a foto da matéria/arte quando existe; senão monta uma arte da marca. Fica guardada em cache. */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
$id = preg_replace('/[^a-f0-9]/', '', (string)($_GET['n'] ?? ''));
if (isset($_GET['diag'])) { // diagnóstico técnico (sem dados pessoais)
  header('Content-Type: application/json');
  $fb = __DIR__ . '/fonts/Inter-ExtraBold.otf'; $dir = __DIR__ . '/uploads/og';
  echo json_encode(['gd' => function_exists('imagecreatetruecolor'), 'ttf' => function_exists('imagettftext'), 'jpeg' => function_exists('imagejpeg'), 'ft' => (gd_info()['FreeType Support'] ?? null), 'font' => is_file($fb),
    'bbox' => @imagettfbbox(22, 0, $fb, 'TESTE'), 'uploads_w' => is_writable(__DIR__ . '/uploads'), 'og_dir' => is_dir($dir), 'og_w' => is_dir($dir) && is_writable($dir), 'err' => error_get_last()]);
  exit;
}
$n = null;
if ($id !== '' && tvs_portal_on()) foreach (tvs_pub()['news'] ?? [] as $x) if ((string)($x['id'] ?? '') === $id) { $n = $x; break; }
if (!$n) { header('Location: /compartilhar.jpg', true, 302); exit; }
$f = tvs_og_jpg($n);
if ($f === '' || !is_file($f)) {
  $r = tvs_story_raster($id);
  if ($r && ($bin = base64_decode($r[1], true)) !== false) { header('Content-Type: image/' . $r[0]); header('Cache-Control: public, max-age=86400'); echo $bin; exit; }
  header('Location: /compartilhar.jpg', true, 302); exit;
}
header('Content-Type: image/jpeg');
header('Cache-Control: public, max-age=604800');
header('X-Content-Type-Options: nosniff');
readfile($f);
