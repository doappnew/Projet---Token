// ORQIVANA - création d'un token d'ESSAI sur Pi TESTNET (aucune valeur).
// Étapes (doc officielle Pi) : trustline du Distributor, puis paiement de l'Issuer vers le Distributor.
// Les clés secrètes (S...) se lisent dans des variables d'environnement : jamais dans le code, jamais dans le chat.
//
// Utilisation (sur un ordinateur, pas sur le serveur) :
//   npm i @stellar/stellar-sdk
//   ISSUER_SECRET=S... DISTRIBUTOR_SECRET=S... node scripts/testnet-token.mjs
// Variables optionnelles : TOKEN_CODE (défaut ORQTEST), TOKEN_AMOUNT (défaut 100000), HOME_DOMAIN (ex: quiz-pi.onrender.com)
import { Horizon, Keypair, Asset, Operation, TransactionBuilder } from '@stellar/stellar-sdk';

const HORIZON = 'https://api.testnet.minepi.com';
const PASSPHRASE = 'Pi Testnet';
const code = process.env.TOKEN_CODE || 'ORQTEST';
const amount = process.env.TOKEN_AMOUNT || '100000';
const homeDomain = process.env.HOME_DOMAIN || '';

if (!process.env.ISSUER_SECRET || !process.env.DISTRIBUTOR_SECRET) {
  console.error('Il manque ISSUER_SECRET ou DISTRIBUTOR_SECRET (clés testnet).');
  process.exit(1);
}
if (!/^[A-Za-z0-9]{1,12}$/.test(code)) { console.error('TOKEN_CODE : 1 à 12 lettres/chiffres.'); process.exit(1); }

const server = new Horizon.Server(HORIZON);
const issuer = Keypair.fromSecret(process.env.ISSUER_SECRET);
const dist = Keypair.fromSecret(process.env.DISTRIBUTOR_SECRET);
const asset = new Asset(code, issuer.publicKey());

async function send(kp, op) {
  const acc = await server.loadAccount(kp.publicKey());
  const fee = String(await server.fetchBaseFee());
  const tx = new TransactionBuilder(acc, { fee, networkPassphrase: PASSPHRASE })
    .addOperation(op).setTimeout(60).build();
  tx.sign(kp);
  const r = await server.submitTransaction(tx);
  return r.hash;
}

try {
  console.log('Issuer      :', issuer.publicKey());
  console.log('Distributor :', dist.publicKey());
  console.log('1/3 Trustline du Distributor...');
  console.log('   ok', await send(dist, Operation.changeTrust({ asset })));
  console.log(`2/3 Création de ${amount} ${code} (Issuer -> Distributor)...`);
  console.log('   ok', await send(issuer, Operation.payment({ destination: dist.publicKey(), asset, amount })));
  if (homeDomain) {
    console.log('3/3 Domaine du compte Issuer...');
    console.log('   ok', await send(issuer, Operation.setOptions({ homeDomain })));
    console.log(`À faire : héberger https://${homeDomain}/.well-known/pi.toml (voir docs/TESTNET_TOKEN.md)`);
  } else console.log('3/3 Domaine : ignoré (HOME_DOMAIN non défini).');
  console.log('Terminé. Token :', code, 'émis par', issuer.publicKey());
} catch (e) {
  console.error('Erreur :', e?.response?.data?.extras?.result_codes || e.message);
  process.exit(1);
}
