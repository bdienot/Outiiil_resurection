# Outiiil - Extension pour Fourmizzz

Fork d'Outiiil (extension Chrome pour [Fourmizzz](https://www.fourmizzz.fr)) rendu compatible avec les versions
actuelles de Chrome (Manifest V3) et enrichi de nouvelles fonctionnalités. Version actuelle : **2.5.0**.

## Installation ##

1. Télécharger ou cloner ce dépôt.
2. Dans Chrome, ouvrir `chrome://extensions`, activer le **mode développeur**.
3. Cliquer sur **Charger l'extension non empaquetée** et choisir le dossier du dépôt.

L'extension n'agit que sur les pages `https://*.fourmizzz.fr`. Elle demande aussi les permissions `storage` et
`unlimitedStorage`, pour conserver l'historique TDC sans limite de taille ; Chrome n'affiche aucun avertissement pour
ces deux permissions.

## Nouveautés de ce fork ##

### Données et fonctionnement ###
- **HTTPS** sur toutes les pages du jeu.
- **API officielle de Fourmizzz** ([exports publics](https://www.fourmizzz.fr/developer.php)) pour les profils,
  les alliances et les historiques, avec un cache local (IndexedDB) : un export n'est téléchargé qu'une fois par
  publication.
- **Stockage local** des informations dans le navigateur.
- **Respect des protections du jeu** : les actions (chasses, floods, pontes) sont envoyées une à une, avec le jeton
  du formulaire relu à chaque fois, 2 secondes entre deux envois, une confirmation, et un arrêt au premier refus.

### Pages du jeu ###
- **Page de synthèse** de la fourmilière (ressources, reine, constructions, recherches), accessible par le menu
  « ZRG » qui remplace le menu « Aide ».
- **Historique TDC** : lecture des rapports de la messagerie (attaques, invasions, butins, chasses, rébellions),
  graphique d'évolution, statistiques et filtres ; historique complet conservé sans limite, uniquement en local.
- **Reine** : unités en garnison, en chasse et en attaque.
- **Construction** : onglet « Coûts » avec les courbes par niveau ; délai avant d'avoir les ressources
  (construction et laboratoire).
- **Ressources** : affectation des ouvrières par ratio nourriture / matériaux.
- **Commerce** : tableau des convois en cours.
- **Boîte d'infos** : heure du jeu, infobulles des stocks (capacité, place libre, entrepôt plein ou vide le…).
- **Liste ennemie** : temps de trajet jusqu'à chaque ennemi.
- **Compte+** : liste des membres de l'alliance (toujours visible).

### Boîtes d'outils ###
- **Combat** : analyse de sonde (force nécessaire, tenue de la réplique), multi-flood sur 3 cibles pré-rempli dans
  la page d'attaque, temps de trajet avec « Lancer à » pour intercepter un ennemi et estimation de sa vitesse
  d'attaque.
- **Outils pour Chasseur** : simulateur de Calystène, onglet « Par pertes » et bestiaire.
- **Carte** : mode « Mon alliance » avec filtres par grade et par joueur, chaîne entre plus proches voisins,
  export et copie en PNG.

Certaines fonctionnalités (heure du jeu, délais de ressources, infobulles des stocks, affectation par ratio,
tableau des convois, outils d'attaque et de chasse…) sont adaptées de [Toolzzz](https://github.com/GuiEpi/toolzzz)
de GuiEpi, autre fork d'Outiiil, sous la même licence GPL-3.0.

## Organisation du code ##

Pas de bundler : les scripts sont chargés dans l'ordre du `manifest.json` et partagent un même espace global.

| Dossier | Contenu |
|---|---|
| `js/lib/` | bibliothèques (jQuery, jQuery UI, Highcharts, DataTables, moment, numeral) |
| `js/data/` | constantes du jeu (`constantes.js`), coûts (`couts.js`), faune (`faune.js`) |
| `js/class/` | modèles et services (joueur, armée, combat, API, historique, forum d'alliance…) |
| `js/boite/` | boîtes d'outils affichées par-dessus le jeu |
| `js/page/` | enrichissement de chaque page du jeu |
| `js/content.js` | démarrage et table des routes (page du jeu → classe de page) |
| `css/` | `outiiil.css` (rangée en sections, avec un sommaire en tête), `historique.css` |

Conventions : indentation de 4 espaces (voir `.editorconfig`), textes en français, identifiants et classes CSS
préfixés `o_` en camelCase, en-tête de chaque fichier « chemin / rôle / origine ».

<br/>

_________________________________________________________________________
Notes de l'auteur( Hraesvelg)

## Outiiil ##

Outiiil est un projet destiné à ameliorer la qualité du jeu [Fourmizzz](http://fourmizzz.fr). Fourmizzz
est un jeu par navigateur dont le but est de developper sa fourmilière. Dans la lignée des jeux par navigateur 
comme Ogame, Fourmizzz s'est aproprié un monde à part et perdure depuis plusieurs années.

Le projet est né d'une volonté de proposer une solution **libre** et de proposer des outils directement sur le jeu.
De plus Outiiil a l'ambition d'être complétement **transparent** : tout les joueurs qui utilisent cette extension peuvent
lire le code et savent exactement ce que fait l'extension !

Le projet attache également une grande importance quant à l'utilisation de vos données lié au jeu. 
Outiiil fonctionne localement, il récupére des données de fàçon securisée seulement pour l'historique des joueurs et 
pour gérer un eventuel utilitaire. **Aucunes** Données personnelles n'est stockées ailleurs que chez vous !

## Contribuer ##

Si Outiiil est à présent sur Github c'est pour la communauté : beaucoup participe de prés et de loin à ce projet et je me devais 
de proposer une solution digne de ce nom pour faire evoluer ce projet, celui qui veut faire sa propre version parce qu'il voit les choses 
autrement ou celui qui veut vraiment participer peut desormais le faire plus facilement !

### Comment ? ###

Le projet disponible ci dessus présente les sources en javascript pouvant être intégré à une extension ou un userscript.

