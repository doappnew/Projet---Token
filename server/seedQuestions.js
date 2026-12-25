// Ajoute au démarrage les questions des lots de contenu qui manquent en base (sans jamais modifier l'existant).
// Idempotent : une question déjà présente (même catégorie, même texte) est ignorée ; l'anglais n'est complété que s'il manque.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'questions');
export const SEED_BATCHES = ['batch-001', 'batch-002', 'batch-003', 'batch-004', 'batch-005', 'batch-006', 'batch-007', 'batch-008', 'batch-009', 'batch-010'];

async function fetchAll(supabase, cats) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('questions').select('id, category, question, question_en').in('category', cats).order('id').range(from, from + 999);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export async function seedQuestions(supabase, log = console.log) {
  for (const name of SEED_BATCHES) {
    try {
      const fr = JSON.parse(fs.readFileSync(path.join(root, `${name}.json`), 'utf8'));
      const en = JSON.parse(fs.readFileSync(path.join(root, 'en', `en-${name}.json`), 'utf8'));
      const cats = [...new Set(fr.map((q) => q.category))];
      const key = (c, q) => `${c}\u0000${q}`;
      const have = new Map((await fetchAll(supabase, cats)).map((r) => [key(r.category, r.question), r]));
      const missing = [];
      fr.forEach((q, i) => { if (!have.has(key(q.category, q.question))) missing.push({ ...q, status: 'publiee', question_en: en[i].question, options_en: en[i].options, explanation_en: en[i].explanation }); });
      for (let i = 0; i < missing.length; i += 100) {
        const { error: e } = await supabase.from('questions').insert(missing.slice(i, i + 100));
        if (e) throw e;
      }
      let filled = 0;
      for (let i = 0; i < fr.length; i += 1) {
        const row = have.get(key(fr[i].category, fr[i].question));
        if (!row || row.question_en) continue;
        const { error: e } = await supabase.from('questions')
          .update({ question_en: en[i].question, options_en: en[i].options, explanation_en: en[i].explanation }).eq('id', row.id);
        if (!e) filled += 1;
      }
      log(`questions ${name}: ${missing.length} ajoutée(s), ${filled} traduction(s) EN ajoutée(s)`);
    } catch (e) {
      log(`questions ${name}: échec (${e?.message || e})`);
    }
  }
}
