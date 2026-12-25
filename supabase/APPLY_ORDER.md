# À appliquer dans Supabase (SQL Editor), dans cet ordre
1. migrations/016_questions_en.sql        (colonnes anglaises, sans risque)
2. migrations/017_never_repeat_questions.sql (une question vue ne revient plus pour le même joueur)
3. seed/questions_batch_003.sql           (36 nouvelles questions d'histoire de l'Afrique)
4. seed/questions_en_batch_001.sql, _002.sql, _003.sql (versions anglaises)
Le site reste fonctionnel si les fichiers anglais ne sont pas encore appliqués (il sert le français).
5. migrations/020_question_ready.sql (chrono d'une question : démarre au clic « Question suivante »; sans elle, le temps reste compté dès l'envoi)
