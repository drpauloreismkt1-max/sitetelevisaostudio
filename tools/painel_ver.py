#!/usr/bin/env python3
"""Atualiza a versão do painel.js dentro do index.html (rodar depois de qualquer mudança no painel.js)."""
import hashlib, re, pathlib
raiz = pathlib.Path(__file__).resolve().parent.parent
v = hashlib.md5((raiz / 'painel.js').read_bytes()).hexdigest()[:10]
p = raiz / 'index.html'; s = p.read_text()
s2 = re.sub(r"var PAINEL_V = '[0-9a-f]+'", "var PAINEL_V = '" + v + "'", s, count=1)
p.write_text(s2); print('painel.js versão', v, '(mudou)' if s2 != s else '(igual)')
