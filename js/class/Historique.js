/*
 * class/Historique.js
 * Historique TDC : modèle et stockage des entrées (local et forum d'alliance), statistiques et données du graphique.
 **********************************************************************/

/**
 * Classe pour gérer l'historique des TDC (Terrain de Chasse)
 * Stockage local (localStorage), recopié dans un sujet du forum d'alliance quand la synchronisation est activée.
 * La lecture de la messagerie est faite par AnalyseMessagerie, l'affichage par VueHistorique.
 *
 * @class Historique
 */
class Historique
{
    constructor()
    {
        /**
         * Entrées d'historique TDC (clé : id du sous-message)
         */
        this._tabHistoTdc = {};
        /**
         * Conteneur jQuery où l'historique est affiché (afficherDans)
         */
        this._conteneur = null;
    }

    /**
     * Analyse la messagerie, puis fusionne les nouvelles entrées avec l'historique enregistré
     *
     * @method analyserMessagerie
     * @param {Boolean} forcer - Analyser même si la dernière analyse est récente (page messagerie)
     * @return {Promise<Object>} Promise résolue avec les données de l'historique
     */
    async analyserMessagerie(forcer = false)
    {
        // Initialiser le tableau des nouvelles données
        this._tabHistoTdc = {};
        const nouvelles = await new AnalyseMessagerie().analyserMessagerie(forcer);
        Object.assign(this._tabHistoTdc, nouvelles);
        if (Object.keys(this._tabHistoTdc).length > 0) {
            // Récupérer les alliances et combiner les données en une seule opération
            try {
                await this._finaliser();
            } catch (erreur) {
                console.warn("Erreur lors de la finalisation de l'historique:", erreur);
            }
        }
        return this._tabHistoTdc;
    }

    /**
     * Finalise l'historique : récupère les alliances, combine les données et sauvegarde
     *
     * @private
     * @method _finaliser
     * @return {Promise} Promise résolue quand tout est terminé
     */
    async _finaliser()
    {
        // alliances des cibles (via l'API Fourmizzz)
        await Promise.resolve(this._recupererAlliances()).catch((erreur) => console.warn("Erreur lors de la récupération des alliances:", erreur));
        const historiqueLocalStorage = this.chargerHistorique();
        // le forum n'est consulté que si la synchronisation est activée, et jamais plus de 30 secondes
        let historiqueForum = {};
        if (Historique.synchronisationForumActive()) {
            historiqueForum = await Promise.race([
                Promise.resolve(this._chargerDonneesForum()).catch(() => ({})),
                new Promise((resolve) => setTimeout(() => resolve({}), 30000))
            ]) || {};
        }
        // les données de la messagerie remplacent TOUJOURS les données existantes
        // (le forum est modifiable par d'autres membres : toutes les chaînes sont neutralisées)
        // puis l'historique est plafonné (90 jours, 2000 entrées) et allégé (champs vides ou obsolètes retirés)
        this._tabHistoTdc = Historique.plafonner(Utils.neutraliser({
            ...historiqueLocalStorage,
            ...historiqueForum,
            ...this._tabHistoTdc
        }));
        // Sauvegarde finale unique (localStorage, puis forum si activé)
        this._sauvegarderFinale();
    }

    /**
     * La synchronisation de l'historique sur le forum d'alliance est-elle activée ?
     */
    static synchronisationForumActive()
    {
        return !!(monProfil.parametre["syncForumHistorique"] && monProfil.parametre["syncForumHistorique"].valeur);
    }

    /**
     * Récupère les informations d'un joueur
     *
     * @private
     * @method _getInfosJoueur
     * @param {String} pseudo - Pseudo du joueur
     * @return {Promise} Promise avec les infos du joueur
     */
    async _getInfosJoueur(pseudo)
    {
        // alliance issue de l'export public de l'API Fourmizzz
        try {
            const joueur = await ApiFourmizzz.joueur(pseudo);
            return { Alliance: joueur && joueur.alliance ? joueur.alliance : "" };
        } catch (error) {
            console.warn("Erreur lors de la récupération de l'alliance pour", pseudo, ":", error);
            return { Alliance: "" };
        }
    }

    /**
     * Charge les données d'historique depuis le forum
     * (section consultée une seule fois, puis le sujet du joueur)
     *
     * @private
     * @method _chargerDonneesForum
     * @return {Promise<Object>} Promise avec les données du forum
     */
    async _chargerDonneesForum()
    {
        // Utiliser l'instance globale de PageForum
        const forum = window.forumGlobal || new ForumAlliance();
        try {
            const contenuSujet = await forum.lireSujetHistoriqueTDC();
            // Extraire le JSON du contenu du sujet
            const matchJson = contenuSujet.match(/\{[\s\S]*\}/);
            if (!matchJson) {
                return {};
            }
            // Décoder les entités HTML (document inerte) avant de parser le JSON
            return JSON.parse(Utils.texteDe(matchJson[0]));
        } catch (error) {
            console.warn("Erreur lors de la lecture des données du forum:", error);
            return {};
        }
    }

    /**
     * Synchronise l'historique avec le forum
     * Utilise la méthode optimisée de Forum.js
     *
     * @method synchroniserAvecForum
     * @return {Promise} Promise résolue quand la synchronisation est terminée
     */
    async synchroniserAvecForum()
    {
        const forum = window.forumGlobal || new ForumAlliance();
        try {
            await forum.gererSujetHistoriqueTDC(this._tabHistoTdc);
        } catch (error) {
            console.warn("Erreur lors de la synchronisation avec le forum:", error);
        }
    }

    /**
     * Récupère les alliances pour toutes les entrées qui ont une cible
     * (une seule recherche par pseudo, même s'il apparaît dans plusieurs entrées)
     *
     * @private
     * @method _recupererAlliances
     */
    async _recupererAlliances()
    {
        // pseudo -> entrées sans alliance
        const parCible = new Map();
        for (const [msgId, entree] of Object.entries(this._tabHistoTdc)) {
            if (entree.cible && !entree.alliance) {
                if (!parCible.has(entree.cible)) {
                    parCible.set(entree.cible, []);
                }
                parCible.get(entree.cible).push(msgId);
            }
        }
        await Promise.all([...parCible].map(async ([cible, msgIds]) => {
            const infos = await this._getInfosJoueur(cible);
            if (infos && infos.Alliance) {
                msgIds.forEach((msgId) => {
                    if (this._tabHistoTdc[msgId]) {
                        this._tabHistoTdc[msgId].alliance = infos.Alliance;
                    }
                });
            }
        }));
    }

    /**
     * Sauvegarde finale unique dans localStorage et forum
     * Les données de la messagerie remplacent TOUJOURS les données existantes
     *
     * @private
     * @method _sauvegarderFinale
     */
    _sauvegarderFinale()
    {
        try {
            // Préparer les données finales avec métadonnées
            const dataFinale = {
                ...this._tabHistoTdc,
                timestamp: new Date().toISOString(),
                serveur: Utils.serveur
            };

            // Sauvegarder dans localStorage (remplace complètement les données existantes)
            Utils.ecrireStockage(STOCKAGE.HISTORIQUE, dataFinale);

            // Synchroniser avec le forum si l'option est active (les données de la messagerie remplacent les données du forum)
            if (Historique.synchronisationForumActive()) {
                this.synchroniserAvecForum().catch(error => {
                    console.warn("Erreur lors de la synchronisation finale avec le forum:", error);
                });
            }

            // Rafraîchir l'affichage si nécessaire
            this._rafraichirAffichage();
        } catch (error) {
            console.warn("Erreur lors de la sauvegarde finale:", error);
        }
    }

    /**
     * Affiche l'historique dans un conteneur : données enregistrées fusionnées avec celles en mémoire,
     * HTML inséré, récupération des alliances manquantes lancée, filtres et graphique initialisés.
     *
     * @method afficherDans
     * @param {String|jQuery} conteneur - Sélecteur ou objet jQuery
     * @return {Historique} this
     */
    afficherDans(conteneur)
    {
        this._conteneur = $(conteneur);
        this._tabHistoTdc = { ...this._tabHistoTdc, ...this.chargerHistorique() };
        const vue = new VueHistorique(this);
        this._conteneur.html(vue.genererHTML(Object.values(this._tabHistoTdc)));
        Promise.resolve(this._recupererAlliances()).catch((erreur) => console.warn("Erreur lors de la récupération des alliances:", erreur));
        vue.initialiser();
        return this;
    }

    /**
     * Rafraîchit l'affichage de l'historique TDC s'il est visible
     *
     * @private
     * @method _rafraichirAffichage
     */
    _rafraichirAffichage()
    {
        const historique = this._conteneur ? this : (window.historiqueGlobal || this);
        const conteneur = historique._conteneur || $("#o_histo").parent();
        if (conteneur.length && conteneur.is(":visible")) {
            historique.afficherDans(conteneur);
        }
    }

    /**
     * Charge l'historique depuis localStorage
     *
     * @method chargerHistorique
     * @return {Object} Données d'historique
     */
    chargerHistorique()
    {
        try {
            const data = Utils.lireStockage(STOCKAGE.HISTORIQUE, {});
            // Retirer les métadonnées pour ne garder que les données TDC
            const { timestamp, serveur, ...historique } = data;
            // les données peuvent venir du forum d'alliance (modifiable par d'autres membres) : jamais de HTML
            return Utils.neutraliser(historique);
        } catch (error) {
            console.warn("Erreur lors du chargement de l'historique:", error);
            return {};
        }
    }

    /**
     * Prépare les données pour le graphique d'évolution
     * (seuls les butins, vols et chasses réussies changent le terrain ; un champ qte absent vaut 0)
     *
     * @method preparerDonneesGraphique
     * @param {Array} entrees - Liste des entrées d'historique
     * @return {Object} Données formatées pour Highcharts
     */
    preparerDonneesGraphique(entrees)
    {
        // Récupérer le TDC actuel depuis les données du joueur
        const tdcActuel = this.getTdcActuel();
        // séries de points (dans l'ordre de traitement d'un même instant) et sens de la variation du terrain
        const series = [
            {cle: "butin", type: "Butin", libelle: "Butin", signe: 1},
            {cle: "vol", type: "Vol", libelle: "Vol", signe: -1},
            {cle: "chasse", type: "Chasse", libelle: "Chasse réussie", signe: 1}
        ];
        const serieDe = (entree) => entree.type === "Chasse" && entree.resultat !== "réussie" ? null : series.find((s) => s.type === entree.type);

        // TDC d'origine : TDC actuel moins tous les événements ; événements groupés par instant
        let tdcOrigine = tdcActuel;
        const groupes = {};
        entrees.forEach((entree) => {
            const serie = serieDe(entree);
            if (!serie) {
                return;
            }
            tdcOrigine -= serie.signe * (entree.qte || 0);
            const timestamp = new Date(entree.date).getTime();
            if (!groupes[timestamp]) {
                groupes[timestamp] = {butin: [], vol: [], chasse: []};
            }
            groupes[timestamp][serie.cle].push(entree);
        });

        const resultat = {solde: [], butin: [], vol: [], chasse: [], tdcActuel, tdcOrigine, totalEntrees: entrees.length};

        // Point de départ (TDC d'origine), une minute avant le premier événement de l'historique
        const temps = entrees.map((e) => new Date(e.date).getTime()).filter((t) => !isNaN(t));
        if (temps.length > 0) {
            resultat.solde.push([Math.min(...temps) - 60000, tdcOrigine]);
        }

        let soldeActuel = tdcOrigine;
        Object.keys(groupes).map(Number).sort((a, b) => a - b).forEach((timestamp) => {
            series.forEach((serie) => {
                const liste = groupes[timestamp][serie.cle];
                const qte = liste.reduce((somme, e) => somme + (e.qte || 0), 0);
                if (qte > 0) {
                    soldeActuel += serie.signe * qte;
                    const premiere = liste[0];
                    resultat[serie.cle].push({
                        x: timestamp,
                        y: soldeActuel,
                        qte: qte,
                        type: serie.cle,
                        entree: {
                            type: serie.libelle,
                            qte: qte,
                            cible: premiere.cible || 'N/A',
                            alliance: premiere.alliance || null,
                            lieu: premiere.lieu || null
                        }
                    });
                    resultat.solde.push([timestamp, soldeActuel]);
                }
            });
        });
        return resultat;
    }

    /**
     * Récupère le TDC actuel depuis les données du joueur
     *
     * @method getTdcActuel
     * @return {Number} TDC actuel en cm²
     */
    getTdcActuel()
    {
        try {
            // le terrain affiché dans l'en-tête du jeu est la valeur la plus fraîche
            if (Utils.terrain > 0)
                return Utils.terrain;
            const donneesJoueur = Utils.lireStockage(STOCKAGE.JOUEUR, {});
            const terrain = donneesJoueur.terrain || donneesJoueur.Terrain || 0;

            // Convertir en nombre si c'est une chaîne
            if (typeof terrain === 'string') {
                return Utils.analyserNombre(terrain) || 0;
            }

            return terrain || 0;
        } catch (error) {
            console.warn("Erreur lors de la récupération du TDC actuel:", error);
            return 0;
        }
    }

    /**
     * Obtient les statistiques de l'historique
     *
     * @method getStatistiques
     * @param {Array} entrees - Entrées à résumer (par défaut : l'historique stocké)
     * @return {Object} Statistiques de l'historique
     */
    getStatistiques(entrees = null)
    {
        const liste = entrees || Object.values(this.chargerHistorique());
        const stats = {
            totalEntrees: liste.length,
            totalButin: 0,
            totalVol: 0,
            totalChasse: 0,
            soldeTotal: 0,
            attaques: 0,
            attaquesReussies: 0,
            attaquesEchouees: 0,
            chasses: 0,
            chassesReussies: 0,
            chassesEchouees: 0,
            rebellions: 0,
            invasions: 0,
            invasionsRepoussees: 0,
            invasionsEchouees: 0,
            totalFourmisTuees: 0,
            totalEnnemisTues: 0,
            totalTrophees: 0,
            derniereActivite: null
        };

        liste.forEach((entree) => Historique._compter(stats, entree));
        return stats;
    }

}
/**
* Plafond de l'historique stocké (localStorage et forum) : 90 jours, et au plus 2000 entrées (les plus récentes).
*/
Historique.DUREE_CONSERVATION = 90 * 24 * 3600 * 1000;
Historique.NB_MAX_ENTREES = 2000;
/**
* Champs écrits par les anciennes versions et jamais relus : retirés des entrées stockées.
*/
Historique.CHAMPS_OBSOLETES = ["armeeAttaque", "armeeDefense", "trophies", "butins", "vol", "ressourcesPillees", "expeditions",
    "dateOriginale", "detailsRecuperes", "messageId", "degatsNous", "degatsNousBonus", "degatsEnnemi", "degatsEnnemiBonus"];
/**
* Résultat d'une entrée favorable au joueur : true, false, ou null si le type n'a pas de résultat à juger.
* (attaque et chasse : réussie ; invasion : repoussée ; vol : jamais ; butin et rébellion : toujours)
*/
Historique.estFavorable = function(entree)
{
    switch (entree.type) {
        case "Attaque":
        case "Chasse":
            return entree.resultat === "réussie";
        case "Invasion":
            return entree.resultat === "repoussée";
        case "Vol":
            return false;
        case "Butin":
        case "Rébellion":
            return true;
        default:
            return null;
    }
};
/**
* Statistiques : compteurs de terrain (champ, sens) et de résultats (total, favorables, défavorables) par type.
*/
Historique.STATS_TERRAIN = {"Butin": ["totalButin", 1], "Vol": ["totalVol", -1], "Chasse": ["totalChasse", 1]};
Historique.STATS_RESULTAT = {
    "Attaque": ["attaques", "attaquesReussies", "attaquesEchouees"],
    "Chasse": ["chasses", "chassesReussies", "chassesEchouees"],
    "Invasion": ["invasions", "invasionsRepoussees", "invasionsEchouees"]
};
/**
* Ajoute une entrée aux statistiques (getStatistiques).
*/
Historique._compter = function(stats, entree)
{
    const terrain = Historique.STATS_TERRAIN[entree.type];
    if (terrain) {
        const qte = entree.qte || 0;
        stats[terrain[0]] += qte;
        stats.soldeTotal += terrain[1] * qte;
    }
    const resultat = Historique.STATS_RESULTAT[entree.type];
    if (resultat) {
        stats[resultat[0]]++;
        stats[Historique.estFavorable(entree) ? resultat[1] : resultat[2]]++;
    }
    if (entree.type === "Rébellion") {
        stats.rebellions++;
    }
    // statistiques de combat
    stats.totalFourmisTuees += entree.fourmisTuees || 0;
    stats.totalEnnemisTues += entree.ennemisTues || 0;
    stats.totalTrophees += entree.trophees || 0;
    if (!stats.derniereActivite || new Date(entree.date) > new Date(stats.derniereActivite)) {
        stats.derniereActivite = entree.date;
    }
};
/**
* Copie allégée d'une entrée : sans les champs obsolètes ni les champs vides (0, "", [], null).
* Tous les lecteurs lisent un champ absent comme 0 / vide. Sont toujours gardés : type, date, et qte des
* butins, vols et chasses (les versions précédentes de l'extension, qui peuvent relire le forum, l'utilisent sans défaut).
*/
Historique.alleger = function(entree)
{
    const resultat = {};
    const avecQte = ["Butin", "Vol", "Chasse"].includes(entree.type);
    for (const [cle, valeur] of Object.entries(entree)) {
        const vide = valeur === "" || valeur === 0 || valeur === null || valeur === undefined || (Array.isArray(valeur) && valeur.length === 0);
        const toujours = cle === "type" || cle === "date" || (cle === "qte" && avecQte);
        if ((toujours || !vide) && !Historique.CHAMPS_OBSOLETES.includes(cle)) {
            resultat[cle] = valeur;
        }
    }
    if (avecQte && resultat.qte === undefined) {
        resultat.qte = 0;
    }
    return resultat;
};
/**
* Plafonne l'historique : entrées datées de moins de DUREE_CONSERVATION, au plus NB_MAX_ENTREES (les plus récentes),
* allégées. Les entrées sans date lisible sont écartées (elles fausseraient la chronologie).
*/
Historique.plafonner = function(historique, maintenant = Date.now())
{
    const limite = maintenant - Historique.DUREE_CONSERVATION;
    const resultat = {};
    Object.entries(historique)
        .map(([cle, entree]) => [cle, entree, entree && typeof entree === "object" ? new Date(entree.date).getTime() : NaN])
        .filter(([cle, entree, temps]) => temps >= limite)
        .sort((a, b) => b[2] - a[2])
        .slice(0, Historique.NB_MAX_ENTREES)
        .forEach(([cle, entree]) => {
            resultat[cle] = Historique.alleger(entree);
        });
    return resultat;
};
