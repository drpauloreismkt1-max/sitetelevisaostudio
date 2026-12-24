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

def brand_bg():
    im = Image.new('RGB', (W, H))
    px = im.load()
    for y in range(H):
        for x in range(W):
            t = (x / W + y / H) / 2
            px[x, y] = (int(34 - 28 * t), int(19 - 15 * t), int(8 - 5 * t))
    glow = Image.new('L', (W, H), 0)
    ImageDraw.Draw(glow).ellipse((W * .92 - 650, -650, W * .92 + 650, 650), fill=150)
    glow = glow.filter(ImageFilter.GaussianBlur(160))
    im.paste(Image.new('RGB', (W, H), (255, 122, 0)), (0, 0), glow)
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
    if im is None:
        if 'bg' not in bg_cache:
            bg_cache['bg'] = brand_bg()
        im = bg_cache['bg'].copy()
    d = ImageDraw.Draw(im)
    fb, fm = 'Inter-ExtraBold.otf', 'Inter-SemiBold.otf'
    tag = (it.get('editoria') or 'Notícias').upper()
    ft = font(fb, 26); tw = d.textlength(tag, font=ft)
    d.rounded_rectangle((64, 58, 64 + tw + 44, 114), radius=28, fill=(255, 122, 0))
    d.text((86, 86), tag, font=ft, fill=(22, 7, 0), anchor='lm')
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
    d.rectangle((0, H - 14, W, H), fill=(255, 122, 0))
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
