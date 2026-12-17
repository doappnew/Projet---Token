import React from 'react';
import { APP_NAME } from '../brand.js';

// Adresse de contact affichée sur les pages légales. À renseigner avant le lancement public.
export const CONTACT_EMAIL = '';
const UPDATED = '16 décembre 2026';

function Wrap({ title, children }) {
  return (
    <main className="content-page legal-page">
      <div className="page-heading"><span className="eyebrow">{APP_NAME}</span><h1>{title}</h1></div>
      <div className="panel legal-body">
        <p className="muted-text">Dernière mise à jour : {UPDATED}</p>
        {children}
        {CONTACT_EMAIL && <p>Contact : {CONTACT_EMAIL}</p>}
        <p><a href="/privacy">Confidentialité</a> · <a href="/terms">Conditions d’utilisation</a> · <a href="/">Retour à l’application</a></p>
      </div>
    </main>
  );
}

export function PrivacyBody() {
  return (
    <>
      <h3>Ce que nous collectons</h3>
      <p>Quand tu te connectes avec Pi, nous recevons de Pi Network ton identifiant Pi et ton nom d’utilisateur Pi. Nous ne recevons jamais ton mot de passe, ta phrase secrète ni tes clés. Nous enregistrons aussi ta progression de jeu : réponses, scores, XP, pièces virtuelles, parties et classements.</p>
      <p>Si tu achètes des pièces, nous gardons la commande, le montant, l’identifiant du paiement Pi et la référence de transaction, pour éviter les doubles crédits et pouvoir vérifier un achat.</p>
      <h3>À quoi cela sert</h3>
      <p>Faire fonctionner le jeu, afficher ton profil et les classements, créditer tes achats, et protéger l’application contre la triche et les abus.</p>
      <h3>Avec qui c’est partagé</h3>
      <p>Les données sont hébergées chez nos prestataires techniques (hébergement du serveur et base de données). Les paiements et la connexion passent par Pi Network. Nous ne vendons pas tes données et ne faisons pas de publicité ciblée.</p>
      <h3>Stockage sur ton appareil</h3>
      <p>L’application garde un jeton de session dans ton navigateur pour te garder connecté. Il est effacé quand tu te déconnectes.</p>
      <h3>Tes droits</h3>
      <p>Tu peux demander l’accès à tes données, leur correction ou leur suppression en nous contactant. Certaines données de paiement peuvent être conservées si la loi l’exige.</p>
      <h3>Enfants</h3>
      <p>L’application s’adresse aux personnes en âge d’utiliser Pi Network conformément à ses propres règles.</p>
    </>
  );
}
export function Privacy() { return <Wrap title="Politique de confidentialité"><PrivacyBody /></Wrap>; }

export function TermsBody() {
  return (
    <>
      <h3>Le service</h3>
      <p>{APP_NAME} est une plateforme de jeux de culture et d’adresse. La connexion se fait uniquement avec ton compte Pi.</p>
      <h3>Comment jouer</h3>
      <p><b>Quiz.</b> Choisis une catégorie (culture, Afrique, sciences, sport, histoire, Web3). Réponds aux questions à choix multiples avant la fin du temps. Tu as 3 vies : une mauvaise réponse en coûte une. La partie s’arrête quand tu n’as plus de vies, que le temps est écoulé ou que toutes les questions sont jouées. Les réponses sont vérifiées par notre serveur.</p>
      <p><b>Aqua Hunt.</b> Tu es plongeur : touche l’écran pour viser et tirer sur les poissons avant qu’ils s’échappent. Chaque tir consomme une munition ; choisis ton pistolet dans la barre d’armes (les plus puissantes sont verrouillées au départ). Les poissons et les boss rapportent des pièces virtuelles. Quand tu n’as plus de munitions, tu peux recharger, avec des pièces ou avec une recharge gratuite temporaire. Le résultat est recalculé par le serveur à partir de tes tirs.</p>
      <p><b>Moto Rush (bêta).</b> Choisis un niveau (matin, crépuscule ou nuit). Dirige la moto avec les boutons ◀ ▶ ou en inclinant le téléphone (après autorisation), accélère avec ACCÉLÉRER, ralentis avec FREIN, et utilise BOOST pour une pointe de vitesse (réserve limitée qui se recharge). Double les véhicules et évite barrières, cônes et flaques d’huile. Tu as 3 vies : chaque choc en coûte une. Atteins la ligne d’arrivée pour gagner et débloquer le niveau suivant. Aucune pièce n’est posée sur la route ; la récompense de victoire est pour l’instant seulement visuelle.</p>
      <p>Les pièces et récompenses de ces jeux restent virtuelles, comme indiqué ci-dessus.</p>
      <h3>Pièces et points virtuels</h3>
      <p>Les pièces, l’XP et les récompenses du jeu sont virtuels. Ils n’ont aucune valeur monétaire, ne sont ni retirables ni convertibles en argent ou en cryptomonnaie, et ne sont pas des produits financiers. Les pièces achetées avec Pi servent uniquement à jouer dans l’application.</p>
      <h3>Achats</h3>
      <p>Le prix et le contenu d’un pack sont fixés par notre serveur. Le crédit intervient une fois le paiement confirmé par Pi. Un achat de pièces virtuelles n’est en principe pas remboursable, sauf erreur technique de notre part.</p>
      <h3>Pas de jeu d’argent</h3>
      <p>Aucun gain en argent réel n’est promis. Les résultats dépendent de ton adresse et de tes connaissances, et ne garantissent aucun revenu.</p>
      <h3>Règles de conduite</h3>
      <p>Il est interdit de tricher, d’utiliser des robots ou des scripts, d’exploiter une faille, ou de créer plusieurs comptes pour contourner les règles. Nous pouvons limiter ou fermer un compte en cas d’abus.</p>
      <h3>Disponibilité</h3>
      <p>Le service est proposé en l’état, en phase de test. Il peut être interrompu ou modifié, et la progression peut être remise à zéro pendant les tests.</p>
      <h3>Crypto et contenus éducatifs</h3>
      <p>Les questions sur la crypto sont éducatives : aucune prédiction de prix ni conseil d’investissement.</p>
    </>
  );
}
export function Terms() { return <Wrap title="Conditions d’utilisation"><TermsBody /></Wrap>; }
