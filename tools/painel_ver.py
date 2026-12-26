#!/usr/bin/env python3
"""Atualiza as versões do painel.js e do painel.css dentro do index.html (rodar depois de mudar qualquer um deles)."""
import hashlib, re, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
p = raiz / 'index.html'; s = p.read_text(); s0 = s
for nome, var in (('painel.js', 'PAINEL_V'), ('painel.css', 'PAINEL_CSS_V')):
    v = hashlib.md5((raiz / nome).read_bytes()).hexdigest()[:10]
    s = re.sub(var + r" = '[0-9a-f]+'", var + " = '" + v + "'", s, count=1)
    print(nome, 'versão', v)
p.write_text(s); print('index.html', 'atualizado' if s != s0 else 'igual')
