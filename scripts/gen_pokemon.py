#!/usr/bin/env python3
"""Erzeugt content/pokemon.json: alle Pokémon aus Schwert/Schild (Galar, Insel der Rüstung, Kronen-Schneefeld)
mit Stammdaten aus dem PokeAPI-Datenarchiv (github.com/PokeAPI/api-data).

Automatisch berechnet (im GM-Bereich überschreibbar):
  auto_rank   – Seltenheit E..S: Legendär/Mysteriös = S, sonst nach Basiswert-Summe (BST)
  auto_tracks – Trainingsbereiche, deren Element gegen das Pokémon sehr effektiv ist (Typentabelle)

Aufruf: python3 scripts/gen_pokemon.py [cache-ordner]
"""
import json, os, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

BASE = 'https://raw.githubusercontent.com/PokeAPI/api-data/master/data/api/v2'
CACHE = sys.argv[1] if len(sys.argv) > 1 else '.cache/pokeapi'
OUT = os.path.join(os.path.dirname(__file__), '..', 'content', 'pokemon.json')
DEXES = {27: 'Galar', 28: 'Rüstung', 29: 'Kronen'}

# Element des Bereichs -> Angriffstyp. Reihenfolge = Anzeige.
TRACK_ATTACK = {
    'track_strength': 'fire', 'track_endurance': 'electric', 'track_weightloss': 'psychic',
    'combo_str_end': 'dark', 'combo_str_wt': 'grass', 'combo_end_wt': 'ice',
}
# Effektivität der sechs Angriffstypen (nur Abweichungen von 1)
CHART = {
    'fire': {'grass': 2, 'ice': 2, 'bug': 2, 'steel': 2, 'fire': .5, 'water': .5, 'rock': .5, 'dragon': .5},
    'electric': {'water': 2, 'flying': 2, 'electric': .5, 'grass': .5, 'dragon': .5, 'ground': 0},
    'psychic': {'fighting': 2, 'poison': 2, 'psychic': .5, 'steel': .5, 'dark': 0},
    'dark': {'psychic': 2, 'ghost': 2, 'fighting': .5, 'dark': .5, 'fairy': .5},
    'grass': {'water': 2, 'ground': 2, 'rock': 2, 'fire': .5, 'grass': .5, 'poison': .5, 'flying': .5, 'bug': .5, 'dragon': .5, 'steel': .5},
    'ice': {'grass': 2, 'ground': 2, 'flying': 2, 'dragon': 2, 'fire': .5, 'water': .5, 'ice': .5, 'steel': .5},
}
# Seltenheit nach BST: Grenzen = Quintile der Galar-Pokémon ohne Legendäre (je ca. 20 %)
RANK_BST = [(500, 'A'), (470, 'B'), (380, 'C'), (305, 'D'), (0, 'E')]
EVOLI_FAMILY = {133, 134, 135, 136, 196, 197, 470, 471, 700}


def get(path):
    f = os.path.join(CACHE, path.strip('/').replace('/', '_') + '.json')
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True)
        with urllib.request.urlopen(f'{BASE}/{path.strip("/")}/index.json', timeout=30) as r:
            open(f, 'wb').write(r.read())
    return json.load(open(f, encoding='utf-8'))


def de(entries, key='name'):
    return next((e[key] for e in entries if e['language']['name'] == 'de'), None)


def idof(url):
    return int(url.rstrip('/').split('/')[-1])


def main():
    ids, regional = set(), {}
    for d, label in DEXES.items():
        for e in get(f'pokedex/{d}')['pokemon_entries']:
            i = idof(e['pokemon_species']['url'])
            ids.add(i)
            regional.setdefault(i, f"{label} {e['entry_number']}")
    ids = sorted(ids)
    with ThreadPoolExecutor(12) as ex:
        species = dict(zip(ids, ex.map(lambda i: get(f'pokemon-species/{i}'), ids)))
        pokemon = dict(zip(ids, ex.map(lambda i: get(f'pokemon/{i}'), ids)))

    def stage(i):
        n, s = 0, species[i]
        while s['evolves_from_species'] and n < 3:
            p = idof(s['evolves_from_species']['url'])
            n += 1
            s = species.get(p) or get(f'pokemon-species/{p}')
        return n

    evolves_into = {}
    for i in ids:
        f = species[i]['evolves_from_species']
        if f: evolves_into.setdefault(idof(f['url']), []).append(i)

    out = []
    for i in ids:
        s, p = species[i], pokemon[i]
        types = [t['type']['name'] for t in sorted(p['types'], key=lambda t: t['slot'])]
        stats = {x['stat']['name']: x['base_stat'] for x in p['stats']}
        bst = sum(stats.values())
        legendary = s['is_legendary'] or s['is_mythical']
        rank = 'S' if legendary else next(r for lim, r in RANK_BST if bst >= lim)
        tracks = []
        for track, atk in TRACK_ATTACK.items():
            eff = 1.0
            for t in types: eff *= CHART[atk].get(t, 1)
            if eff >= 2: tracks.append(track)
        flav = [e['flavor_text'] for e in s['flavor_text_entries'] if e['language']['name'] == 'de' and e['version']['name'] in ('sword', 'shield')]
        out.append({
            'dex': i,
            'slug': s['name'],
            'name_de': de(s['names']),
            'name_en': next((n['name'] for n in s['names'] if n['language']['name'] == 'en'), s['name']),
            'genus_de': de(s['genera'], 'genus') or '',
            'flavor_de': ' '.join((flav[0] if flav else '').split()),
            'type1': types[0], 'type2': types[1] if len(types) > 1 else None,
            'generation': idof(s['generation']['url']),
            'is_legendary': s['is_legendary'], 'is_mythical': s['is_mythical'], 'is_baby': s['is_baby'],
            'capture_rate': s['capture_rate'], 'bst': bst,
            'stats': {'hp': stats['hp'], 'atk': stats['attack'], 'def': stats['defense'], 'spa': stats['special-attack'], 'spd': stats['special-defense'], 'spe': stats['speed']},
            'height_dm': p['height'], 'weight_hg': p['weight'],
            'color': s['color']['name'] if s['color'] else None,
            'evolution_chain_id': idof(s['evolution_chain']['url']) if s['evolution_chain'] else None,
            'evolves_from': idof(s['evolves_from_species']['url']) if s['evolves_from_species'] else None,
            'evolves_into': sorted(evolves_into.get(i, [])),
            'stage': stage(i),
            'region_dex': regional[i],
            'auto_rank': rank, 'auto_tracks': tracks,
            'starter_family': i in EVOLI_FAMILY,
        })
    json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print(f'{len(out)} Pokémon -> content/pokemon.json')


if __name__ == '__main__':
    main()
