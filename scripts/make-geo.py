# Génère les questions de géographie (capitale, pays d'une capitale, monnaie) pour les 5 continents.
# Usage : python3 scripts/make-geo.py  ->  content/questions/batch-005.json + en/en-batch-005.json
import json, random, glob, re
LV = ['debutant', 'intermediaire', 'avance', 'expert']
REG = {'afrique': 'Afrique', 'europe': 'Europe', 'asie': 'Asie', 'ameriques': 'Amériques', 'oceanie': 'Océanie'}
CAP_LV = {1: 'debutant', 2: 'intermediaire', 3: 'avance', 4: 'expert'}
REV_LV = {1: 'intermediaire', 2: 'intermediaire', 3: 'avance', 4: 'expert'}
CUR_LV = {1: 'intermediaire', 2: 'avance', 3: 'avance', 4: 'expert'}
ty = lambda s: s.replace("'", '’')
up = lambda s: s[:1].upper() + s[1:]
def de(fr):
    if fr.startswith('le '): return 'du ' + fr[3:]
    if fr.startswith('la '): return 'de la ' + fr[3:]
    if fr.startswith("l'"): return "de l'" + fr[2:]
    if fr.startswith('les '): return 'des ' + fr[4:]
    return ("d'" if fr[0] in 'AEIOUYHÉÎ' else 'de ') + fr
core = lambda s: re.sub(r"^(le |la |les |l')", '', s)
rows = []
for line in open('scripts/geo-data.txt', encoding='utf8'):
    line = line.strip()
    if not line or line.startswith('#'): continue
    p = [x.strip() for x in line.split('|')]
    assert len(p) == 8, line
    t = p[1]; official = t.endswith('o'); tier = int(t[0])
    rows.append(dict(cont=p[0], tier=tier, off=official, fr=p[2], en=p[3], cf=p[4], ce=p[5], rf=p[6], re=p[7]))
existing = set()
for f in glob.glob('content/questions/batch-00[1-4].json'):
    for q in json.load(open(f, encoding='utf8')): existing.add((q['category'], q['question']))
fr_out, en_out = [], []
def add(cat, lv, country, qf, qe, ans, wrong, ef, ee, wiki):
    qf = ty(qf)
    if (cat, qf) in existing: return
    opts = [ans] + wrong
    rnd = random.Random(f'{cat}-{qf}')
    order = list(range(4)); rnd.shuffle(order)
    sh = [opts[k] for k in order]
    fr_out.append({'category': cat, 'level': lv, 'country': country, 'region': REG[cat], 'question': qf,
                   'options': [ty(o[0]) for o in sh], 'correct_index': order.index(0), 'explanation': ty(ef),
                   'source_url': 'https://en.wikipedia.org/wiki/' + wiki.replace(' ', '_'), 'verified_at': None})
    en_out.append({'question': qe, 'options': [o[1] for o in sh], 'explanation': ee})
def pick(pool, ans_key, k, rnd, near=None):
    c = [x for x in pool if x[0] != ans_key[0] and x[1] != ans_key[1]]
    seen, out = set(), []
    rnd.shuffle(c)
    if near is not None: c.sort(key=lambda x: abs(x[2] - near))
    for x in c:
        if x[0] in seen: continue
        seen.add(x[0]); out.append(x[:2])
        if len(out) == k: break
    return out
for cont in REG:
    cs = [r for r in rows if r['cont'] == cont]
    caps = [(r['cf'], r['ce'], r['tier']) for r in cs if r['cf']]
    ctys = [(up(r['fr']), up(r['en']), r['tier']) for r in cs]
    curs = [(up(r['rf']), up(r['re']), r['tier']) for r in cs if r['rf']]
    gcur = [(up(r['rf']), up(r['re']), 1) for r in rows if r['rf'] and r['cont'] != cont]
    for r in cs:
        rnd = random.Random(r['en'] + cont)
        wiki = r['en'][4:] if r['en'].startswith('the ') else r['en']
        if r['cf']:
            adj_f = 'capitale officielle' if r['off'] else 'capitale'; adj_e = 'official capital' if r['off'] else 'capital'
            w = pick(caps, (r['cf'], r['ce']), 3, rnd, near=r['tier'])
            add(cont, CAP_LV[r['tier']], up(r['fr']), f"Quelle est la {adj_f} {de(r['fr'])} ?", f"What is the {adj_e} of {r['en']}?",
                (r['cf'], r['ce']), w, f"La {adj_f} {de(r['fr'])} est {r['cf']}.", f"The {adj_e} of {r['en']} is {r['ce']}.", wiki)
            if core(r['cf']).lower() != core(r['fr']).lower():
                w = pick(ctys, (up(r['fr']), up(r['en'])), 3, rnd, near=r['tier'])
                add(cont, REV_LV[r['tier']], up(r['fr']), f"{r['cf']} est la {adj_f} de quel {'pays ou territoire' if cont == 'oceanie' else 'pays'} ?", f"{r['ce']} is the {adj_e} of which {'country or territory' if cont == 'oceanie' else 'country'}?",
                    (up(r['fr']), up(r['en'])), w, f"{r['cf']} est la {adj_f} {de(r['fr'])}.", f"{r['ce']} is the {adj_e} of {r['en']}.", wiki)
        if r['rf']:
            w = pick(curs + gcur, (up(r['rf']), up(r['re'])), 3, rnd, near=r['tier'])
            add(cont, CUR_LV[r['tier']], up(r['fr']), f"Quelle est la monnaie officielle {de(r['fr'])} ?", f"What is the official currency of {r['en']}?",
                (up(r['rf']), up(r['re'])), w, f"{up(r['rf'])} est la monnaie officielle {de(r['fr'])}.", f"{up(r['re'])} is the official currency of {r['en']}.", wiki)
json.dump(fr_out, open('content/questions/batch-005.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
json.dump(en_out, open('content/questions/en/en-batch-005.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
from collections import Counter
print(len(fr_out), Counter(q['category'] for q in fr_out)); print(Counter((q['level']) for q in fr_out))
for q in fr_out[:3] + fr_out[-3:]: print(q['question'], q['options'], q['correct_index'])
