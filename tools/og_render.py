#!/usr/bin/env python3
"""Equipe de imagens do portal Televisão Studio: gera o JPG 1200x675 de cada matéria que ainda não tem
(para Google Notícias, Discover e WhatsApp) e envia ao portal. Uso: TVS_AGENT=<chave> python3 og_render.py [limite]"""
import base64, io, json, os, sys, urllib.request
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SITE = 'https://portaltelevisaostudio.com.br'
KEY = os.environ.get('TVS_AGENT', '')
LIM = int(sys.argv[1]) if len(sys.argv) > 1 else 120
W, H = 1200, 675

def req(path, data=None, raw=False):
    r = urllib.request.Request(SITE + path, data=data, headers={'X-Tvs-Agent': KEY, 'Content-Type': 'application/json', 'User-Agent': 'TVS-Imagens/1.0'})
    with urllib.request.urlopen(r, timeout=60) as f:
        b = f.read()
    return b if raw else json.loads(b)

def font(name, size, cache={}):
    if name not in cache:
        p = '/tmp/' + name
        if not os.path.exists(p):
            open(p, 'wb').write(req('/fonts/' + name, raw=True))
        cache[name] = p
    return ImageFont.truetype(cache[name], size)

# cor de cada departamento (aprovada pelo dono em 30/12/2026); a marca TELEVISÃO STUDIO continua laranja em todas
# dep: (fundo A, fundo B, brilho, faixa cor 1, faixa cor 2, texto da faixa)
TEMAS = {
    'rd': ((34, 19, 8), (8, 6, 5), (255, 122, 0), (255, 179, 0), (255, 122, 0), (22, 7, 0)),
    'pl': ((40, 8, 6), (10, 4, 4), (255, 45, 20), (255, 90, 40), (220, 20, 20), (255, 255, 255)),
    'bm': ((10, 16, 40), (4, 6, 14), (40, 90, 220), (233, 196, 106), (201, 162, 39), (14, 10, 0)),
    'sj': ((36, 20, 8), (10, 7, 4), (200, 120, 40), (240, 190, 110), (160, 92, 30), (255, 255, 255)),
    'pr': ((24, 14, 44), (7, 5, 14), (139, 107, 255), (190, 170, 255), (110, 80, 240), (255, 255, 255)),
    'dm2': ((8, 22, 46), (4, 7, 14), (47, 140, 255), (95, 211, 255), (11, 79, 214), (255, 255, 255)),
    'sb': ((6, 34, 24), (4, 10, 8), (25, 195, 125), (124, 240, 185), (6, 122, 74), (255, 255, 255)),
    'fm': ((30, 8, 36), (10, 5, 18), (255, 45, 135), (255, 45, 135), (180, 60, 255), (255, 255, 255)),
    'cul': ((6, 30, 32), (4, 9, 10), (20, 184, 166), (110, 231, 210), (13, 128, 118), (255, 255, 255)),
}

def grad(w, h, c1, c2, horiz=True):
    g = Image.new('RGB', (256, 1))
    for i in range(256):
        t = i / 255
        g.putpixel((i, 0), tuple(int(c1[k] * (1 - t) + c2[k] * t) for k in range(3)))
    return g.resize((w, h), Image.BILINEAR)

def brand_bg(dep='rd'):
    a, b, glow_c = TEMAS.get(dep, TEMAS['rd'])[:3]
    # degradê na diagonal: monta pequeno e amplia (rápido)
    sm = Image.new('RGB', (64, 36))
    for y in range(36):
        for x in range(64):
            t = (x / 64 + y / 36) / 2
            sm.putpixel((x, y), tuple(int(a[k] * (1 - t) + b[k] * t) for k in range(3)))
    im = sm.resize((W, H), Image.BILINEAR)
    glow = Image.new('L', (W // 4, H // 4), 0)
    ImageDraw.Draw(glow).ellipse((W / 4 * .92 - 160, -160, W / 4 * .92 + 160, 160), fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(40)).resize((W, H), Image.BILINEAR)
    im.paste(Image.new('RGB', (W, H), glow_c), (0, 0), glow)
    return im

def render(it, bg_cache={}):
    im = None
    if it.get('foto'):
        try:
            ph = Image.open(io.BytesIO(req(it['foto'].replace(SITE, ''), raw=True))).convert('RGB')
            r = max(W / ph.width, H / ph.height)
            ph = ph.resize((max(W, round(ph.width * r)), max(H, round(ph.height * r))), Image.LANCZOS)
            l, t = (ph.width - W) // 2, (ph.height - H) // 2
            im = ph.crop((l, t, l + W, t + H))
            shade = Image.new('L', (1, H))
            for y in range(H):
                shade.putpixel((0, y), int(255 * min(1, 0.15 + (y / H) * 1.1)))
            im.paste(Image.new('RGB', (W, H), (8, 6, 5)), (0, 0), shade.resize((W, H)))
        except Exception:
            im = None
    dep = it.get('dep') if it.get('dep') in TEMAS else 'rd'
    T = TEMAS[dep]
    if im is None:
        if dep not in bg_cache:
            bg_cache[dep] = brand_bg(dep)
        im = bg_cache[dep].copy()
    d = ImageDraw.Draw(im)
    fb, fm = 'Inter-ExtraBold.otf', 'Inter-SemiBold.otf'
    tag = (it.get('editoria') or 'Notícias').upper()
    ft = font(fb, 26); tw = d.textlength(tag, font=ft)
    pw = int(tw + 44); pg = grad(pw, 56, T[3], T[4]); mk = Image.new('L', (pw, 56), 0)
    ImageDraw.Draw(mk).rounded_rectangle((0, 0, pw - 1, 55), radius=28, fill=255)
    im.paste(pg, (64, 58), mk)
    d.text((86, 86), tag, font=ft, fill=T[5], anchor='lm')
    title = it['title'].strip(); size = 56 if len(title) <= 80 else 48; f = font(fb, size)
    lines, cur = [], ''
    for w in title.split():
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) > W - 128 and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    if cur: lines.append(cur)
    if len(lines) > 4:
        lines = lines[:4]; lines[3] = lines[3].rstrip(' ,.;:') + '…'
    lh = int(size * 1.25); y0 = H - 120 - (len(lines) - 1) * lh
    for i, t in enumerate(lines):
        d.text((66, y0 + i * lh + 3), t, font=f, fill=(0, 0, 0), anchor='ls')
        d.text((64, y0 + i * lh), t, font=f, fill=(255, 255, 255), anchor='ls')
    d.text((64, H - 50), 'TELEVISÃO STUDIO · portaltelevisaostudio.com.br', font=font(fm, 22), fill=(255, 179, 0), anchor='ls')
    im.paste(grad(W, 14, T[3], T[4]), (0, H - 14))
    out = io.BytesIO(); im.save(out, 'JPEG', quality=84, optimize=False, progressive=True)
    return out.getvalue()

def main():
    if not KEY:
        print('Falta a chave TVS_AGENT'); return
    falt = req('/api.php?a=og_pending', b'{}')['faltam'][:LIM]
    ok = 0
    for it in falt:
        try:
            jpg = render(it)
            r = req('/api.php?a=og_upload', json.dumps({'id': it['id'], 'jpg': base64.b64encode(jpg).decode()}).encode())
            ok += 1 if r.get('ok') else 0
        except Exception as e:
            print('erro', it['id'], e)
    print(f'{ok} imagem(ns) gerada(s) de {len(falt)} pendente(s)')

if __name__ == '__main__':
    main()
