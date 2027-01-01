#!/usr/bin/env python3
"""STUDIO NA MÍDIA · Editor de vídeo da Televisão Studio.

Monta o Reels (1080x1920) dos conteúdos do dia que estão esperando vídeo:
o vídeo do estúdio entra dentro da moldura de televisão da marca (laranja e prata,
com antenas), com o gancho e o subtítulo embaixo, e termina com 3 segundos de
encerramento ("VENHA GRAVAR NA TELEVISÃO STUDIO!"). Depois envia o MP4 ao portal.

Uso: TVS_AGENT=<chave dos agentes> python3 sm_reels.py [pasta_de_trabalho]
Precisa de ffmpeg/ffprobe, curl e Pillow.
"""
import json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SITE = 'https://portaltelevisaostudio.com.br'
KEY = os.environ.get('TVS_AGENT', '')
WORK = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.getcwd(), 'sm_work')
W, H = 1080, 1920
SX, SY, SW, SH = 110, 360, 860, 1060  # tela da TV (onde o vídeo aparece)
CHUNK = 1900 * 1024
MAXD = 27.0


def api(action, form=None, files=None):
    cmd = ['curl', '-sS', '--max-time', '600', '-X', 'POST', '-H', 'X-Tvs-Agent: ' + KEY]
    for k, v in (form or {}).items():
        cmd += ['--form-string', '%s=%s' % (k, v)]
    for k, v in (files or {}).items():
        cmd += ['-F', '%s=@%s;type=application/octet-stream' % (k, v)]
    cmd.append('%s/api.php?a=%s' % (SITE, action))
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    try:
        return json.loads(out)
    except Exception:
        return {'ok': False, 'error': out[:300]}


def baixar(url, dst):
    if not os.path.exists(dst):
        subprocess.run(['curl', '-sS', '--max-time', '900', '-o', dst, url], check=True)
    return dst


def fonte(nome, tam):
    return ImageFont.truetype(os.path.join(WORK, nome), tam)


def quebra(d, txt, f, larg, maxl):
    pal, linhas, cur = txt.split(), [], ''
    for p in pal:
        t = (cur + ' ' + p).strip()
        if d.textlength(t, font=f) > larg and cur:
            linhas.append(cur); cur = p
        else:
            cur = t
    if cur:
        linhas.append(cur)
    if len(linhas) > maxl:
        linhas = linhas[:maxl]; linhas[-1] = linhas[-1].rstrip(' ,.;:') + '…'
    return linhas


def caber(d, txt, nome, larg, maxl, tam, minimo):
    for t in range(tam, minimo - 1, -4):
        f = fonte(nome, t); L = quebra(d, txt, f, larg, 99)
        if len(L) <= maxl:
            return f, L
    f = fonte(nome, minimo)
    return f, quebra(d, txt, f, larg, maxl)


def fundo():
    im = Image.new('RGB', (W, H), (5, 5, 7))
    glow = Image.new('RGB', (W, H), (0, 0, 0)); g = ImageDraw.Draw(glow)
    g.ellipse((W - 700, -500, W + 700, 700), fill=(120, 55, 0)); g.ellipse((-700, H - 700, 600, H + 600), fill=(70, 30, 0))
    glow = glow.filter(ImageFilter.GaussianBlur(220))
    return Image.blend(im, glow, 0.9).convert('RGBA')


def moldura(im, x, y, w, h, raio=70, borda=34):
    """Moldura da TV da marca: metade laranja, metade prata, com antenas."""
    d = ImageDraw.Draw(im)
    cx = x + w // 2
    for ax in (cx - 110, cx + 110):  # antenas
        bx = ax - 90 if ax < cx else ax + 90
        d.line((ax, y - borda, bx, y - borda - 95), fill=(201, 203, 209), width=14)
        d.ellipse((bx - 22, y - borda - 117, bx + 22, y - borda - 73), fill=(232, 233, 238))
    d.ellipse((cx - 60, y - borda - 38, cx + 60, y - borda + 30), fill=(210, 212, 218))
    grad = Image.new('RGBA', (w + 2 * borda, h + 2 * borda))
    gd = ImageDraw.Draw(grad)
    gw = w + 2 * borda
    for i in range(gw):
        t = i / gw
        if t < .48:
            k = t / .48; c = (255, int(179 - 118 * k), int(0 + 0 * k))
        elif t < .52:
            c = (201, 203, 209)
        else:
            k = (t - .52) / .48; c = (int(201 + 43 * k), int(203 + 41 * k), int(209 + 37 * k))
        gd.line((i, 0, i, h + 2 * borda), fill=c + (255,))
    m = Image.new('L', grad.size, 0); md = ImageDraw.Draw(m)
    md.rounded_rectangle((0, 0, grad.size[0] - 1, grad.size[1] - 1), raio + borda, fill=255)
    md.rounded_rectangle((borda, borda, borda + w, borda + h), raio, fill=0)
    im.paste(grad, (x - borda, y - borda), m)


def logo_marca(im, x, y, s):
    lg = os.path.join(WORK, 'logo.png')
    if os.path.exists(lg):
        L = Image.open(lg).convert('RGBA').resize((s, s))
        im.alpha_composite(L, (x, y))
    d = ImageDraw.Draw(im)
    d.text((x + s + 16, y + int(s * .16)), 'Televisão', font=fonte('semi.otf', int(s * .26)), fill='white')
    d.text((x + s + 16, y + int(s * .46)), 'Studio', font=fonte('bold.otf', int(s * .38)), fill='white')


def capa(c, dst):
    im = fundo(); d = ImageDraw.Draw(im)
    logo_marca(im, 72, 70, 96)
    f = fonte('bold.otf', 30); t = 'STUDIO NA MÍDIA'; tw = d.textlength(t, font=f)
    d.rounded_rectangle((W - 72 - tw - 56, 92, W - 72, 150), 29, fill=(255, 122, 0)); d.text((W - 72 - tw - 28, 104), t, font=f, fill='black')
    moldura(im, SX, SY, SW, SH)
    # buraco transparente na tela (o vídeo aparece por trás)
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).rounded_rectangle((SX, SY, SX + SW, SY + SH), 70, fill=255)
    im.putalpha(Image.eval(m, lambda v: 255 - v))
    d = ImageDraw.Draw(im)
    y = SY + SH + 70
    f1, L1 = caber(d, c.get('gancho', ''), 'bold.otf', W - 144, 3, 76, 50)
    for l in L1:
        d.text((72, y), l, font=f1, fill='white'); y += int(f1.size * 1.12)
    if c.get('sub'):
        f2, L2 = caber(d, c['sub'], 'semi.otf', W - 144, 2, 40, 32)
        y += 10
        for l in L2:
            if y + f2.size * 1.2 < H - 125:
                d.text((72, y), l, font=f2, fill=(201, 203, 209)); y += int(f2.size * 1.3)
    d.text((72, H - 110), 'portaltelevisaostudio.com.br/studio', font=fonte('bold.otf', 38), fill=(255, 154, 46))
    im.save(dst)


def encerramento(dst):
    im = fundo(); d = ImageDraw.Draw(im)
    moldura(im, 190, 520, 700, 520, raio=60, borda=30)
    d.rounded_rectangle((190, 520, 890, 1040), 60, fill=(0, 0, 0))
    lg = os.path.join(WORK, 'logo.png')
    if os.path.exists(lg):
        im.alpha_composite(Image.open(lg).convert('RGBA').resize((360, 360)), (360, 600))
    d = ImageDraw.Draw(im)
    f = fonte('bold.otf', 78)
    for i, l in enumerate(['VENHA GRAVAR NA', 'TELEVISÃO STUDIO!']):
        tw = d.textlength(l, font=f); d.text(((W - tw) / 2, 1160 + i * 96), l, font=f, fill='white' if i == 0 else (255, 154, 46))
    f2 = fonte('semi.otf', 40); t = 'Podcast · Programas · Conteúdo para redes sociais'; tw = d.textlength(t, font=f2)
    d.text(((W - tw) / 2, 1390), t, font=f2, fill=(201, 203, 209))
    f3 = fonte('bold.otf', 44); t = 'portaltelevisaostudio.com.br/studio'; tw = d.textlength(t, font=f3)
    d.text(((W - tw) / 2, 1500), t, font=f3, fill=(255, 154, 46))
    im.convert('RGB').save(dst)


def probe(path, entry, stream='v:0'):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', stream, '-show_entries', 'stream=' + entry,
                        '-of', 'csv=p=0', path], capture_output=True, text=True).stdout
    return r.strip().split('\n')[0].strip(',')


def duracao(path):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path], capture_output=True, text=True).stdout
    try:
        return float(r.strip())
    except Exception:
        return MAXD


def montar(src, over, fim, dst):
    D = min(MAXD, max(3.0, duracao(src)))
    tr = probe(src, 'color_transfer')
    hdr = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,' if tr in ('arib-std-b67', 'smpte2084') else ''
    tem_audio = probe(src, 'codec_type', 'a:0') == 'audio'
    main = os.path.join(WORK, 'main.mp4'); endv = os.path.join(WORK, 'fim.mp4')
    fc = ('color=c=black:s=%dx%d:r=30:d=%.2f[base];[0:v]%sscale=%d:%d:force_original_aspect_ratio=increase,crop=%d:%d,setsar=1,fps=30[v];'
          '[base][v]overlay=%d:%d[b2];[b2][1:v]overlay=0:0,format=yuv420p[m]') % (W, H, D, hdr, SW, SH, SW, SH, SX, SY)
    cmd = ['ffmpeg', '-v', 'error', '-y', '-i', src, '-loop', '1', '-i', over]
    if not tem_audio:
        cmd += ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']
    cmd += ['-filter_complex', fc, '-map', '[m]', '-map', '0:a:0' if tem_audio else '2:a', '-t', '%.2f' % D,
            '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-r', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', main]
    subprocess.run(cmd, check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-i', fim, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-t', '3',
                    '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-r', '30', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2', endv], check=True)
    lista = os.path.join(WORK, 'lista.txt')
    with open(lista, 'w') as f:
        f.write("file '%s'\nfile '%s'\n" % (main, endv))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lista, '-c', 'copy', '-movflags', '+faststart', dst], check=True)


def enviar(cid, arq):
    tam = os.path.getsize(arq); n = (tam + CHUNK - 1) // CHUNK
    with open(arq, 'rb') as f:
        for i in range(n):
            part = os.path.join(WORK, 'parte.bin')
            with open(part, 'wb') as p:
                p.write(f.read(CHUNK))
            r = api('sm_reels_chunk', {'id': cid, 'index': str(i), 'count': str(n)}, {'chunk': part})
            if not r.get('ok'):
                raise RuntimeError('parte %d: %s' % (i, r))
    return api('sm_reels_done', {'id': cid})


def main():
    if not KEY:
        sys.exit('Defina TVS_AGENT com a chave dos agentes.')
    os.makedirs(WORK, exist_ok=True)
    baixar(SITE + '/fonts/Inter-ExtraBold.otf', os.path.join(WORK, 'bold.otf'))
    baixar(SITE + '/fonts/Inter-SemiBold.otf', os.path.join(WORK, 'semi.otf'))
    baixar(SITE + '/logo.png', os.path.join(WORK, 'logo.png'))
    r = api('sm_agent_state')
    if not r.get('ok'):
        sys.exit('Erro: %s' % r)
    pend = [p for p in r.get('reelsPendentes', []) if p.get('video')]
    if not pend:
        print('Nenhum Reels para montar.'); return
    for c in pend:
        src = baixar(c['video'], os.path.join(WORK, c['id'] + '-src' + os.path.splitext(c['video'])[1]))
        over = os.path.join(WORK, c['id'] + '-capa.png'); fim = os.path.join(WORK, 'encerramento.png'); dst = os.path.join(WORK, c['id'] + '-reels.mp4')
        capa(c, over); encerramento(fim); montar(src, over, fim, dst)
        rr = enviar(c['id'], dst)
        print('Reels %s: %s (%.1f MB)' % (c['id'], 'enviado' if rr.get('ok') else 'ERRO %s' % rr, os.path.getsize(dst) / 1048576))


if __name__ == '__main__':
    main()
