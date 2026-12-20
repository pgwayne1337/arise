#!/usr/bin/env python3
"""Lädt die Pokémon-Rufe (OGG) aus dem PokeAPI-Archiv (github.com/PokeAPI/cries) in den Supabase-Speicher.
latest = Ruf aus aktuellen Spielen (alle), legacy = alter Ruf aus frühen Spielen (bis Generation 5).
Umgebung: SUPABASE_URL, SUPABASE_SERVICE_KEY. Ausgabe: out/cries.sql
"""
import json, os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

SRC = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon'
UA = 'Arise-Cry-Import/1.0 (privates Projekt, einmaliger Import)'


def get(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as r:
            return r.read()
    except Exception:
        return None


def main():
    base, key = os.environ['SUPABASE_URL'].rstrip('/'), os.environ['SUPABASE_SERVICE_KEY']
    stamp = int(time.time())

    def one(sp):
        urls = {}
        for kind in ('latest', 'legacy'):
            body = get(f"{SRC}/{kind}/{sp['dex']}.ogg")
            if not body: continue
            name = f"{sp['dex']}{'-legacy' if kind == 'legacy' else ''}.ogg"
            req = urllib.request.Request(f'{base}/storage/v1/object/assets/pokemon/cries/{name}', data=body, method='POST', headers={
                'Authorization': f'Bearer {key}', 'apikey': key, 'Content-Type': 'audio/ogg', 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000', 'User-Agent': UA})
            urllib.request.urlopen(req, timeout=60).read()
            urls[kind] = f'{base}/storage/v1/object/public/assets/pokemon/cries/{name}?v={stamp}'
        return sp['dex'], urls

    species = json.load(open('content/pokemon.json', encoding='utf-8'))
    with ThreadPoolExecutor(6) as ex:
        res = list(ex.map(one, species))
    q = lambda v: 'null' if v is None else f"'{v}'"
    os.makedirs('out', exist_ok=True)
    open('out/cries.sql', 'w').write('begin;\n' + '\n'.join(
        f"update pokemon_species set cry_url = {q(u.get('latest'))}, cry_legacy_url = {q(u.get('legacy'))} where dex = {d};" for d, u in res) + '\ncommit;\n')
    print(f"{sum('latest' in u for _, u in res)} aktuelle Rufe, {sum('legacy' in u for _, u in res)} alte Rufe von {len(res)} Pokémon")


if __name__ == '__main__':
    main()
