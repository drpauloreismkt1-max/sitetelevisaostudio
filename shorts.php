<?php
/* =========================================================
   TELEVISÃO STUDIO — Shorts do canal no YouTube
   Lê a lista pública de Shorts do canal (sem senha, sem chave)
   e devolve em JSON para a aba Programas do portal.
   Guarda uma cópia por 15 minutos para não consultar o YouTube a cada visita.
   ========================================================= */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=300');
header('X-Content-Type-Options: nosniff');

const TVS_SHORTS_CANAL_PADRAO = 'UC9UAT66RDfVKLoKHGf4fdfw'; // PAULO REIS TV - PRTV (@drpauloreistv)
const TVS_SHORTS_VALIDADE = 900; // 15 minutos

$s = tvs_settings();
$canal = trim((string)($s['shortsChannelId'] ?? '')) ?: TVS_SHORTS_CANAL_PADRAO;
if (!preg_match('/^UC[A-Za-z0-9_-]{22}$/', $canal)) $canal = TVS_SHORTS_CANAL_PADRAO;

$cache = rtrim(sys_get_temp_dir(), '/') . '/tvs-shorts-' . $canal . '.json';
$forcar = isset($_GET['atualizar']);
if (!$forcar && is_file($cache) && time() - (int)filemtime($cache) < TVS_SHORTS_VALIDADE) { readfile($cache); exit; }

function tvs_baixar(string $url): string {
  if (function_exists('curl_init')) {
    $c = curl_init($url);
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_TIMEOUT => 10, CURLOPT_CONNECTTIMEOUT => 5,
      CURLOPT_USERAGENT => 'Mozilla/5.0 (TelevisaoStudio portal)']);
    $r = curl_exec($c); $code = (int)curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
    return ($r !== false && $code === 200) ? (string)$r : '';
  }
  $ctx = stream_context_create(['http' => ['timeout' => 10, 'header' => "User-Agent: Mozilla/5.0 (TelevisaoStudio portal)\r\n"]]);
  $r = @file_get_contents($url, false, $ctx);
  return $r === false ? '' : (string)$r;
}
function tvs_ler_feed(string $xml, bool $soShorts): array {
  $out = [];
  if (!preg_match_all('#<entry>(.*?)</entry>#s', $xml, $m)) return $out;
  foreach ($m[1] as $e) {
    if (!preg_match('#<yt:videoId>([A-Za-z0-9_-]{11})</yt:videoId>#', $e, $id)) continue;
    $link = preg_match('#<link[^>]+href="([^"]+)"#', $e, $l) ? html_entity_decode($l[1]) : '';
    if ($soShorts && strpos($link, '/shorts/') === false) continue;
    $titulo = preg_match('#<title>(.*?)</title>#s', $e, $t) ? html_entity_decode($t[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : '';
    $data = preg_match('#<published>(.*?)</published>#', $e, $p) ? strtotime($p[1]) : 0;
    $desc = preg_match('#<media:description>(.*?)</media:description>#s', $e, $d) ? html_entity_decode($d[1], ENT_QUOTES | ENT_XML1, 'UTF-8') : '';
    $out[] = [
      'id' => $id[1],
      'title' => trim($titulo),
      'description' => mb_substr(trim($desc), 0, 280),
      'published' => $data ? $data * 1000 : 0,
      'url' => 'https://www.youtube.com/shorts/' . $id[1],
      'thumb' => 'https://i.ytimg.com/vi/' . $id[1] . '/hqdefault.jpg',
    ];
  }
  return $out;
}

/* 1º: a lista só de Shorts do canal; 2º: a lista geral, filtrando os Shorts */
$lista = tvs_ler_feed(tvs_baixar('https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH' . substr($canal, 2)), false);
if (!$lista) $lista = tvs_ler_feed(tvs_baixar('https://www.youtube.com/feeds/videos.xml?channel_id=' . $canal), true);

if (!$lista) {
  if (is_file($cache)) { readfile($cache); exit; } // YouTube fora: mostra a última lista boa
  echo json_encode(['ok' => false, 'shorts' => []]); exit;
}
usort($lista, fn($a, $b) => $b['published'] <=> $a['published']);
$json = json_encode(['ok' => true, 'channel' => $canal, 'updated' => time() * 1000, 'shorts' => $lista], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
@file_put_contents($cache, $json, LOCK_EX);
echo $json;
