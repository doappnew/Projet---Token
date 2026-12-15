// Réveil automatique : le serveur s'appelle lui-même toutes les 5 minutes
// pour éviter la mise en veille de l'offre gratuite de Render (après ~15 min sans visite).
//
// Limite : si l'instance est déjà endormie (redémarrage, déploiement), ce code ne peut pas
// la réveiller. Doublez-le avec un service externe (cron-job.org, UptimeRobot) qui appelle
// /api/health toutes les 5 minutes.

const INTERVAL_MS = Number(process.env.KEEP_ALIVE_INTERVAL_MS) || 5 * 60 * 1000;
const TIMEOUT_MS = 20 * 1000;

export function startKeepAlive() {
  if (process.env.KEEP_ALIVE === 'false') {
    console.log('keepalive: désactivé (KEEP_ALIVE=false)');
    return;
  }

  // RENDER_EXTERNAL_URL est fournie automatiquement par Render.
  const base = process.env.KEEP_ALIVE_URL || process.env.RENDER_EXTERNAL_URL;
  if (!base) {
    console.log('keepalive: inactif (aucune adresse publique connue, normal en local)');
    return;
  }

  const url = `${base.replace(/\/$/, '')}/api/health`;

  const ping = async () => {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) console.log(`keepalive: réponse ${res.status}`);
    } catch (err) {
      console.log(`keepalive: échec (${err.name})`);
    }
  };

  setInterval(ping, INTERVAL_MS);
  console.log(`keepalive: actif, appel de ${url} toutes les ${INTERVAL_MS / 60000} min`);
}
