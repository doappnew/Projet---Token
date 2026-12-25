import React from 'react';
import { APP_NAME } from '../brand.js';
import { useLang } from '../i18n.js';
import { LangToggle } from '../components/ui.jsx';

// Éditeur et contact affichés sur les pages légales.
export const PUBLISHER = 'Donatien G. AGOSSOU';
export const CONTACT_EMAIL = 'doappnew@gmail.com';

function Wrap({ title, children }) {
  const { tr } = useLang();
  return (
    <main className="content-page legal-page">
      <div className="page-heading"><span className="eyebrow">{APP_NAME}</span><h1>{title}</h1></div>
      <LangToggle className="center" />
      <div className="panel legal-body">
        <p className="muted-text">{tr('Dernière mise à jour : 24 décembre 2026', 'Last updated: December 24, 2026')}</p>
        {children}
        {PUBLISHER && <p>{tr('Éditeur', 'Publisher')} : {PUBLISHER} ({tr('Bénin', 'Benin')})</p>}
        {CONTACT_EMAIL && <p>Contact : <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>}
        <p><a href="/privacy">{tr('Confidentialité', 'Privacy')}</a> · <a href="/terms">{tr('Conditions d’utilisation', 'Terms of use')}</a> · <a href="/">{tr('Retour à l’application', 'Back to the app')}</a></p>
      </div>
    </main>
  );
}

export function PrivacyBody() {
  const { tr } = useLang();
  return (
    <>
      <h3>{tr('Qui sommes-nous', 'Who we are')}</h3>
      <p>{tr(`${APP_NAME} est un jeu-quiz éducatif pour Pi Network, édité par Donatien G. AGOSSOU (Bénin). Contact : ${CONTACT_EMAIL}.`,
        `${APP_NAME} is an educational quiz game for Pi Network, published by Donatien G. AGOSSOU (Benin). Contact: ${CONTACT_EMAIL}.`)}</p>
      <h3>{tr('Ce que nous collectons', 'What we collect')}</h3>
      <p>{tr('Quand tu te connectes avec Pi, nous recevons de Pi Network ton identifiant Pi et ton nom d’utilisateur Pi. Nous ne recevons jamais ton mot de passe, ta phrase secrète ni tes clés.',
        'When you sign in with Pi, we receive your Pi identifier and Pi username from Pi Network. We never receive your password, your secret phrase or your keys.')}</p>
      <p>{tr('Nous enregistrons ta progression : parties jouées, questions posées, réponses choisies, scores, XP, trophées, badges, défis du jour, classements et solde de QIVA avec son historique.',
        'We record your progress: games played, questions served, answers chosen, scores, XP, trophies, badges, daily challenges, rankings and your QIVA balance with its history.')}</p>
      <p>{tr('Pour garder le jeu équitable, nous mesurons aussi le temps mis à répondre à chaque question (avec l’horloge du serveur) et si l’application a été quittée pendant la question. Ces informations servent uniquement à détecter la triche.',
        'To keep the game fair, we also measure the time taken to answer each question (with the server clock) and whether the app was left during the question. This information is used only to detect cheating.')}</p>
      <p>{tr('Si tu achètes du QIVA, nous gardons la commande, le montant, l’identifiant du paiement Pi et la référence de transaction, pour éviter les doubles crédits et pouvoir vérifier un achat.',
        'If you buy QIVA, we keep the order, the amount, the Pi payment identifier and the transaction reference, to prevent double credits and to be able to verify a purchase.')}</p>
      <h3>{tr('Assistant d’aide (IA)', 'Help assistant (AI)')}</h3>
      <p>{tr('Le bouton « Aide » te permet de poser une question sur le fonctionnement du jeu. Le texte de ta question et les derniers messages de la discussion sont envoyés au service d’intelligence artificielle Gemini de Google pour produire la réponse. Nous ne conservons pas le contenu de ces discussions. N’écris jamais d’informations personnelles, de mot de passe ou de clé dans ce chat. Les réponses de l’assistant peuvent contenir des erreurs : elles ne remplacent pas les présentes conditions.',
        'The “Help” button lets you ask a question about how the game works. The text of your question and the latest messages of the conversation are sent to Google’s Gemini artificial intelligence service to produce the answer. We do not keep the content of these conversations. Never write personal information, passwords or keys in this chat. The assistant’s answers may contain mistakes: they do not replace these terms.')}</p>
      <h3>{tr('À quoi cela sert', 'What it is used for')}</h3>
      <p>{tr('Faire fonctionner le jeu, afficher ton profil et les classements, créditer tes achats, répondre à tes questions d’aide, et protéger l’application contre la triche et les abus.',
        'To run the game, show your profile and the rankings, credit your purchases, answer your help questions, and protect the app against cheating and abuse.')}</p>
      <h3>{tr('Avec qui c’est partagé', 'Who it is shared with')}</h3>
      <p>{tr('Nous utilisons des prestataires techniques : Render (hébergement du serveur), Supabase (base de données), Google (assistant d’aide Gemini) et Pi Network (connexion et paiements). Dans les classements, seuls ton pseudo Pi, ton niveau et tes points apparaissent aux autres joueurs. Nous ne vendons pas tes données et ne faisons pas de publicité ciblée.',
        'We use technical providers: Render (server hosting), Supabase (database), Google (Gemini help assistant) and Pi Network (sign-in and payments). In the rankings, only your Pi username, level and points are visible to other players. We do not sell your data and we do not run targeted advertising.')}</p>
      <h3>{tr('Stockage sur ton appareil', 'Storage on your device')}</h3>
      <p>{tr('L’application garde dans ton navigateur un jeton de session pour te garder connecté, ainsi que ta langue, ton thème, ton choix pour la musique et ton acceptation de ces textes. Le jeton est effacé quand tu te déconnectes. Nous n’utilisons pas de cookies publicitaires ni d’outils de suivi publicitaire.',
        'The app keeps in your browser a session token to keep you signed in, as well as your language, theme, music choice and your acceptance of these texts. The token is erased when you sign out. We do not use advertising cookies or advertising trackers.')}</p>
      <h3>{tr('Durée de conservation', 'How long we keep it')}</h3>
      <p>{tr('Nous gardons tes données tant que ton compte est actif. Sur demande, nous les supprimons, sauf les données de paiement que la loi ou la prévention de la fraude nous oblige à conserver.',
        'We keep your data as long as your account is active. On request we delete it, except payment data that the law or fraud prevention requires us to keep.')}</p>
      <h3>{tr('Tes droits', 'Your rights')}</h3>
      <p>{tr(`Tu peux demander l’accès à tes données, leur correction ou leur suppression en écrivant à ${CONTACT_EMAIL}. Nous répondons dans un délai raisonnable, en général sous 30 jours.`,
        `You can ask for access to your data, or for its correction or deletion, by writing to ${CONTACT_EMAIL}. We reply within a reasonable time, usually within 30 days.`)}</p>
      <h3>{tr('Enfants', 'Children')}</h3>
      <p>{tr('L’application s’adresse aux personnes en âge d’utiliser Pi Network conformément à ses propres règles. Elle n’est pas destinée aux jeunes enfants.',
        'The app is intended for people old enough to use Pi Network under its own rules. It is not meant for young children.')}</p>
      <h3>{tr('Changements', 'Changes')}</h3>
      <p>{tr('Nous pouvons mettre à jour ce texte quand l’application évolue ; la date de mise à jour figure en haut de la page.',
        'We may update this text when the app changes; the update date is shown at the top of the page.')}</p>
    </>
  );
}
export function Privacy() { const { tr } = useLang(); return <Wrap title={tr('Politique de confidentialité', 'Privacy policy')}><PrivacyBody /></Wrap>; }

export function TermsBody() {
  const { tr } = useLang();
  return (
    <>
      <h3>{tr('Le service', 'The service')}</h3>
      <p>{tr(`${APP_NAME} est un jeu-quiz éducatif : des questions à choix multiples dans dix univers (culture générale, Afrique, Europe, Asie, Amériques, Océanie, sciences et technologies, sport, histoire et civilisations, crypto et web3), à quatre niveaux de difficulté. La connexion se fait uniquement avec ton compte Pi. L’application est éditée par Donatien G. AGOSSOU (Bénin) : ${CONTACT_EMAIL}.`,
        `${APP_NAME} is an educational quiz game: multiple-choice questions in ten universes (general knowledge, Africa, Europe, Asia, the Americas, Oceania, science and technology, sport, history and civilizations, crypto and web3), at four difficulty levels. You sign in only with your Pi account. The app is published by Donatien G. AGOSSOU (Benin): ${CONTACT_EMAIL}.`)}</p>
      <h3>{tr('Comment jouer', 'How to play')}</h3>
      <p>{tr('Choisis une catégorie et réponds à 10 questions. Chaque question dispose d’un temps limité (de 12 à 15 secondes selon la difficulté) mesuré par notre serveur ; le temps de la question suivante démarre quand tu appuies sur « Question suivante ». Après chaque réponse, tu vois l’explication. Tu gagnes des points, de l’XP et des trophées. Les réponses sont vérifiées par notre serveur.',
        'Choose a category and answer 10 questions. Each question has a limited time (12 to 15 seconds depending on difficulty) measured by our server; the time for the next question starts when you tap “Next question”. After each answer you see the explanation. You earn points, XP and trophies. Answers are checked by our server.')}</p>
      <h3>{tr('Défis du jour gratuits', 'Free daily challenges')}</h3>
      <p>{tr('Chaque jour, un défi gratuit par niveau et un défi « mixte » sont proposés. Chaque défi se joue une seule fois par jour et se renouvelle chaque jour. Pour continuer à jouer le même jour, tu as besoin de QIVA.',
        'Every day, one free challenge per level and one “mixed” challenge are offered. Each challenge can be played only once a day and renews every day. To keep playing the same day, you need QIVA.')}</p>
      <h3>{tr('Le QIVA, essence du jeu', 'QIVA, the fuel of the game')}</h3>
      <p>{tr('Le QIVA est l’essence interne qui te permet de jouer : une question d’une catégorie coûte 1 QIVA. Tu l’achètes avec du Pi dans la boutique. Le QIVA n’a aucune valeur monétaire : il ne se retire pas, ne s’échange pas, ne se transfère pas et ne se convertit pas en argent, en Pi ou en cryptomonnaie. Ce n’est pas un produit financier, et nous ne promettons aucun rendement.',
        'QIVA is the internal fuel that lets you play: one question in a category costs 1 QIVA. You buy it with Pi in the shop. QIVA has no monetary value: it cannot be withdrawn, exchanged, transferred or converted into money, Pi or cryptocurrency. It is not a financial product, and we promise no return.')}</p>
      <h3>{tr('Classement du jour et récompenses', 'Daily ranking and rewards')}</h3>
      <p>{tr('Le défi mixte alimente un classement quotidien. Les trois premiers peuvent recevoir un petit bonus fixe de QIVA (jamais de Pi), financé par nous et non par l’argent des autres joueurs. Ce bonus peut être modifié ou suspendu. Les badges, titres, trophées, points, XP et classements sont virtuels et n’ont aucune valeur monétaire.',
        'The mixed challenge feeds a daily ranking. The top three may receive a small fixed QIVA bonus (never Pi), funded by us and not by other players’ money. This bonus may be changed or suspended. Badges, titles, trophies, points, XP and rankings are virtual and have no monetary value.')}</p>
      <h3>{tr('Achats', 'Purchases')}</h3>
      <p>{tr('Le prix et le contenu d’un paquet de QIVA sont fixés par notre serveur et payés en Pi ; le prix exact est affiché avant le paiement. Le crédit intervient une fois le paiement confirmé par Pi, et un message te le confirme. Un achat de QIVA n’est en principe pas remboursable, sauf erreur technique de notre part.',
        'The price and content of a QIVA pack are set by our server and paid in Pi; the exact price is shown before you pay. The credit is made once Pi confirms the payment, and a message confirms it to you. A QIVA purchase is in principle not refundable, except for a technical error on our side.')}</p>
      <h3>{tr('Pas de jeu d’argent', 'No gambling')}</h3>
      <p>{tr('Aucun gain en argent réel n’est promis. Les résultats dépendent de tes connaissances et ne garantissent aucun revenu.',
        'No real-money winnings are promised. Results depend on your knowledge and do not guarantee any income.')}</p>
      <h3>{tr('Règles de conduite et triche', 'Rules of conduct and cheating')}</h3>
      <p>{tr('Il est interdit de tricher, d’utiliser des robots ou des scripts, de chercher les réponses pendant le temps imparti avec des outils automatiques, d’exploiter une faille, ou de créer plusieurs comptes pour contourner les règles. Une bonne réponse jugée suspecte peut ne donner ni points ni XP. Nous pouvons limiter ou fermer un compte en cas d’abus.',
        'Cheating, using bots or scripts, using automated tools to find answers during the allotted time, exploiting a flaw, or creating several accounts to get around the rules is forbidden. A right answer judged suspicious may earn no points or XP. We may restrict or close an account in case of abuse.')}</p>
      <h3>{tr('Contenu des questions', 'Question content')}</h3>
      <p>{tr('Les questions sont éducatives et préparées avec soin, mais une erreur reste possible. Tu peux nous signaler une question à corriger par e-mail. Les questions sur la crypto ne contiennent aucune prédiction de prix ni conseil d’investissement.',
        'The questions are educational and prepared with care, but a mistake is still possible. You can report a question to correct by email. The crypto questions contain no price prediction and no investment advice.')}</p>
      <h3>{tr('Assistant d’aide (IA)', 'Help assistant (AI)')}</h3>
      <p>{tr('L’assistant d’aide explique le fonctionnement du jeu. Il peut se tromper, ne donne aucun conseil financier et ne promet aucun gain. En cas de différence, ce texte prévaut.',
        'The help assistant explains how the game works. It can be wrong, gives no financial advice and promises no winnings. In case of any difference, this text prevails.')}</p>
      <h3>{tr('Disponibilité et changements', 'Availability and changes')}</h3>
      <p>{tr('Le service est proposé en l’état et peut évoluer, être interrompu ou modifié. Nous pouvons mettre à jour ces conditions ; continuer à utiliser l’application vaut acceptation de la version en vigueur.',
        'The service is provided as is and may evolve, be interrupted or changed. We may update these terms; continuing to use the app means you accept the version in force.')}</p>
      <h3>{tr('Contact', 'Contact')}</h3>
      <p>{tr(`Pour toute question ou demande : ${CONTACT_EMAIL}.`, `For any question or request: ${CONTACT_EMAIL}.`)}</p>
    </>
  );
}
export function Terms() { const { tr } = useLang(); return <Wrap title={tr('Conditions d’utilisation', 'Terms of use')}><TermsBody /></Wrap>; }
