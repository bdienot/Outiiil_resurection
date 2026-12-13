/*
 * data/constantes.js
 * Constantes partagées par tout le projet : noms et caractéristiques du jeu (constructions, recherches, unités, chasse),
 * images, notifications, dates. Chargé avant les classes : tout fichier peut les utiliser.
 * Hraesvelg
 **********************************************************************/

const CONSTRUCTION = ["Champignonnière", "Entrepôt de Nourriture", "Entrepôt de Matériaux", "Couveuse", "Solarium", "Laboratoire", "Salle d'analyse", "Salle de combat", "Caserne", "Dôme", "Loge Impériale", "Etable à pucerons", "Etable à cochenilles"];
const RECHERCHE = ["Technique de ponte", "Bouclier Thoracique", "Armes", "Architecture", "Communication avec les animaux", "Vitesse de chasse", "Vitesse d'attaque", "Génétique", "Acide", "Poison"];
// Indices des niveaux du joueur (niveauConstruction / niveauRecherche), dans l'ordre de CONSTRUCTION / RECHERCHE
const CONSTR = {CHAMPIGNONNIERE : 0, ENTREPOT_NOURRITURE : 1, ENTREPOT_MATERIAUX : 2, COUVEUSE : 3, SOLARIUM : 4, LABORATOIRE : 5, SALLE_ANALYSE : 6, SALLE_COMBAT : 7, CASERNE : 8, DOME : 9, LOGE : 10, ETABLE_PUCERONS : 11, ETABLE_COCHENILLES : 12};
const RECH = {PONTE : 0, BOUCLIER : 1, ARMES : 2, ARCHITECTURE : 3, COMMUNICATION : 4, VITESSE_CHASSE : 5, VITESSE_ATTAQUE : 6, GENETIQUE : 7, ACIDE : 8, POISON : 9};
// Nombre de types d'unités du jeu (tableaux d'armée : indices 0 à 13 dans l'ordre de NOM_UNITE)
const NB_UNITES = 14;
const NOM_UNITE = ["Ouvrière", "Jeune Soldate Naine", "Soldate Naine", "Naine d’Elite", "Jeune Soldate", "Soldate", "Concierge", "Concierge d’élite", "Artilleuse", "Artilleuse d’élite", "Soldate d’élite", "Tank", "Tank d’élite", "Tueuse", "Tueuse d’élite"];
const NOM_UNITES = ["Ouvrières", "Jeunes Soldates Naines", "Soldates Naines", "Naines d’Elites", "Jeunes Soldates", "Soldates", "Concierges", "Concierges d’élites", "Artilleuses", "Artilleuses d’élites", "Soldates d’élites", "Tanks", "Tanks d’élites", "Tueuses", "Tueuses d’élites"];
const NOM_RAC_UNITE = ["Ouvrière", "JSN", "SN", "NE", "JS", "S", "C", "CE", "A", "AE", "SE", "Tk", "TkE", "Tu", "TuE"];
const TEMPS_UNITE = [60, 300, 450, 570, 740, 1000, 1410, 1410, 1440, 1520, 1450, 1860, 1860, 2740, 2740];
const COUT_UNITE = [5, 16, 20, 26, 30, 36, 70, 100, 30, 34, 44, 100, 150, 80, 90];

const VIE_UNITE = [-1, 8, 10, 13, 16, 20, 30, 40, 10, 12, 27, 35, 50, 50, 55];
const ATT_UNITE = [-1, 3, 5, 7, 10, 15, 1, 1, 30, 35, 24, 55, 80, 50, 55];
const DEF_UNITE = [-1, 2, 4, 6, 9, 14, 25, 35, 15, 18, 23, 1, 1, 50, 55];
const RATIO_CHASSE = [1, 2, 3, 4, 5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 10];
const PERTE_MIN_CHASSE = [0.103971824, 0.066805442, 0.036854146, 0.014477073, 0.010067247, 0.008361713, 0.00751662, 0.007060666, 0.006692853, 0.006402339, 0.006090569, 0.0057788, 0.005080623];
const PERTE_MOY_CHASSE = [0.14183641, 0.089382202, 0.065595625, 0.037509208, 0.024982573, 0.018532185, 0.014281932, 0.011725921, 0.010437083, 0.009834768, 0.009339662, 0.008844556, 0.008502895];
const PERTE_MAX_CHASSE = [0.33333334, 0.176739357, 0.113191158, 0.08245817, 0.051342954, 0.036955988, 0.03395735, 0.032083615, 0.026461955, 0.024588162, 0.021774264, 0.018960366, 0.017190797];
const REPLIQUE_CHASSE = [0, 0, 0, 0.016, 0.093, 0.345, 0.577777778, 0.753, 0.837, 0.874, 0.937, 0.96, 0.989];
// Smileys du chat et de la messagerie : addRaccourciSmiley est une fonction du jeu (le onclick s'exécute dans la page)
const SMILEYS = [
    ["ant_pouce", "ant_smile", "ant_biggrin", "ant_laugh", "ant_tongue", "ant_bye", "ant_cool", "ant_interest", "ant_angel", "ant_smug", "ant_nudgewink", "ant_blink", "ant_unsure", "ant_shy", "ant_oh", "ant_sleep", "ant_sad", "ant_mad", "ant_doctor"],
    ["doctor", "borg", "pirate", "sick2", "asian", "dunce", "canadian", "captain", "police", "santa", "cook", "farmer", "smurf", "gangster", "king", "king2", "pixie", "pirate2", "pirate3", "warrior", "card", "egypt", "fool", "hat"],
    ["dead", "inv", "stretcher", "blue", "sick", "love", "cupid", "diablo", "crossbones", "fish", "cupid2", "construction", "flower", "drinks", "burp", "rain", "surf", "baloon", "sleep2", "rip", "scooter", "moto"],
    ["whip", "shades", "kiss", "boxer", "gun", "bross", "whistling", "showoff", "noel_vache", "app", "book", "cake", "dance", "harhar", "juggle", "worthy", "fishing", "stereo", "music", "prison", "piece"],
    ["noel_etoile", "noel_snowman10", "noel_snowman11", "noel_cadeau3", "noel_vache", "santa", "noel_pere", "noel_santa", "noel_bougie", "noel_chien2", "noel_chapeau", "noel_cadeau", "noel_sapin3", "noel_snowman4", "noel_snowman3", "noel_chaussette", "noel_flocon", "noel_snowman5", "noel_sapin2", "noel_snowman8", "noel_bonnet", "noel_renne", "noel_renne3"],
    ["dollar", "ninja", "bat", "whistles", "showoff2", "barbarian", "magi", "prof", "witch", "pirate4", "bicycle", "scooter2", "police2", "dragon", "panic", "dog", "plane"]
];
const listeSmileys = (noms) => "<img src='images/carte/rien.gif' width='1' height='39'>\n" + noms.map((nom) => `<img src='images/smiley/${nom}.gif' onclick='addRaccourciSmiley("message","${nom}")'>`).join("\n");
const [LISTESMILEY1, LISTESMILEY2, LISTESMILEY3, LISTESMILEY4, LISTESMILEY5, LISTESMILEY6] = SMILEYS.map(listeSmileys);
// Image diverses de fourmizzz
const IMG_FLECHE = "<img src='images/icone/fleche-bas-claire.png' style='vertical-align:1px;' alt='changer' height='8'>";
const IMG_POMME = "<img src='images/icone/icone_pomme.gif' alt='Nourriture' class='o_vAlign' height='18' title='Consommation Journalière' />";
const IMG_MAT = "<img src='images/icone/icone_bois.gif' alt='Materiaux' height='18'/>";
const IMG_VIE = "<img src='images/icone/icone_coeur.gif' class='o_vAlign' height='18' width='18'/>";
const IMG_ATT = "<img src='images/icone/icone_degat_attaque.gif'  alt='Dégâts en attaque :' class='o_vAlign'height='18' title='Dégâts en attaque :' />";
const IMG_DEF = "<img src='images/icone/icone_degat_defense.gif' alt='Dégâts en défense :' class='o_vAlign' height='18' title='Dégâts en défense :' />";
const IMG_GAUCHE = "<img src='images/bouton/fleche-champs-gauche.gif' width='9' height='15' class='o_vAlign'/>";
const IMG_DROITE = "<img src='images/bouton/fleche-champs-droite.gif' width='9' height='15' class='o_vAlign'/>";
const IMG_COPY = "<img src='images/icone/feuille.gif' class='cliquable' title='Copier/Coller une armée' style='position:relative;top:3px' width='14' height='17'>";
// Image pour l'extension
const IMG_CHANGE = chrome.runtime.getURL("images/change.png");
const IMG_ACTUALISER = chrome.runtime.getURL("images/actualize_on_01.png");
const IMG_CRAYON = chrome.runtime.getURL("images/crayon.gif");
const IMG_CROIX = chrome.runtime.getURL("images/croix.png");
const IMG_COPIER = chrome.runtime.getURL("images/copy.png");
const IMG_HISTORIQUE = chrome.runtime.getURL("images/historique.png");
const IMG_LIVRAISON = chrome.runtime.getURL("images/livraison.png");
const IMG_RADAR = chrome.runtime.getURL("images/radar.png");
const IMG_SPRITE_MENU = chrome.runtime.getURL("images/sprite_menu.png");
const IMG_UTILITY = chrome.runtime.getURL("images/utility.png");
const IMG_DOWN = chrome.runtime.getURL("images/down.png");
const IMG_UP = chrome.runtime.getURL("images/up.png");
const IMG_OUTIIIL = chrome.runtime.getURL("images/outiiil.png");

// Clés du stockage du navigateur (localStorage, sauf mention) ; à lire et écrire avec Utils.lireStockage / ecrireStockage pour le JSON
const STOCKAGE = {
    JOUEUR : "outiiil_joueur",                          // niveaux et données du joueur connecté (Joueur, page fourmilière)
    PARAMETRE : "outiiil_parametre",                    // préférences de l'extension
    EVOLUTION : "outiiil_evolution",                    // évolutions en cours suivies par le Compte+
    ALLIANCE : "outiiil_alliance",                      // membres de l'alliance (cache)
    RADAR : "outiiil_radar",                            // joueurs et alliances surveillés
    BOITE_ACTIVE : "outiiil_boiteActive",               // volet affiché à droite : Compte+ (C) ou radar (R)
    HISTORIQUE : "outiiil_historique",                  // historique TDC
    HISTORIQUE_ANALYSE : "outiiil_historique_derniereAnalyse",
    HISTORIQUE_CONVERSATIONS : "outiiil_historique_conversations",
    HISTO_TDC_EMPREINTE : "outiiil_histoTDC_empreinte", // dernier envoi de l'historique au forum
    HISTO_TDC_ECHEC : "outiiil_histoTDC_echecCreation",
    CHASSE_PERTES : "outiiil_chassePertes",
    CARTE_MODE : "outiiil_carteMode",
    CHASSE_ANNULATION_ECHEC : "outiiil_chasseAnnulationEchec" // sessionStorage
};
const TOAST_ERROR = { heading: "Erreur", hideAfter: 3500, showHideTransition: "slide", position: { top: 30, right: 100 }, icon: "error" };
const TOAST_SUCCESS = { heading: "Succès", hideAfter: 3500, showHideTransition: "slide", position: { top: 30, right: 100 }, icon: "success" };
const TOAST_WARNING = { heading: "Attention", hideAfter: 3500, showHideTransition: "slide", position: { top: 30, right: 100 }, icon: "warning" };
const TOAST_INFO = { heading: "Information", hideAfter: 3500, showHideTransition: "slide", position: { top: 30, right: 100 }, icon: "info" };
const EVOLUTION = [...CONSTRUCTION, ...RECHERCHE, "Nourriture", "Materiaux"];
const EFFET = ["", "Blind", "Bounce", "Clip", "Drop", "Explode", "Fade", "Fold", "Highlight", "Puff", "Pulsate", "Scale", "Shake", "Size", "Slide"];
const METHODE_FLOOD = ["Standard", "Optimisée", "Uniforme", "Dégressive"];
const LIEU = { TERRAIN: 0, DOME: 1, LOGE: 2 };
const LIBELLE_LIEU = ["Terrain de Chasse", "fourmilière", "Loge Impériale"];
const ETAT_COMMANDE = { "Nouvelle": 0, "En attente": 1, "En cours": 2, "Annulée": 3, "Terminée": 4, "Supprimée": 5 };
const MOIS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const MOIS_RAC_FR = ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
const JOUR_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const DATEPICKER_OPTION = {
    closeText: 'Fermer',
    prevText: 'Précédent',
    nextText: 'Suivant',
    currentText: 'Aujourd\'hui',
    monthNames: MOIS_FR,
    monthNamesShort: MOIS_RAC_FR,
    dayNames: JOUR_FR,
    dayNamesShort: ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'],
    dayNamesMin: ['D', 'L', 'M', 'M', 'J', 'V', 'S'],
    weekHeader: 'Sem.',
    dateFormat: 'dd-mm-yy',
    firstDay: '1',
    changeYear: true,
    changeMonth: true
};
