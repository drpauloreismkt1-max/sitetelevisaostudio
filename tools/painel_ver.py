#!/usr/bin/env python3
"""Gera o painel da equipe e atualiza as versões dentro do index.html.

O código completo do painel (o do dono) fica em pd-*.js. As partes que mostram a estrutura do
portal (agentes de IA, regras dos departamentos, configurações, Dashboard, Administração) ficam entre
as linhas  //<fora>  e  //</fora>. Logo depois, as linhas  //=equipe: ...  dizem o que entra no lugar.
Este script gera o painel.js (o que os colaboradores recebem) sem essas partes.

Rodar depois de mudar pd-*.js ou painel.css:  python3 tools/painel_ver.py
(Não edite o painel.js à mão: ele é refeito a partir do pd-*.js.)
"""
import hashlib, re, pathlib, sys
raiz = pathlib.Path(__file__).resolve().parent.parent
fontes = sorted(raiz.glob('pd-*.js'))
if len(fontes) != 1: sys.exit('esperava 1 arquivo pd-*.js, achei %d' % len(fontes))
src = fontes[0].read_text()

saida, fora = [], 0
for ln in src.split('\n'):
    if ln == '//<fora>': fora += 1; continue
    if ln == '//</fora>': fora -= 1; continue
    if fora: continue
    if ln.startswith('//=equipe: '): saida.append(ln[len('//=equipe: '):]); continue
    saida.append(ln)
if fora: sys.exit('marcação //<fora> sem fechamento')
equipe = '\n'.join(saida)
# conferência: nada da estrutura pode sobrar na versão da equipe
for proibido in ('Regras de ouro do DM2', 'Manual da Redação', 'o que os 8 agentes seguem', 'function renderAdministracao() {\n', 'dsKitSVG', 'Editor-chefe de Entretenimento'):
    if proibido in equipe: sys.exit('sobrou na versão da equipe: ' + proibido.strip())
(raiz / 'painel.js').write_text(equipe)
print('painel.js (equipe) gerado:', len(equipe) // 1024, 'KB   |  completo (dono):', len(src) // 1024, 'KB')

p = raiz / 'index.html'; s = p.read_text(); s0 = s
v_js = hashlib.md5(src.encode() + equipe.encode()).hexdigest()[:10]
v_css = hashlib.md5((raiz / 'painel.css').read_bytes()).hexdigest()[:10]
s = re.sub(r"PAINEL_V = '[0-9a-f]+'", "PAINEL_V = '" + v_js + "'", s, count=1)
s = re.sub(r"PAINEL_CSS_V = '[0-9a-f]+'", "PAINEL_CSS_V = '" + v_css + "'", s, count=1)
print('versões', v_js, v_css)
p.write_text(s); print('index.html', 'atualizado' if s != s0 else 'igual')
