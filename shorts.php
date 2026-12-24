<?php
/* =========================================================
   TELEVISÃO STUDIO — Shorts do canal no YouTube
   Lê a lista pública de Shorts do canal (sem senha, sem chave)
   e devolve em JSON para a aba Cortes da TV do portal (um ou mais canais).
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
/* canais ligados (aba Cortes da TV do painel). Sem lista salva: o canal Paulo Reis TV */
$canais = [];
foreach ((array)($s['shortsChannels'] ?? []) as $c) {
  if (!is_array($c) || empty($c['on'])) continue;
  $id = (string)($c['id'] ?? ''); if (!preg_match('/^UC[A-Za-z0-9_-]{22}$/', $id)) continue;
  $canais[$id] = mb_substr((string)($c['name'] ?? ''), 0, 80);
}
if (!$canais && !is_array($s['shortsChannels'] ?? null)) {
  $velho = trim((string)($s['shortsChannelId'] ?? ''));
  $canais[preg_match('/^UC[A-Za-z0-9_-]{22}$/', $velho) ? $velho : TVS_SHORTS_CANAL_PADRAO] = 'PAULO REIS TV';
}
$chave = substr(md5(implode(',', array_keys($canais))), 0, 12);
$cache = rtrim(sys_get_temp_dir(), '/') . '/tvs-shorts-v2-' . $chave . '.json';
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

/* para cada canal: 1º a lista só de Shorts; 2º a lista geral, filtrando os Shorts */
$lista = []; $falhou = false;
foreach ($canais as $canal => $nome) {
  $cc = rtrim(sys_get_temp_dir(), '/') . '/tvs-shorts-' . $canal . '.json';
  $um = tvs_ler_feed(tvs_baixar('https://www.youtube.com/feeds/videos.xml?playlist_id=UUSH' . substr($canal, 2)), false);
  if (!$um) $um = tvs_ler_feed(tvs_baixar('https://www.youtube.com/feeds/videos.xml?channel_id=' . $canal), true);
  if ($um) @file_put_contents($cc, json_encode($um, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
  elseif (is_file($cc)) { $um = json_decode((string)file_get_contents($cc), true) ?: []; $falhou = true; }
  else $falhou = true;
  foreach ($um as $v) { $v['channel'] = $canal; $v['channelName'] = $nome; $lista[$v['id']] = $v; }
}
$lista = array_values($lista);
if (!$lista) {
  if (is_file($cache)) { readfile($cache); exit; } // YouTube fora: mostra a última lista boa
  echo json_encode(['ok' => !$canais, 'shorts' => []]); exit;
}
usort($lista, fn($a, $b) => $b['published'] <=> $a['published']);
$json = json_encode(['ok' => true, 'parcial' => $falhou, 'channels' => array_keys($canais), 'updated' => time() * 1000, 'shorts' => $lista], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
@file_put_contents($cache, $json, LOCK_EX);
echo $json;
