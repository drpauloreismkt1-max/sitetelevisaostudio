<?php
/* Política editorial e Correções (texto editável no painel, aba Quem somos e Política) */
declare(strict_types=1);
require __DIR__ . '/seo-base.php';
$I = tvs_inst(); $p = is_array($I['politica'] ?? null) ? $I['politica'] : [];
$txt = (string)($p['texto'] ?? 'Publicamos informações apuradas e verificáveis, sempre com crédito às fontes.');
$cor = trim((string)($p['correcoes'] ?? ''));
$name = tvs_name();
tvs_head('Política editorial | ' . $name, 'Os princípios que orientam o jornalismo do portal da Televisão Studio: apuração, fontes, equilíbrio, respeito às pessoas, publicidade identificada, uso de IA e correções.', tvs_site() . '/politica-editorial.php', tvs_site() . '/compartilhar.jpg', 'website', '', true);
echo '<main class="wrap inst"><h1>Política editorial</h1>', tvs_texto($txt);
if ($cor !== '') echo '<h2 id="correcoes">Correções</h2>', tvs_texto($cor);
echo '<p class="by"><a href="/quem-somos.php">Quem somos</a> · <a href="/#contato">Fale com a redação</a></p></main>';
tvs_foot();
