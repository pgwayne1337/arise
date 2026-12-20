#!/usr/bin/env python3
"""Einmaliger Import der animierten Pokémon-Bilder in den Supabase-Speicher (läuft in GitHub Actions).

Quelle 1: Pokewiki (große 3D-GIFs aus Schwert/Schild): Datei:Pokémonsprite_NNN_SWSH.gif / _Schillernd_SWSH.gif
Quelle 2: Pokémon Showdown (animierte 3D-GIFs), falls Pokewiki nichts hat
Schonend: ein Abruf pro Sekunde, jede Datei nur einmal. GIFs werden zu animiertem WebP umgewandelt, wenn das kleiner ist.

Umgebung: SUPABASE_URL, SUPABASE_SERVICE_KEY (Upload), optional LIMIT, ONLY_MISSING_FILE (Liste bereits importierter dex)
Ausgabe: out/sprites.sql (Updates für pokemon_species), out/report.md
"""
import json, os, re, subprocess, sys, time, urllib.parse, urllib.request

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


def to_webp(gif):
    webp = gif[:-4] + '.webp'
    r = subprocess.run(['gif2webp', '-mixed', '-q', '82', '-m', '6', '-mt', '-quiet', gif, '-o', webp])
    if r.returncode == 0 and os.path.getsize(webp) < os.path.getsize(gif):
        os.remove(gif)
        return webp
    if os.path.exists(webp): os.remove(webp)
    return gif


def upload(path, base, key):
    name = os.path.basename(path)
    ctype = 'image/webp' if name.endswith('.webp') else 'image/gif'
    http(f'{base}/storage/v1/object/assets/{BUCKET_PATH}/{name}', 'POST', open(path, 'rb').read(),
         {'Authorization': f'Bearer {key}', 'apikey': key, 'Content-Type': ctype, 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000'})
    return f'{base}/storage/v1/object/public/assets/{BUCKET_PATH}/{name}'


def main():
    base, key = os.environ['SUPABASE_URL'].rstrip('/'), os.environ['SUPABASE_SERVICE_KEY']
    species = json.load(open('content/pokemon.json', encoding='utf-8'))
    limit = int(os.environ.get('LIMIT') or 0)
    if limit: species = species[:limit]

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

    sql, rows, total = [], [], 0
    for sp in species:
        dex, src = sp['dex'], {}
        for shiny, title in zip((False, True), want[dex]):
            gif = f"{OUT}/files/{dex}{'-shiny' if shiny else ''}.gif"
            ok, source = False, None
            if title in found:
                ok = fetch(found[title], gif); source = 'Pokewiki (Schwert/Schild)'
                time.sleep(1)
            if not ok:
                sid = showdown_id(sp['name_en'])
                ok = fetch(f"{SHOWDOWN}/{'ani-shiny' if shiny else 'ani'}/{sid}.gif", gif); source = 'Pokémon Showdown'
                time.sleep(0.3)
            if ok:
                f = to_webp(gif)
                total += os.path.getsize(f)
                src['shiny' if shiny else 'normal'] = (upload(f, base, key) + f'?v={int(time.time())}', source)
        n, s = src.get('normal'), src.get('shiny')
        q = lambda v: 'null' if v is None else "'" + v.replace("'", "''") + "'"
        sql.append(f"update pokemon_species set sprite_url = {q(n and n[0])}, sprite_shiny_url = {q(s and s[0])}, "
                   f"sprite_source = {q(n and n[1])}, updated_at = now() where dex = {dex};")
        rows.append((dex, sp['name_de'], n[1] if n else 'fehlt', s[1] if s else 'fehlt'))
        print(f"{dex:4d} {sp['name_de']:<16} normal: {rows[-1][2]:<26} shiny: {rows[-1][3]}", flush=True)

    open(f'{OUT}/sprites.sql', 'w').write('begin;\n' + '\n'.join(sql) + '\ncommit;\n')
    miss = [r for r in rows if 'fehlt' in (r[2], r[3])]
    rep = [f'# Bild-Import', f'{len(rows)} Pokémon, {total / 1e6:.1f} MB gespeichert.', '',
           f"Pokewiki: {sum(r[2].startswith('Pokewiki') for r in rows)} normal, {sum(r[3].startswith('Pokewiki') for r in rows)} Shiny",
           f"Showdown: {sum(r[2].startswith('Pokémon') for r in rows)} normal, {sum(r[3].startswith('Pokémon') for r in rows)} Shiny",
           f'Fehlend: {len(miss)}', ''] + [f'- #{d} {n}: normal {a}, Shiny {b}' for d, n, a, b in miss]
    open(f'{OUT}/report.md', 'w').write('\n'.join(rep) + '\n')
    print('\n'.join(rep))


if __name__ == '__main__':
    sys.exit(main())
