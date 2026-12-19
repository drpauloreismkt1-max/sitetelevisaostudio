<?php
/* Imagem da notícia (tirada da arte publicada), para o Google e para o WhatsApp */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
$id = preg_replace('/[^a-f0-9]/', '', (string)($_GET['n'] ?? ''));
$r = ($id !== '' && tvs_portal_on()) ? tvs_story_raster($id) : null;
if (!$r) { header('Location: /compartilhar.jpg', true, 302); exit; }
$bin = base64_decode($r[1], true);
if ($bin === false) { header('Location: /compartilhar.jpg', true, 302); exit; }
header('Content-Type: image/' . $r[0]);
header('Cache-Control: public, max-age=86400');
header('X-Content-Type-Options: nosniff');
echo $bin;
