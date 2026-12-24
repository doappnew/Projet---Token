import React from 'react';
import { APP_NAME } from '../brand.js';
import { useLang } from '../i18n.js';
import { LangToggle } from '../components/ui.jsx';

// Adresse de contact affichée sur les pages légales. À renseigner avant le lancement public.
export const CONTACT_EMAIL = '';

function Wrap({ title, children }) {
  const { tr } = useLang();
  return (
    <main className="content-page legal-page">
      <div className="page-heading"><span className="eyebrow">{APP_NAME}</span><h1>{title}</h1></div>
      <LangToggle className="center" />
      <div className="panel legal-body">
        <p className="muted-text">{tr('Dernière mise à jour : 24 décembre 2026', 'Last updated: December 24, 2026')}</p>
        {children}
        {CONTACT_EMAIL && <p>Contact : {CONTACT_EMAIL}</p>}
        <p><a href="/privacy">{tr('Confidentialité', 'Privacy')}</a> · <a href="/terms">{tr('Conditions d’utilisation', 'Terms of use')}</a> · <a href="/">{tr('Retour à l’application', 'Back to the app')}</a></p>
      </div>
    </main>
  );
}

export function PrivacyBody() {
  const { tr } = useLang();
  return (
    <>
      <h3>{tr('Ce que nous collectons', 'What we collect')}</h3>
      <p>{tr('Quand tu te connectes avec Pi, nous recevons de Pi Network ton identifiant Pi et ton nom d’utilisateur Pi. Nous ne recevons jamais ton mot de passe, ta phrase secrète ni tes clés. Nous enregistrons aussi ta progression de jeu : réponses, scores, points, XP, solde de QIVA, parties et classements.',
        'When you sign in with Pi, we receive your Pi identifier and Pi username from Pi Network. We never receive your password, your secret phrase or your keys. We also record your game progress: answers, scores, points, XP, QIVA balance, games and rankings.')}</p>
      <p>{tr('Si tu achètes du QIVA, nous gardons la commande, le montant, l’identifiant du paiement Pi et la référence de transaction, pour éviter les doubles crédits et pouvoir vérifier un achat.',
        'If you buy QIVA, we keep the order, the amount, the Pi payment identifier and the transaction reference, to prevent double credits and to be able to verify a purchase.')}</p>
      <h3>{tr('À quoi cela sert', 'What it is used for')}</h3>
      <p>{tr('Faire fonctionner le jeu, afficher ton profil et les classements, créditer tes achats, et protéger l’application contre la triche et les abus.',
        'To run the game, show your profile and the rankings, credit your purchases, and protect the app against cheating and abuse.')}</p>
      <h3>{tr('Avec qui c’est partagé', 'Who it is shared with')}</h3>
      <p>{tr('Les données sont hébergées chez nos prestataires techniques (hébergement du serveur et base de données). Les paiements et la connexion passent par Pi Network. Nous ne vendons pas tes données et ne faisons pas de publicité ciblée.',
        'Data is hosted with our technical providers (server hosting and database). Payments and sign-in go through Pi Network. We do not sell your data and we do not run targeted advertising.')}</p>
      <h3>{tr('Stockage sur ton appareil', 'Storage on your device')}</h3>
      <p>{tr('L’application garde un jeton de session dans ton navigateur pour te garder connecté, ainsi que ta langue et ton acceptation de ces textes. Le jeton est effacé quand tu te déconnectes.',
        'The app keeps a session token in your browser to keep you signed in, as well as your language and your acceptance of these texts. The token is erased when you sign out.')}</p>
      <h3>{tr('Tes droits', 'Your rights')}</h3>
      <p>{tr('Tu peux demander l’accès à tes données, leur correction ou leur suppression en nous contactant. Certaines données de paiement peuvent être conservées si la loi l’exige.',
        'You can ask for access to your data, or for its correction or deletion, by contacting us. Some payment data may be kept if the law requires it.')}</p>
      <h3>{tr('Enfants', 'Children')}</h3>
      <p>{tr('L’application s’adresse aux personnes en âge d’utiliser Pi Network conformément à ses propres règles.',
        'The app is intended for people old enough to use Pi Network under its own rules.')}</p>
    </>
  );
}
export function Privacy() { const { tr } = useLang(); return <Wrap title={tr('Politique de confidentialité', 'Privacy policy')}><PrivacyBody /></Wrap>; }

export function TermsBody() {
  const { tr } = useLang();
  return (
    <>
      <h3>{tr('Le service', 'The service')}</h3>
      <p>{tr(`${APP_NAME} est une plateforme de jeux de culture et d’adresse. La connexion se fait uniquement avec ton compte Pi.`,
        `${APP_NAME} is a platform of knowledge and skill games. You sign in only with your Pi account.`)}</p>
      <h3>{tr('Le QIVA, essence du jeu', 'QIVA, the fuel of the game')}</h3>
      <p>{tr('Le QIVA est l’essence qui te permet de jouer. Tu l’achètes avec du Pi dans la boutique, puis tu le dépenses dans les jeux : une question du Quiz, un tir dans Aqua Hunt ou une course de Moto Rush consomment du QIVA. Le QIVA n’a aucune valeur monétaire : il ne se retire pas, ne s’échange pas et ne se convertit pas en argent, en Pi ou en cryptomonnaie. Ce n’est pas un produit financier.',
        'QIVA is the fuel that lets you play. You buy it with Pi in the shop, then spend it in the games: a Quiz question, a shot in Aqua Hunt or a Moto Rush race uses QIVA. QIVA has no monetary value: it cannot be withdrawn, exchanged or converted into money, Pi or cryptocurrency. It is not a financial product.')}</p>
      <h3>{tr('Comment jouer', 'How to play')}</h3>
      <p><b>Quiz.</b> {tr('Choisis une catégorie (culture, Afrique, sciences, sport, histoire, Web3) et réponds aux questions à choix multiples. Chaque question coûte du QIVA (le défi du jour est gratuit). Tu gagnes des points et des trophées. La partie se termine quand les questions sont jouées, quand le temps ou les vies du mode choisi sont épuisés, ou quand ton QIVA est épuisé. Les réponses sont vérifiées par notre serveur.',
        'Pick a category (general knowledge, Africa, science, sport, history, Web3) and answer multiple-choice questions. Each question costs QIVA (the daily challenge is free). You earn points and trophies. The game ends when the questions are played, when the time or lives of the chosen mode run out, or when your QIVA runs out. Answers are checked by our server.')}</p>
      <p><b>Aqua Hunt.</b> {tr('Tu plonges avec ton solde de QIVA. Touche l’écran pour viser et tirer sur les poissons avant qu’ils s’échappent. Chaque tir coûte du QIVA selon le pistolet choisi (1, 2, 5 ou 10). Les captures rapportent des points et des trophées, jamais du QIVA. La partie s’arrête quand ton QIVA est épuisé ou quand tu quittes ; le QIVA que tu n’as pas tiré reste dans ton solde. Si l’application se ferme en pleine partie, le QIVA engagé peut être perdu.',
        'You dive with your QIVA balance. Touch the screen to aim and shoot the fish before they escape. Each shot costs QIVA depending on the gun you choose (1, 2, 5 or 10). Catches earn points and trophies, never QIVA. The game ends when your QIVA runs out or when you quit; the QIVA you did not shoot stays in your balance. If the app closes in the middle of a game, the QIVA committed to it may be lost.')}</p>
      <p><b>{tr('Moto Rush (bêta)', 'Moto Rush (beta)')}.</b> {tr('Chaque course a son nom et son prix en QIVA. Dirige la moto avec les boutons ou en inclinant le téléphone, accélère, freine, utilise le BOOST, double les véhicules et évite les obstacles. Une session de course se termine au 3e échec ; en lancer une nouvelle coûte à nouveau le prix de la course. La course du jour est classée : mêmes règles et mêmes tentatives pour tous.',
        'Each race has its own name and a QIVA price. Steer the bike with the buttons or by tilting your phone, accelerate, brake, use BOOST, overtake vehicles and avoid obstacles. A race session ends at the 3rd failure; starting a new one costs the race price again. The daily race is ranked: same rules and same attempts for everyone.')}</p>
      <h3>{tr('Points, trophées et XP', 'Points, trophies and XP')}</h3>
      <p>{tr('Les points, les trophées, l’XP et les classements sont virtuels. Ils servent à te situer et à progresser dans le jeu ; ils n’ont aucune valeur monétaire.',
        'Points, trophies, XP and rankings are virtual. They show where you stand and let you progress in the game; they have no monetary value.')}</p>
      <h3>{tr('Achats', 'Purchases')}</h3>
      <p>{tr('Le prix et le contenu d’un coffre de QIVA sont fixés par notre serveur et payés en Pi. Le crédit intervient une fois le paiement confirmé par Pi. Un achat de QIVA n’est en principe pas remboursable, sauf erreur technique de notre part.',
        'The price and content of a QIVA chest are set by our server and paid in Pi. The credit is made once Pi confirms the payment. A QIVA purchase is in principle not refundable, except for a technical error on our side.')}</p>
      <h3>{tr('Pas de jeu d’argent', 'No gambling')}</h3>
      <p>{tr('Aucun gain en argent réel n’est promis. Les résultats dépendent de ton adresse et de tes connaissances, et ne garantissent aucun revenu.',
        'No real-money winnings are promised. Results depend on your skill and knowledge, and do not guarantee any income.')}</p>
      <h3>{tr('Règles de conduite', 'Rules of conduct')}</h3>
      <p>{tr('Il est interdit de tricher, d’utiliser des robots ou des scripts, d’exploiter une faille, ou de créer plusieurs comptes pour contourner les règles. Nous pouvons limiter ou fermer un compte en cas d’abus.',
        'Cheating, using bots or scripts, exploiting a flaw, or creating several accounts to get around the rules is forbidden. We may restrict or close an account in case of abuse.')}</p>
      <h3>{tr('Disponibilité', 'Availability')}</h3>
      <p>{tr('Le service est proposé en l’état et peut évoluer. Il peut être interrompu ou modifié.',
        'The service is provided as is and may evolve. It may be interrupted or changed.')}</p>
      <h3>{tr('Crypto et contenus éducatifs', 'Crypto and educational content')}</h3>
      <p>{tr('Les questions sur la crypto sont éducatives : aucune prédiction de prix ni conseil d’investissement.',
        'The crypto questions are educational: no price prediction and no investment advice.')}</p>
    </>
  );
}
export function Terms() { const { tr } = useLang(); return <Wrap title={tr('Conditions d’utilisation', 'Terms of use')}><TermsBody /></Wrap>; }
