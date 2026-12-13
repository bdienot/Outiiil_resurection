/*
 * content.js
 * Point d'entrée : démarrage (profil, boîtes) et aiguillage vers la classe de la page visitée.
 * Hraesvelg
 **********************************************************************/

// Constantes partagées : js/data/constantes.js (chargé avant les classes)
const VERSION = chrome.runtime.getManifest().version;
// profil du joueur connecté, partagé par toutes les classes (créé au démarrage)
var monProfil = null;
// Nouveautés présentées une fois après une mise à jour (version du manifeste)
const NOUVEAUTES = [
    "Outils d'attaque : analyse de sonde (force nécessaire, tenue de la réplique)",
    "Outils d'attaque : multi-flood sur 3 cibles, pré-rempli dans la page d'attaque du jeu",
    "Temps de trajet : « Lancer à » pour intercepter un ennemi, estimation de sa vitesse d'attaque",
    "Outils pour Chasseur : simulateur de Calystène, onglet « Par pertes » et bestiaire",
    "Construction : onglet « Coûts » avec les courbes par niveau",
    "Reine : unités en garnison, en chasse, en attaque",
    "Carte : mode « Mon alliance » avec filtres, chaîne entre voisins et export PNG",
    "Lanceurs de chasses et de flood : confirmation, 2 s entre deux envois, arrêt au premier refus"
];

// une erreur dans un module ne doit pas empêcher les autres de s'afficher
const securiser = (nom, action) => {
    try{
        return action();
    }catch(erreur){
        console.warn("Outiiil : erreur dans " + nom, erreur);
    }
};
const sansErreur = (promesse, nom) => Promise.resolve(promesse).catch((erreur) => {
    console.warn("Outiiil : chargement impossible (" + nom + ")", erreur);
    return null;
});

/**
* Pages du jeu enrichies par l'extension : la première route dont le test réussit est exécutée.
* `creer` reçoit les boîtes partagées {comptePlus, radar}.
*/
const ROUTES = [
    {test : (uri) => uri === "/fourmiliere.php", creer : () => new PageFourmiliere()},
    {test : (uri) => uri === "/Reine.php", creer : (b) => new PageReine(b.comptePlus)},
    {test : (uri) => uri === "/construction.php", creer : (b) => new PageConstruction(b.comptePlus)},
    {test : (uri) => uri === "/laboratoire.php", creer : (b) => new PageLaboratoire(b.comptePlus)},
    {test : (uri) => uri === "/Ressources.php", creer : (b) => new PageRessource(b.comptePlus)},
    {test : (uri) => uri === "/Armee.php", creer : (b) => new PageArmee(b.comptePlus)},
    {test : (uri) => uri === "/commerce.php", creer : (b) => new PageCommerce(b.comptePlus)},
    {test : (uri) => uri === "/messagerie.php", creer : () => new PageMessagerie()},
    {test : (uri) => (uri === "/alliance.php" && location.search == "") || uri === "/chat.php", creer : () => new PageChat()},
    {test : () => location.href.indexOf("/alliance.php?forum_menu") > 0, creer : () => new PageForum()},
    {test : () => location.href.indexOf("/alliance.php?Membres") > 0, creer : () => new PageAlliance()},
    {test : (uri) => location.href.indexOf("/Membre.php?Pseudo") > 0 || uri === "/Membre.php", creer : (b) => new PageProfil(b.radar)},
    {test : (uri) => uri === "/classementAlliance.php" && !!Utils.extractUrlParams()["alliance"], creer : (b) => new PageDescription(b.radar)},
    {test : () => location.href.indexOf("/ennemie.php?Attaquer") > 0 || location.href.indexOf("/ennemie.php?annuler") > 0, creer : (b) => new PageAttaquer(b.comptePlus)},
    {test : (uri) => uri === "/ennemie.php" && location.search == "", creer : () => new PageEnnemie()}
];

/**
* Réglages des bibliothèques : langue française, formats de tri des tableaux.
*/
function configurerBibliotheques()
{
    numeral.locale("fr");
    moment.locale("fr");
    Highcharts.setOptions({lang : {months : MOIS_FR, shortMonths : MOIS_RAC_FR, weekdays : JOUR_FR, decimalPoint : ",", thousandsSep : " "}});
    $.fn.dataTable.ext.type.order["quantite-grade-pre"] = (d) => parseInt(d.replace(/\s/g, ""));
    $.fn.dataTable.ext.type.order["moment-D MMM YYYY-pre"] = (d) => moment(d.replace(".", ""), "D MMM YYYY", "fr", true).unix();
    $.fn.dataTable.ext.type.order["time-unformat-pre"] = (d) => Utils.timeToInt(d);
}

/**
* Gestionnaires communs à toutes les pages (les onclick inline ne voient pas les classes de l'extension : monde isolé).
*/
function brancherGestionnaires()
{
    // boutons de navigation vers les pages du jeu (passent par un vrai lien pour que Fourmizzz le complète)
    $(document).on("click", "[data-o-href]", (e) => {
        Utils.naviguer($(e.currentTarget).attr("data-o-href"));
        return false;
    });
    $(document).on("click", "[data-o-action='majMembresAlliance']", () => {
        Alliance.mettreAJourDepuisPage();
        return false;
    });
}

/**
* Nouveautés de la version, présentées une fois après chaque mise à jour (pas à la première installation).
*/
function afficherNouveautes()
{
    const CLE_VERSION = "outiiil_derniereVersionVue", vue = localStorage.getItem(CLE_VERSION);
    if(vue == VERSION) return;
    localStorage.setItem(CLE_VERSION, VERSION);
    if(vue == null && !localStorage.getItem(STOCKAGE.PARAMETRE)) return;
    $.toast({
        heading : `Outiiil mis à jour (v${Utils.echapper(VERSION)})`,
        text : NOUVEAUTES.map((n) => Utils.echapper(n)),
        hideAfter : false,
        allowToastClose : true,
        position : {top : 30, right : 100},
        icon : "info"
    });
}

/**
* Services partagés par les pages : membres de l'alliance, historique TDC, forum de l'alliance.
*/
function demarrerServices()
{
    Alliance.recupererMembres().catch((erreur) => console.warn("Impossible de charger les membres d'alliance:", erreur));
    window.historiqueGlobal = new Historique();
    window.historiqueGlobal.analyserMessagerie(location.pathname === "/messagerie.php").catch((erreur) => console.warn("Impossible de charger l'historique TDC:", erreur));
    // une seule instance du client du forum pour toutes les pages
    window.forumGlobal = new ForumAlliance();
}

/**
* Outils présents sur toutes les pages : dock, horloge, boîtes Compte+ et radar, traceurs, menu ZRG.
*
* @return {Object} boîtes partagées {comptePlus, radar}
*/
function afficherOutils()
{
    securiser("dock", () => new Dock().afficher());
    securiser("horloge", () => HorlogeJeu.afficher());
    securiser("stocks", () => Production.enrichirBulleStocks());
    securiser("nouveautés", afficherNouveautes);
    const boites = {comptePlus : new BoiteComptePlus(), radar : new BoiteRadar()};
    securiser("boîte compte plus", () => boites.comptePlus.afficher());
    securiser("radar", () => boites.radar.afficher());
    // traceurs : basés sur l'API des exports publics de Fourmizzz, sans serveur tiers
    securiser("traceur", () => {
        new TraceurJoueur(monProfil.parametre["etatTraceurJoueur"].valeur, monProfil.parametre["nbPageTraceurJoueur"].valeur).tracer();
        new TraceurAlliance(monProfil.parametre["etatTraceurAlliance"].valeur).tracer();
    });
    securiser("menu ZRG", () => MenuZrg.afficher());
    return boites;
}

/**
* Enrichit la page du jeu visitée (table ROUTES).
*
* @param {Object} boites boîtes partagées {comptePlus, radar}
*/
function enrichirPage(boites)
{
    const uri = location.pathname;
    // la synthèse garde 2 min ce qu'elle lit sur ces pages : on l'oublie quand on les visite
    if(/^\/(Ressources|Reine|construction|laboratoire)\.php$/.test(uri)) securiser("cache synthèse", () => SyntheseFourmiliere.oublierPage(uri.substring(1)));
    const route = ROUTES.find((r) => r.test(uri));
    if(route) securiser("page " + uri, () => route.creer(boites).executer());
    securiser("troupes dehors", () => TroupesDehors.surveiller());
}

/**
* Démarrage, si le joueur est connecté : profil, puis (dès que constructions et recherches sont connues) outils et page.
*/
function demarrer()
{
    if(!$("#pseudo").length || !$("#pseudo").text().trim() || $(".boite_connexion_titre:first").text() === "Connexion") return;
    configurerBibliotheques();
    monProfil = new Joueur({pseudo : $("#pseudo").text()});
    monProfil.getParametre();
    // couleurs du thème (variables CSS --o-*) pour toutes les vues de l'extension
    securiser("thème", () => Boite.appliquerTheme());
    // coordonnées et id du joueur : complétés en arrière-plan via l'API si inconnus (l'affichage ne les attend pas)
    sansErreur(monProfil.getProfilCourant(), "profil").then((profil) => {
        if(profil) securiser("profil", () => monProfil.chargerProfil(profil));
    });
    Promise.all([sansErreur(monProfil.getConstruction(), "constructions"), sansErreur(monProfil.getLaboratoire(), "recherches")]).then(([constructions, recherches]) => {
        if(constructions) securiser("constructions", () => monProfil.chargerConstruction(constructions, false));
        if(recherches) securiser("recherches", () => monProfil.chargerRecherche(recherches, false));
        if(constructions || recherches) securiser("sauvegarde profil", () => monProfil.sauvegarder());
        demarrerServices();
        brancherGestionnaires();
        enrichirPage(afficherOutils());
    }).catch((erreur) => console.error("Outiiil : erreur lors de l'initialisation", erreur));
}

demarrer();
