#!/usr/bin/env python3
"""Einmaliger Import der animierten Pokémon-Bilder in den Supabase-Speicher (läuft in GitHub Actions).

Quelle 1: Pokewiki (große 3D-GIFs aus Schwert/Schild): Datei:Pokémonsprite_NNN_SWSH.gif / _Schillernd_SWSH.gif
Quelle 2: Pokémon Showdown (animierte 3D-GIFs), falls Pokewiki nichts hat
Schonend: ein Abruf pro Sekunde, jede Datei nur einmal. Bilder werden auf MAX_PX verkleinert und zu animiertem WebP
umgewandelt, wenn das kleiner ist (parallel zum Download). Zusätzlich ein 96-px-Standbild für Listen.

Umgebung: SUPABASE_URL, SUPABASE_SERVICE_KEY (Upload), optional OFFSET, LIMIT, MAX_PX (Standard 320)
Ausgabe: out/sprites.sql (Updates für pokemon_species), out/report.md
"""
import json, os, re, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

UA = 'Arise-Sprite-Import/1.0 (privates Projekt, einmaliger Import)'
WIKI = 'https://www.pokewiki.de/api.php'
SHOWDOWN = 'https://play.pokemonshowdown.com/sprites'
BUCKET_PATH = 'pokemon/sprites'
OUT = 'out'
os.makedirs(f'{OUT}/files', exist_ok=True)


def http(url, method='GET', data=None, headers=None, timeout=60):
    req = urllib.request.Request(url, data=data, method=method, headers={'User-Agent': UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def wiki_urls(titles):
    """Pokewiki-API: Datei-URLs für bis zu 50 Titel"""
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|size', 'titles': '|'.join(titles)})
    data = json.loads(http(f'{WIKI}?{q}'))
    norm = {n['to']: n['from'] for n in data['query'].get('normalized', [])}
    res = {}
    for p in data['query']['pages'].values():
        title = norm.get(p['title'], p['title'])
        if 'imageinfo' in p:
            res[title] = p['imageinfo'][0]['url']
    return res


def showdown_id(name_en):
    return re.sub(r'[^a-z0-9]', '', name_en.lower())


def fetch(url, path):
    try:
        body = http(url)
    except Exception:
        return False
    if not body.startswith(b'GIF8'):
        return False
    open(path, 'wb').write(body)
    return True


MAX_PX = int(os.environ.get('MAX_PX') or 320)


def run(*cmd):
    return subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0


def shrink(gif):
    """Verkleinern (gifsicle) und als animiertes WebP speichern, falls kleiner"""
    small = gif[:-4] + '.s.gif'
    if not run('gifsicle', '--resize-fit', f'{MAX_PX}x{MAX_PX}', '-O2', gif, '-o', small):
        small = gif
    webp = gif[:-4] + '.webp'
    if run('gif2webp', '-lossy', '-q', '78', '-m', '4', '-mt', small, '-o', webp) and os.path.getsize(webp) < os.path.getsize(small):
        return webp
    final = gif[:-4] + '.r.gif'
    os.replace(small, final)
    return final


def thumb(gif):
    """Erstes Bild, 96 px, als WebP"""
    t = gif[:-4] + '.t.gif'
    out = gif[:-4].replace('-shiny', '') + '-thumb.webp'
    if run('gifsicle', '--resize-fit', '96x96', gif, '#0', '-o', t) and run('gif2webp', '-q', '80', t, '-o', out):
        return out
    return None


def upload(path, base, key, name=None):
    name = name or os.path.basename(path).replace('.r.gif', '.gif')
    ctype = 'image/webp' if name.endswith('.webp') else 'image/gif'
    http(f'{base}/storage/v1/object/assets/{BUCKET_PATH}/{name}', 'POST', open(path, 'rb').read(),
         {'Authorization': f'Bearer {key}', 'apikey': key, 'Content-Type': ctype, 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000'})
    return f'{base}/storage/v1/object/public/assets/{BUCKET_PATH}/{name}'


def main():
    base, key = os.environ['SUPABASE_URL'].rstrip('/'), os.environ['SUPABASE_SERVICE_KEY']
    species = json.load(open('content/pokemon.json', encoding='utf-8'))
    offset, limit = int(os.environ.get('OFFSET') or 0), int(os.environ.get('LIMIT') or 0)
    species = species[offset:offset + limit] if limit else species[offset:]
    t0 = time.time()

    # 1) Pokewiki-URLs in Stapeln abfragen
    want = {}
    for sp in species:
        n = f"{sp['dex']:03d}"
        want[sp['dex']] = (f'Datei:Pokémonsprite {n} SWSH.gif', f'Datei:Pokémonsprite {n} Schillernd SWSH.gif')
    titles = [t for pair in want.values() for t in pair]
    found = {}
    for i in range(0, len(titles), 50):
        found.update(wiki_urls(titles[i:i + 50]))
        time.sleep(1)

    stamp = int(time.time())
    pool = ThreadPoolExecutor(4)

    def process(gif, shiny):
        files = [shrink(gif)]
        th = None if shiny else thumb(gif)
        url = upload(files[0], base, key) + f'?v={stamp}'
        turl = upload(th, base, key) + f'?v={stamp}' if th else None
        return url, turl, os.path.getsize(files[0]) + (os.path.getsize(th) if th else 0)

    jobs = []
    for sp in species:
        dex = sp['dex']
        for shiny, title in zip((False, True), want[dex]):
            gif = f"{OUT}/files/{dex}{'-shiny' if shiny else ''}.gif"
            ok, source = False, None
            if title in found:
                ok = fetch(found[title], gif); source = 'Pokewiki (Schwert/Schild)'
                time.sleep(1)
            if not ok:
                ok = fetch(f"{SHOWDOWN}/{'ani-shiny' if shiny else 'ani'}/{showdown_id(sp['name_en'])}.gif", gif); source = 'Pokémon Showdown'
                time.sleep(0.3)
            jobs.append((sp, shiny, source if ok else None, pool.submit(process, gif, shiny) if ok else None))

    sql, rows, total, res = [], [], 0, {}
    for sp, shiny, source, fut in jobs:
        r = res.setdefault(sp['dex'], {'sp': sp})
        if fut:
            url, turl, size = fut.result()
            total += size
            r['shiny' if shiny else 'normal'] = (url, source)
            if turl: r['thumb'] = turl
    q = lambda v: 'null' if v is None else "'" + v.replace("'", "''") + "'"
    for dex, r in res.items():
        n, s_, sp = r.get('normal'), r.get('shiny'), r['sp']
        sql.append(f"update pokemon_species set sprite_url = {q(n and n[0])}, sprite_shiny_url = {q(s_ and s_[0])}, thumb_url = {q(r.get('thumb'))}, "
                   f"sprite_source = {q(n and n[1])}, updated_at = now() where dex = {dex};")
        rows.append((dex, sp['name_de'], n[1] if n else 'fehlt', s_[1] if s_ else 'fehlt'))
        print(f"{dex:4d} {sp['name_de']:<16} normal: {rows[-1][2]:<26} shiny: {rows[-1][3]}", flush=True)

    open(f'{OUT}/sprites.sql', 'w').write('begin;\n' + '\n'.join(sql) + '\ncommit;\n')
    miss = [r for r in rows if 'fehlt' in (r[2], r[3])]
    rep = [f'# Bild-Import', f'{len(rows)} Pokémon, {total / 1e6:.1f} MB gespeichert, {(time.time() - t0) / 60:.1f} Minuten.', '',
           f"Pokewiki: {sum(r[2].startswith('Pokewiki') for r in rows)} normal, {sum(r[3].startswith('Pokewiki') for r in rows)} Shiny",
           f"Showdown: {sum(r[2].startswith('Pokémon') for r in rows)} normal, {sum(r[3].startswith('Pokémon') for r in rows)} Shiny",
           f'Fehlend: {len(miss)}', ''] + [f'- #{d} {n}: normal {a}, Shiny {b}' for d, n, a, b in miss]
    open(f'{OUT}/report.md', 'w').write('\n'.join(rep) + '\n')
    print('\n'.join(rep))


if __name__ == '__main__':
    sys.exit(main())
