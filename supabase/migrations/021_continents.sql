-- Nouvelles catégories : continents (Europe, Asie, Océanie, Amériques).
alter table public.questions drop constraint if exists questions_category_check;
alter table public.questions add constraint questions_category_check
  check (category in ('culture','afrique','europe','asie','oceanie','ameriques','sciences','sport','histoire','crypto'));
