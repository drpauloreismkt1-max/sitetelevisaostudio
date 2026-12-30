#!/usr/bin/env python3
"""Deixa a home mais leve na hora de publicar (roda no GitHub Actions, sobre a cópia em /tmp/site).

Os blocos grandes de CSS e JavaScript que estão dentro do index.html vão para arquivos
separados em /assets/, com o "hash" do conteúdo no nome (ex.: assets/h-1a2b3c4d.js).
Assim o HTML da home cai de ~320 KB para ~20 KB e o navegador guarda o CSS e o JS
entre uma visita e outra (o nome muda sozinho quando o conteúdo muda).

O index.html do repositório continua sendo a fonte única: edite sempre ele, nunca /assets/.
Uso: python3 tools/build_home.py /tmp/site
"""
import hashlib
import os
import re
import sys

MIN = 5000  # só separa blocos com mais de 5 KB; os pequenos continuam dentro do HTML


def main(root):
    path = os.path.join(root, 'index.html')
    html = open(path, encoding='utf-8').read()
    antes = len(html.encode('utf-8'))
    os.makedirs(os.path.join(root, 'assets'), exist_ok=True)
    feitos = []

    def salvar(conteudo, ext):
        dados = conteudo.encode('utf-8')
        nome = 'h-' + hashlib.sha256(dados).hexdigest()[:12] + '.' + ext
        with open(os.path.join(root, 'assets', nome), 'wb') as f:
            f.write(dados)
        feitos.append((nome, len(dados)))
        return '/assets/' + nome

    def css(m):
        attrs, corpo = m.group(1), m.group(2)
        if len(corpo.encode('utf-8')) < MIN or 'media=' in attrs:
            return m.group(0)
        return '<link rel="stylesheet" href="' + salvar(corpo, 'css') + '">'

    def js(m):
        attrs, corpo = m.group(1), m.group(2)
        # mantém dentro do HTML: scripts com src, JSON-LD/JSON e módulos
        if 'src=' in attrs or 'type=' in attrs or len(corpo.encode('utf-8')) < MIN:
            return m.group(0)
        # script que usa document.currentScript depende de estar no lugar: continua inline
        if 'document.currentScript' in corpo:
            return m.group(0)
        return '<script src="' + salvar(corpo, 'js') + '"></script>'

    html = re.sub(r'<style([^>]*)>(.*?)</style>', css, html, flags=re.S)
    html = re.sub(r'<script([^>]*)>(.*?)</script>', js, html, flags=re.S)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(html)
    depois = len(html.encode('utf-8'))
    print('index.html: %d KB -> %d KB' % (antes // 1024, depois // 1024))
    for nome, n in feitos:
        print('  assets/%s (%d KB)' % (nome, n // 1024))


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')
