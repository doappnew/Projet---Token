# Outils communs de génération de lots de questions (FR + EN).
import json, random
L = {'d': 'debutant', 'i': 'intermediaire', 'a': 'avance', 'e': 'expert'}
W = 'https://en.wikipedia.org/wiki/'
def split(o):
    if '|' in o:
        a, b = o.split('|', 1); return a, b
    return o, o
def build(D, batch, expect=None):
    fr_out, en_out = [], []
    for cat, (region, rows) in D.items():
        if expect: assert len(rows) == expect, (cat, len(rows))
        seen = set()
        for n, r in enumerate(rows):
            lv, theme, qf, qe, ans, wr, ef, ee, wiki = r
            assert len(wr) == 3 and qf not in seen, (cat, qf); seen.add(qf)
            opts = [ans] + wr
            rnd = random.Random(f'{cat}-{qf}')
            order = list(range(4)); rnd.shuffle(order)
            sh = [opts[k] for k in order]
            assert len({split(o)[0] for o in sh}) == 4, (qf, sh)
            fr_out.append({'category': cat, 'level': L[lv], 'country': theme, 'region': region, 'question': qf,
                           'options': [split(o)[0] for o in sh], 'correct_index': order.index(0), 'explanation': ef,
                           'source_url': W + wiki, 'verified_at': None})
            en_out.append({'question': qe, 'options': [split(o)[1] for o in sh], 'explanation': ee})
    json.dump(fr_out, open(f'content/questions/{batch}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    json.dump(en_out, open(f'content/questions/en/en-{batch}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    from collections import Counter
    print(batch, len(fr_out), dict(Counter(q['category'] for q in fr_out)), dict(Counter(q['level'] for q in fr_out)))
