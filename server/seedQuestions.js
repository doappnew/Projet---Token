// Ajoute au démarrage les questions des lots de contenu qui manquent en base (sans jamais modifier l'existant).
// Idempotent : une question déjà présente (même catégorie, même texte) est ignorée ; l'anglais n'est ajouté que s'il manque.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'content', 'questions');
export const SEED_BATCHES = ['batch-001', 'batch-002', 'batch-003', 'batch-004'];

export async function seedQuestions(supabase, log = console.log) {
  for (const name of SEED_BATCHES) {
    try {
      const fr = JSON.parse(fs.readFileSync(path.join(root, `${name}.json`), 'utf8'));
      const en = JSON.parse(fs.readFileSync(path.join(root, 'en', `en-${name}.json`), 'utf8'));
      const cats = [...new Set(fr.map((q) => q.category))];
      const { data: have, error } = await supabase.from('questions').select('id, category, question, question_en').in('category', cats);
      if (error) throw error;
      const key = (c, q) => `${c}\u0000${q}`;
      const present = new Map((have || []).map((r) => [key(r.category, r.question), r]));
      const missing = fr.filter((q) => !present.has(key(q.category, q.question)));
      for (let i = 0; i < missing.length; i += 40) {
        const rows = missing.slice(i, i + 40).map((q) => ({ ...q, status: 'publiee' }));
        const { error: e } = await supabase.from('questions').insert(rows);
        if (e) throw e;
      }
      const { data: all } = await supabase.from('questions').select('id, category, question, question_en').in('category', cats);
      const byKey = new Map((all || []).map((r) => [key(r.category, r.question), r]));
      let filled = 0;
      for (let i = 0; i < fr.length; i += 1) {
        const row = byKey.get(key(fr[i].category, fr[i].question));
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
