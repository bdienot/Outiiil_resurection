/*
 * class/SyntheseFourmiliere.js
 * Données de la synthèse de la fourmilière : lecture des pages du jeu (avec cache de session), de l'API et calculs, sans HTML.
 * Extrait de page/fourmiliere.js (lot L5) ; l'affichage reste dans PageFourmiliere.
 **********************************************************************/

/**
* Données de la page fourmiliere.php : ressources (page courante et Ressources.php), pontes (Reine.php),
* constructions (construction.php), recherches (laboratoire.php) et informations publiques du joueur (API).
*
* @class SyntheseFourmiliere
*/
class SyntheseFourmiliere
{
    constructor()
    {
        this.donneesRessources = null;
        this.donneesReine = null;
        this.donneesConstruction = null;
        this.donneesRecherche = null;
        this.donneesJoueur = null;
    }
    /**
    * Charge toutes les données : les pages du jeu l'une après l'autre (pas de rafale), le joueur depuis l'API
    * en parallèle. Chaque chargement retombe sur des données vides en cas d'échec : on affiche ce qu'on a.
    *
    * @method charger
    * @return {Promise<SyntheseFourmiliere>}
    */
    async charger()
    {
        const joueur = this.chargerDonneesJoueur().catch((erreur) => console.warn("Outiiil : données du joueur indisponibles", erreur));
        for(const charger of [this.chargerDonneesRessources, this.chargerDonneesReine, this.chargerDonneesConstruction, this.chargerDonneesRecherche]){
            try{
                await charger.call(this);
            }catch(erreur){
                console.warn("Outiiil : impossible de charger certaines données de la synthèse", erreur);
            }
        }
        await joueur;
        return this;
    }

    // ========================================
    // LECTURE DES PAGES DU JEU
    // ========================================

    /**
    * Lit une page du jeu et en extrait des données : une requête, une seule analyse dans un document inerte
    * (ni images ni scripts chargés). Le résultat est gardé 2 minutes pour la session ; content.js l'efface
    * quand on visite la page d'origine (une ponte ou une construction lancée y apparaît aussitôt).
    *
    * @private
    * @method _extraire
    * @param {String} page page du jeu (Ressources.php…)
    * @param {Function} extraire (document jQuery) => données sérialisables en JSON
    * @param {*} parDefaut données renvoyées si la page est inaccessible
    * @return {Promise}
    */
    _extraire(page, extraire, parDefaut)
    {
        const entree = SyntheseFourmiliere.lireCache()[page];
        if(entree && Date.now() - entree.t < SyntheseFourmiliere.DUREE_CACHE) return Promise.resolve(entree.d);
        return Promise.resolve($.ajax({url : `${location.origin}/${page}`, dataType : "html", timeout : 15000})).then((html) => {
            const donnees = extraire(Utils.parseHtml(html)), maj = SyntheseFourmiliere.lireCache();
            maj[page] = {t : Date.now(), d : donnees};
            try{ sessionStorage.setItem(SyntheseFourmiliere.CLE_CACHE, JSON.stringify(maj)); }catch(e){ /* stockage plein : sans cache */ }
            return donnees;
        }, () => parDefaut);
    }
    /**
    * Données gardées pour la session, par page du jeu : {page : {t : date de lecture, d : données}}.
    *
    * @static
    * @method lireCache
    * @return {Object}
    */
    static lireCache()
    {
        try{ return JSON.parse(sessionStorage.getItem(SyntheseFourmiliere.CLE_CACHE)) || {}; }catch(e){ return {}; }
    }
    /**
    * Oublie les données gardées pour une page du jeu (appelé quand on la visite).
    *
    * @static
    * @method oublierPage
    * @param {String} page page du jeu (Reine.php…)
    */
    static oublierPage(page)
    {
        const cache = SyntheseFourmiliere.lireCache();
        if(!cache[page]) return;
        delete cache[page];
        sessionStorage.setItem(SyntheseFourmiliere.CLE_CACHE, JSON.stringify(cache));
    }
    /**
    * Ouvrières affectées à la récolte (Ressources.php), ajoutées à la production lue sur la page courante.
    *
    * @method chargerDonneesRessources
    * @return {Promise<Object>}
    */
    chargerDonneesRessources()
    {
        this.analyserProductionLocale();
        return this._extraire("Ressources.php", (page) => ({
            ouvrieresNourriture : parseInt(page.find("#RecolteNourriture").val()) || 0,
            ouvrieresMateriaux : parseInt(page.find("#RecolteMateriaux").val()) || 0
        }), {}).then((ouvrieres) => {
            this.donneesRessources = {...this.donneesRessources, ...ouvrieres};
            return this.donneesRessources;
        });
    }
    /**
    * Pontes en cours (Reine.php) : {rang : {unites, garnison, temps_requis, temps_restant}}.
    *
    * @method chargerDonneesReine
    * @return {Promise<Object>}
    */
    chargerDonneesReine()
    {
        return this._extraire("Reine.php", (page) => {
            const pontes = {};
            page.find(".tableau_leger tr").each((e, ligne) => {
                if(e > 0){
                    const td = $(ligne).find("td");
                    pontes[e] = {
                        unites : td.eq(0).text().trim(),
                        garnison : td.eq(1).text().trim(),
                        temps_requis : td.eq(2).text().trim(),
                        temps_restant : td.eq(3).text().trim()
                    };
                }
            });
            return pontes;
        }, {}).then((pontes) => this.donneesReine = pontes);
    }
    /**
    * Constructions (construction.php).
    *
    * @method chargerDonneesConstruction
    * @return {Promise<Object>} {encours : {encours, fin_encours}, liste : [{titre, niveau, infos}]}
    */
    chargerDonneesConstruction()
    {
        return this._chargerAmeliorations("construction.php", " se termine dans : ").then((d) => this.donneesConstruction = d);
    }
    /**
    * Recherches (laboratoire.php), présentées dans le jeu comme les constructions.
    *
    * @method chargerDonneesRecherche
    * @return {Promise<Object>} {encours : {encours, fin_encours}, liste : [{titre, niveau, infos}]}
    */
    chargerDonneesRecherche()
    {
        return this._chargerAmeliorations("laboratoire.php", " terminé dans: ").then((d) => this.donneesRecherche = d);
    }
    /**
    * @private
    * @method _chargerAmeliorations
    * @param {String} page construction.php ou laboratoire.php
    * @param {String} separateur texte entre le nom de l'évolution en cours et sa durée restante
    */
    _chargerAmeliorations(page, separateur)
    {
        return this._extraire(page, (doc) => ({
            encours : SyntheseFourmiliere.parserDateFin(doc.find("nav#menu").nextAll("strong").text(), separateur),
            liste : doc.find(".desciption_amelioration").map((e, bloc) => {
                const br = $(bloc).find(".pas_sur_telephone br").get(0);
                return {
                    titre : $(bloc).find("H2").text(),
                    niveau : parseInt($(bloc).find(".niveau_amelioration").text().split(" ")[1]),
                    infos : br && br.nextSibling ? br.nextSibling.nodeValue : ""
                };
            }).get()
        }), {encours : {encours : "", fin_encours : ""}, liste : []});
    }
    /**
    * Évolution en cours : « - Nom<separateur>1J 2H 3m 4s reste… » → nom et date de fin (jj/mm/aaaa hh:mm).
    * La durée est lue par Utils.timeToInt (seuls les éléments « nombre + J, H, m ou s » sont gardés).
    *
    * @static
    * @method parserDateFin
    * @param {String} texte ligne de la page
    * @param {String} separateur texte entre le nom et la durée
    * @return {Object} {encours, fin_encours}, vides si rien n'est en cours
    */
    static parserDateFin(texte, separateur)
    {
        if(!texte) return {encours : "", fin_encours : ""};
        const [debut, suite] = texte.split(separateur),
            duree = (suite || "").split("reste")[0].split(" ").filter((element) => /^\d+[JHms]$/i.test(element)).join(" "),
            fin = new Date(Date.now() + Utils.timeToInt(duree) * 1000);
        return {
            encours : debut.replace("- ", ""),
            fin_encours : fin.toLocaleString("fr-FR", {year : "numeric", month : "2-digit", day : "2-digit", hour : "2-digit", minute : "2-digit"})
        };
    }
    /**
    * Données publiques du joueur connecté, lues dans l'export de l'API Fourmizzz ({} si indisponibles).
    *
    * @method chargerDonneesJoueur
    * @return {Promise<Object>}
    */
    async chargerDonneesJoueur()
    {
        let joueur = null;
        try{
            joueur = await ApiFourmizzz.joueur(monProfil.pseudo);
        }catch(erreur){
            console.warn("Impossible de charger les données du joueur depuis l'API Fourmizzz:", erreur);
        }
        if(!joueur) return this.donneesJoueur = {};
        const etats = [];
        if(joueur.isBanned) etats.push("Banni");
        if(joueur.onHoliday) etats.push("En vacances");
        if(joueur.masterPlayerId){
            const colonisateur = await ApiFourmizzz.joueurParId(joueur.masterPlayerId).catch(() => null);
            etats.push("Colonisé" + (colonisateur ? " par " + colonisateur.pseudo : ""));
        }
        return this.donneesJoueur = {
            alliance : joueur.alliance || "",
            etat : etats.length ? etats.join(", ") : "Normal",
            colonies : String(await ApiFourmizzz.nombreColonies(joueur.id).catch(() => "N/A")),
            x : joueur.x,
            y : joueur.y,
            terrain : numeral(joueur.field).format() + " cm²",
            fourmilière : numeral(joueur.buildingScore).format(),
            technologie : numeral(joueur.technologyScore).format(),
            combat : numeral(joueur.trophyScore).format() + " (trophées)"
        };
    }
    /**
    * Ressources lues sur la page courante (fourmiliere.php) : stocks et remplissage de la boîte d'infos,
    * production de l'infobulle du terrain (totaux par Production.productionParJour, détail par detailInfobulle).
    * Sans infobulle, la production est inconnue (productionConnue faux) ; sans boîte d'infos non plus, {}.
    *
    * @method analyserProductionLocale
    */
    analyserProductionLocale()
    {
        try{
            const boite = $("#tableau_boite_info"), totaux = Production.productionParJour(), detail = totaux ? SyntheseFourmiliere.detailInfobulle() : null;
            if(!detail && !boite.length){
                this.donneesRessources = {};
                return this;
            }
            const stock = (i) => parseInt(boite.find(".texte_ligne_boite_info").eq(i).text().replace(/[\s,]/g, "")) || 0,
                remplissage = (jauge) => parseFloat((boite.find(jauge).attr("style") || "").replace("width:", "").replace(";", "").replace("%", "")) || 0;
            this.donneesRessources = {
                stockNourriture : stock(1),
                stockMateriaux : stock(2),
                pourcentageNourriture : remplissage(".jauge_nourriture"),
                pourcentageMateriaux : remplissage(".jauge_materiaux"),
                totalProductionNourriture : detail ? totaux.nourriture : 0,
                totalProductionMateriaux : detail ? totaux.materiaux : 0,
                productionRecolteNourriture : detail ? detail.recolteNourriture : 0,
                productionRecolteMateriaux : detail ? detail.recolteMateriaux : 0,
                productionChampignonniere : detail ? detail.champignonniere : 0,
                consommationTroupes : detail ? detail.consommation : 0,
                nombreOuvrieres : parseInt($("#nb_ouvrieres").text()) || 0,
                productionConnue : !!detail
            };
        }catch(erreur){
            this.donneesRessources = {};
        }
        return this;
    }
    /**
    * Lignes de l'infobulle du terrain que Production.productionParJour ne renvoie pas : elles suivent la ligne
    * « Total par Jour » (récolte du terrain, champignonnière, consommation de l'armée).
    *
    * @static
    * @method detailInfobulle
    * @return {Object|null} {recolteNourriture, recolteMateriaux, champignonniere, consommation}, valeurs sans signe
    */
    static detailInfobulle()
    {
        const lignes = Production.lignesInfobulle();
        if(!lignes) return null;
        const total = lignes.toArray().findIndex((tr) => $(tr).text().includes("Total par Jour"));
        if(total < 0) return null;
        const valeur = (ligne, colonne) => parseInt(lignes.eq(total + ligne).find("td").eq(colonne).text().replace(/[^\d]/g, "")) || 0;
        return {recolteNourriture : valeur(1, 1), recolteMateriaux : valeur(1, 2), champignonniere : valeur(2, 1), consommation : valeur(3, 1)};
    }

    // ========================================
    // CALCULS
    // ========================================

    /**
    * Bilan quotidien des ressources. Une valeur que la page ne donne pas vaut null (affichée « ? ») :
    * la production du terrain et la consommation de l'armée ne sont connues que par l'infobulle du terrain.
    *
    * @method bilanRessources
    * @return {Object} {nourriture : {...}, materiaux : {...}, champignonniere, consommation}
    */
    bilanRessources()
    {
        const r = this.donneesRessources || {}, connue = !!r.productionConnue,
            champignonniere = this.productionChampignonniere(),
            consommation = connue ? r.consommationTroupes : null,
            ressource = (stock, capacite, pourcentage, terrain, ouvrieres, production) => ({
                stock, capacite, pourcentage, terrain, ouvrieres, production,
                joursAvantPlein : production === null ? null : (production > 0 ? Math.round((capacite - stock) / production) : 0)
            }),
            terrainN = connue ? r.productionRecolteNourriture : null,
            terrainM = connue ? r.productionRecolteMateriaux : null,
            nourriture = ressource(Utils.nourriture, this.capaciteNourriture(), this.pourcentageNourriture(), terrainN, r.ouvrieresNourriture || 0, terrainN === null ? null : terrainN + champignonniere),
            materiaux = ressource(Utils.materiaux, this.capaciteMateriaux(), this.pourcentageMateriaux(), terrainM, r.ouvrieresMateriaux || 0, terrainM);
        nourriture.solde = nourriture.production === null || consommation === null ? null : nourriture.production - consommation;
        materiaux.solde = materiaux.production;
        return {nourriture, materiaux, champignonniere, consommation};
    }
    /**
    * Production quotidienne de la champignonnière : celle de l'infobulle, sinon celle de son niveau (Couts).
    *
    * @method productionChampignonniere
    * @return {Integer}
    */
    productionChampignonniere()
    {
        if(this.donneesRessources?.productionConnue) return this.donneesRessources.productionChampignonniere;
        return Couts.productionChampignonniere(monProfil.niveauConstruction[CONSTR.CHAMPIGNONNIERE] || 0);
    }
    /**
    * Capacité de l'entrepôt de nourriture : déduite du stock et du remplissage affichés, sinon de son niveau.
    *
    * @method capaciteNourriture
    * @return {Integer} 0 si le niveau est inconnu (plutôt qu'une capacité fausse)
    */
    capaciteNourriture()
    {
        return this._capacite(this.donneesRessources?.stockNourriture, this.donneesRessources?.pourcentageNourriture, CONSTR.ENTREPOT_NOURRITURE);
    }
    /**
    * Capacité de l'entrepôt de matériaux (voir capaciteNourriture).
    *
    * @method capaciteMateriaux
    * @return {Integer}
    */
    capaciteMateriaux()
    {
        return this._capacite(this.donneesRessources?.stockMateriaux, this.donneesRessources?.pourcentageMateriaux, CONSTR.ENTREPOT_MATERIAUX);
    }
    /**
    * @private
    * @method _capacite
    */
    _capacite(stock, pourcentage, construction)
    {
        if(pourcentage > 0 && stock > 0) return Math.round(stock / (pourcentage / 100));
        const niveau = parseInt(monProfil.niveauConstruction[construction]);
        return Number.isInteger(niveau) && niveau >= 0 ? Couts.capaciteEntrepot(niveau) : 0;
    }
    /**
    * Remplissage de l'entrepôt de nourriture (%) : celui de la boîte d'infos, sinon stock / capacité.
    *
    * @method pourcentageNourriture
    * @return {Number}
    */
    pourcentageNourriture()
    {
        if(this.donneesRessources?.pourcentageNourriture > 0) return this.donneesRessources.pourcentageNourriture;
        const capacite = this.capaciteNourriture();
        return capacite > 0 ? Math.min(100, (Utils.nourriture / capacite) * 100) : 0;
    }
    /**
    * Remplissage de l'entrepôt de matériaux (%), voir pourcentageNourriture.
    *
    * @method pourcentageMateriaux
    * @return {Number}
    */
    pourcentageMateriaux()
    {
        if(this.donneesRessources?.pourcentageMateriaux > 0) return this.donneesRessources.pourcentageMateriaux;
        const capacite = this.capaciteMateriaux();
        return capacite > 0 ? Math.min(100, (Utils.materiaux / capacite) * 100) : 0;
    }
    /**
    * Somme des niveaux de recherche connus.
    *
    * @method niveauTechnologique
    * @return {Integer}
    */
    niveauTechnologique()
    {
        return monProfil.niveauRecherche.reduce((total, niveau) => total + (niveau || 0), 0);
    }
    /**
    * Somme des niveaux de construction connus.
    *
    * @method niveauConstruction
    * @return {Integer}
    */
    niveauConstruction()
    {
        return monProfil.niveauConstruction.reduce((total, niveau) => total + (niveau || 0), 0);
    }
    /**
    * Données réellement lues (et non calculées), pour le message sous la synthèse.
    *
    * @method donneesReelles
    * @return {Array} libellés
    */
    donneesReelles()
    {
        const r = this.donneesRessources || {}, liste = [];
        if(r.productionChampignonniere > 0) liste.push("Champignonnière");
        if(r.productionRecolteNourriture > 0 || r.productionRecolteMateriaux > 0) liste.push("Production terrain");
        if(r.consommationTroupes > 0) liste.push("Consommation troupes");
        if(r.totalProductionNourriture > 0 || r.totalProductionMateriaux > 0) liste.push("Totaux production");
        if(r.ouvrieresNourriture > 0 || r.ouvrieresMateriaux > 0) liste.push("Ouvrières affectées");
        if(this.donneesReine && Object.keys(this.donneesReine).length > 0) liste.push("Ponte de la reine");
        if(this.donneesConstruction?.liste?.length > 0) liste.push("Constructions");
        if(this.donneesRecherche?.liste?.length > 0) liste.push("Recherches");
        if(this.donneesJoueur && Object.keys(this.donneesJoueur).length > 0) liste.push("Informations détaillées du joueur");
        return liste;
    }

    // ========================================
    // ENREGISTREMENT
    // ========================================

    /**
    * Reporte dans le profil (monProfil, puis Joueur.sauvegarder) ce que la synthèse a lu, si l'API a répondu :
    * niveaux (seulement les listes complètes : une liste vide ou partielle effacerait les niveaux connus),
    * coordonnées, et informations descriptives (alliance, état, colonies, combat). Terrain, fourmilière et
    * technologie sont des chaînes formatées ici : elles écraseraient les valeurs numériques du profil.
    *
    * @method sauvegarder
    * @return {SyntheseFourmiliere}
    */
    sauvegarder()
    {
        try{
            if(!this.donneesJoueur || !Object.keys(this.donneesJoueur).length) return this;
            const constructions = this.donneesConstruction?.liste?.map((item) => item.niveau),
                recherches = this.donneesRecherche?.liste?.map((item) => item.niveau),
                complements = {};
            if(constructions && constructions.length === CONSTRUCTION.length) monProfil.niveauConstruction = constructions;
            if(recherches && recherches.length === RECHERCHE.length) monProfil.niveauRecherche = recherches;
            if(Number.isFinite(this.donneesJoueur.x) && Number.isFinite(this.donneesJoueur.y)){
                monProfil.x = this.donneesJoueur.x;
                monProfil.y = this.donneesJoueur.y;
            }
            for(const cle of ["alliance", "etat", "colonies", "combat"])
                if(cle in this.donneesJoueur) complements[cle] = this.donneesJoueur[cle];
            complements.timestampDetaillees = new Date().toISOString();
            monProfil.sauvegarder(complements);
        }catch(erreur){
            console.warn("Erreur lors de la mise à jour des données du joueur:", erreur);
        }
        return this;
    }
}
SyntheseFourmiliere.CLE_CACHE = "outiiil_synthese";
SyntheseFourmiliere.DUREE_CACHE = 120000;
