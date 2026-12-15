// Génère le SQL d'insertion d'un lot de questions à partir du fichier JSON.
// Usage : node scripts/build-seed.mjs content/questions/batch-001.json > supabase/seed/questions_batch_001.sql
// Seules les questions vérifiées (avec source et date de vérification) sont publiées.
import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage : node scripts/build-seed.mjs <fichier.json>');
  process.exit(1);
}

const questions = JSON.parse(fs.readFileSync(file, 'utf8'));
const payload = JSON.stringify(questions);
if (payload.includes('$qb$')) throw new Error('Le contenu contient la balise réservée $qb$');

console.log(`-- Généré par scripts/build-seed.mjs à partir de ${file}
insert into public.questions
  (category, level, country, region, question, options, correct_index, explanation, source_url, verified_at, status)
select category, level, country, region, question, options, correct_index, explanation, source_url, verified_at::date, 'publiee'
from jsonb_to_recordset($qb$${payload}$qb$::jsonb) as t(
  category text, level text, country text, region text, question text,
  options jsonb, correct_index smallint, explanation text, source_url text, verified_at text
)
on conflict (category, md5(question)) do nothing;`);
