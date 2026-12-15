# Quiz Pi

Plateforme de quiz et de défis pour Pi Browser (connexion Pi, points de progression, classements).

## Structure

- `server/` : serveur Express (API, connexion Pi, réveil automatique)
- `client/` : site React + Vite
- `supabase/migrations/` : schéma de la base de données

## Variables d'environnement (serveur)

| Variable | Rôle |
| --- | --- |
| `SUPABASE_URL` | Adresse du projet Supabase |
| `SUPABASE_SERVICE_KEY` | Clé service Supabase (serveur uniquement, jamais dans le site) |
| `JWT_SECRET` | Secret long et aléatoire pour signer les sessions |
| `PI_VALIDATION_KEY` | Clé de vérification du domaine donnée par le Pi Developer Portal |
| `PI_API_KEY` | Clé API Pi de cette app (utilisée à l'étape paiements) |
| `KEEP_ALIVE` | `false` pour désactiver le réveil automatique (actif par défaut) |

## Réveil automatique

Le serveur appelle `/api/health` toutes les 5 minutes via l'adresse publique fournie par Render
(`RENDER_EXTERNAL_URL`). Doublez-le avec un service externe (cron-job.org ou UptimeRobot) :
une instance déjà endormie ne peut pas se réveiller seule.

## Render

- Build : `npm install && npm run build`
- Start : `npm start`
- Node 22
