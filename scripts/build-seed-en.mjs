// Génère le SQL qui ajoute la version anglaise d'un lot de questions déjà publié.
// Usage : node scripts/build-seed-en.mjs content/questions/batch-001.json content/questions/en/en-batch-001.json > supabase/seed/questions_en_batch_001.sql
// La question française sert de clé (md5), exactement comme à l'insertion : l'ordre et les index de réponse ne changent pas.
import fs from 'node:fs';

const [frFile, enFile] = process.argv.slice(2);
if (!frFile || !enFile) { console.error('Usage : node scripts/build-seed-en.mjs <fr.json> <en.json>'); process.exit(1); }
const fr = JSON.parse(fs.readFileSync(frFile, 'utf8'));
const en = JSON.parse(fs.readFileSync(enFile, 'utf8'));
if (fr.length !== en.length) throw new Error(`Longueurs différentes : ${fr.length} FR / ${en.length} EN`);
const rows = fr.map((q, i) => {
  if (!Array.isArray(en[i].options) || en[i].options.length !== 4) throw new Error(`Question ${i} : 4 options attendues`);
  return { fr_question: q.question, question: en[i].question, options: en[i].options, explanation: en[i].explanation };
});
const payload = JSON.stringify(rows);
if (payload.includes('$qb$')) throw new Error('Le contenu contient la balise réservée $qb$');
console.log(`-- Généré par scripts/build-seed-en.mjs (${enFile})
update public.questions q
set question_en = t.question, options_en = t.options, explanation_en = t.explanation
from jsonb_to_recordset($qb$${payload}$qb$::jsonb) as t(fr_question text, question text, options jsonb, explanation text)
where md5(q.question) = md5(t.fr_question);`);
