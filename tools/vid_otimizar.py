#!/usr/bin/env python3
"""Equipe de vídeo da Televisão Studio.

Procura no portal os vídeos pesados (enviados do iPhone ou da câmera), gera uma
versão leve .mp4 (H.264, 30 qps, índice no começo, cores SDR) e troca o vídeo
no portal pela versão leve. O original continua guardado no servidor.

Uso: TVS_AGENT=<chave dos agentes> python3 vid_otimizar.py [pasta_de_trabalho]
Precisa de ffmpeg/ffprobe e curl.
"""
import json, os, subprocess, sys

SITE = 'https://portaltelevisaostudio.com.br'
KEY = os.environ.get('TVS_AGENT', '')
WORK = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.getcwd(), 'vid_work')
CHUNK = 1900 * 1024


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


def probe(path, entry):
    r = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=' + entry,
                        '-of', 'csv=p=0', path], capture_output=True, text=True).stdout
    return r.strip().split('\n')[0].strip(',')


def converter(src, dst):
    tr = probe(src, 'color_transfer')
    fps = probe(src, 'r_frame_rate')
    vf = [] if fps in ('30/1', '30000/1001', '25/1', '24/1', '24000/1001') else ['fps=30']
    if tr in ('arib-std-b67', 'smpte2084'):  # HDR do iPhone -> SDR com as cores certas
        vf.append('zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv')
    vf.append('format=yuv420p')
    cmd = ['ffmpeg', '-v', 'error', '-y', '-i', src, '-map', '0:v:0', '-map', '0:a:0?', '-vf', ','.join(vf),
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-maxrate', '3500k', '-bufsize', '7000k',
           '-profile:v', 'high', '-level', '4.1', '-color_primaries', 'bt709', '-color_trc', 'bt709',
           '-colorspace', 'bt709', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '128k', '-ac', '2', dst]
    subprocess.run(cmd, check=True)


def main():
    if not KEY:
        sys.exit('Defina TVS_AGENT com a chave dos agentes.')
    os.makedirs(WORK, exist_ok=True)
    r = api('vid_pendentes')
    if not r.get('ok'):
        sys.exit('Erro: %s' % r)
    pend = r.get('pendentes', [])
    print('Vídeos pesados encontrados: %d' % len(pend))
    for v in pend:
        base = os.path.basename(v['path']).rsplit('.', 1)[0]
        src = os.path.join(WORK, os.path.basename(v['path']))
        dst = os.path.join(WORK, base + '-w.mp4')
        if not os.path.exists(dst):
            if not os.path.exists(src) or os.path.getsize(src) != v['bytes']:
                subprocess.run(['curl', '-sS', '--max-time', '900', '-o', src, v['url']], check=True)
            converter(src, dst)
        tam = os.path.getsize(dst)
        if tam >= v['bytes'] * 0.9:
            print('  %s: a versão leve não ficou menor, mantido o original' % v['path'])
            continue
        n = (tam + CHUNK - 1) // CHUNK
        with open(dst, 'rb') as f:
            for i in range(n):
                part = os.path.join(WORK, 'parte.bin')
                with open(part, 'wb') as p:
                    p.write(f.read(CHUNK))
                rr = api('vid_chunk', {'path': v['path'], 'index': str(i), 'count': str(n)}, {'chunk': part})
                if not rr.get('ok'):
                    sys.exit('Erro ao enviar parte %d de %s: %s' % (i, v['path'], rr))
        rr = api('vid_trocar', {'path': v['path']})
        if rr.get('ok'):
            dims = probe(dst, 'width,height').split(',')
            try:
                w, h = int(dims[0]), int(dims[1])
                api('vid_orient', {'path': rr['novo'], 'orient': 'v' if h > w else 'h'})
            except Exception:
                pass
        print('  %s -> %s: %.1f MB -> %.1f MB (%s trocas)' % (v['path'], rr.get('novo'), v['bytes'] / 1048576,
                                                              tam / 1048576, rr.get('trocas')) if rr.get('ok') else '  ERRO %s' % rr)


if __name__ == '__main__':
    main()
