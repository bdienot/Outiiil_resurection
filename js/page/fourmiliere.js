/*
 * page/fourmiliere.js
 * Page fourmiliere.php : synthèse de la fourmilière (ressources, évolutions, historique TDC).
 * Affichage seulement : les données sont lues et calculées par SyntheseFourmiliere (class/SyntheseFourmiliere.js).
 * Styles : section « Page fourmilière » de css/outiiil.css (préfixe o_fm_).
 **********************************************************************/

/**
* Remplace le contenu de fourmiliere.php par deux onglets : la synthèse (informations, reine, ressources,
* constructions, recherches) et l'historique TDC (Historique.afficherDans).
*
* @class PageFourmiliere
*/
class PageFourmiliere
{
    constructor()
    {
        /**
        * Données affichées.
        *
        * @property synthese
        * @type SyntheseFourmiliere
        */
        this.synthese = new SyntheseFourmiliere();
    }
    /**
    * Affiche les onglets et l'indicateur de chargement, puis la synthèse une fois les données lues.
    *
    * @method executer
    * @return {PageFourmiliere}
    */
    executer()
    {
        $("center").empty().append("<h1>Synthèse de la fourmiliere</h1>");
        this.creerOnglets();
        this.afficherIndicateurChargement();
        this.synthese.charger().then(() => {
            this.synthese.sauvegarder();
            this.afficherInfosJoueur();
        });
        return this;
    }

    // ========================================
    // ONGLETS
    // ========================================

    /**
    * Crée les onglets Synthèse et Historique TDC.
    *
    * @method creerOnglets
    */
    creerOnglets()
    {
        $("center").append(`
            <div class="o_fm_onglets">
                <div class="o_fm_ongletsBarre">
                    <button id="onglet-synthese" class="o_fm_onglet o_fm_actif">📊 Synthèse</button>
                    <button id="onglet-historique" class="o_fm_onglet">📈 Historique TDC</button>
                </div>
            </div>
            <div id="contenu-onglets" class="o_fm_contenu">
                <div id="contenu-synthese"></div>
                <div id="${PageFourmiliere.ID_HISTORIQUE}" class="o_fm_cache"></div>
            </div>`);
        $("#onglet-synthese").click(() => this.afficherOnglet("synthese"));
        $("#onglet-historique").click(() => this.afficherOnglet("historique"));
        return this;
    }
    /**
    * Affiche l'onglet choisi ; l'historique est (ré)affiché à chaque ouverture.
    *
    * @method afficherOnglet
    * @param {String} onglet "synthese" ou "historique"
    */
    afficherOnglet(onglet)
    {
        const historique = onglet === "historique";
        $("#contenu-synthese").toggle(!historique);
        $("#" + PageFourmiliere.ID_HISTORIQUE).toggle(historique);
        $("#onglet-synthese").toggleClass("o_fm_actif", !historique);
        $("#onglet-historique").toggleClass("o_fm_actif", historique);
        if(historique) this.afficherHistoriqueTDC();
        return this;
    }
    /**
    * Affiche l'historique TDC dans son onglet (instance globale si content.js l'a créée).
    *
    * @method afficherHistoriqueTDC
    */
    afficherHistoriqueTDC()
    {
        (window.historiqueGlobal || new Historique()).afficherDans("#" + PageFourmiliere.ID_HISTORIQUE)
            .catch((erreur) => console.warn("Erreur lors de l'affichage de l'historique:", erreur));
        return this;
    }

    // ========================================
    // SYNTHÈSE
    // ========================================

    /**
    * Indicateur affiché pendant la lecture des pages du jeu.
    *
    * @method afficherIndicateurChargement
    */
    afficherIndicateurChargement()
    {
        $("center").append(`
            <div id="indicateur-chargement" class="o_fm_bloc">
                <div class="o_fm_rouet"></div>
                <span class="o_fm_chargementTexte">Chargement des données de ressources...</span>
            </div>`);
        return this;
    }
    /**
    * Affiche la synthèse : informations générales et reine, ressources, constructions et recherches.
    *
    * @method afficherInfosJoueur
    */
    afficherInfosJoueur()
    {
        $("#indicateur-chargement").remove();
        const synthese = this.synthese, niveauGlobal = (niveau) => `<div class="o_fm_niveauGlobal">Niveau global: ${niveau}</div>`;
        $("#contenu-synthese").html(`
            <div id="bloc-infos-joueur" class="o_fm_bloc o_fm_ombre">
                <div class="o_fm_grille o_fm_grilleHaut">
                    ${this._cadre("mini_icone_info", "Informations Générales", "fourmiliere.php", this.genererInfosGenerales())}
                    ${this._cadre("mini_icone_ponte", "Reine", "Reine.php", this.genererBlocReine())}
                </div>
                <div class="o_fm_rangee">
                    ${this._cadre("mini_icone_ressources", "Ressources", "Ressources.php", `<div class="o_fm_marge">${this.genererTableauRessourcesComplet()}</div>`)}
                </div>
                <div class="o_fm_grille">
                    ${this._cadre("mini_icone_construction", "Constructions", "construction.php", niveauGlobal(synthese.niveauConstruction()) + `<div>${this.genererListeConstructions()}</div>`)}
                    ${this._cadre("mini_icone_recherche", "Laboratoire", "laboratoire.php", niveauGlobal(synthese.niveauTechnologique()) + `<div>${this.genererListeRecherches()}</div>`)}
                </div>
            </div>`);
        $("#contenu-synthese .o_fm_jaugeRemplie").each((i, jauge) => { jauge.style.width = jauge.dataset.largeur + "%"; });
        this.afficherMessageDonnees();
        return this;
    }
    /**
    * Cadre de la synthèse : titre avec icône et lien vers la page du jeu, puis contenu.
    *
    * @private
    * @method _cadre
    * @param {String} icone classe de la mini icône (mini_icone_…)
    * @param {String} titre
    * @param {String} page page du jeu ouverte par le lien « Ouvrir »
    * @param {String} contenu HTML
    * @return {String} HTML
    */
    _cadre(icone, titre, page, contenu)
    {
        return `
            <div class="section-info o_fm_cadre">
                <h3 class="o_titreCadre">
                    <div class="${icone}"></div> ${titre}
                    <a class="o_fm_ouvrir" href="${location.origin}/${page}" target="_blank">Ouvrir</a>
                </h3>
                ${contenu}
            </div>`;
    }
    /**
    * Tableau des informations générales : profil, données de l'API, serveur et Compte+.
    *
    * @method genererInfosGenerales
    * @return {String} HTML
    */
    genererInfosGenerales()
    {
        const joueur = this.synthese.donneesJoueur, lignes = [
            ["Pseudo", monProfil.pseudo],
            ["ID", monProfil.id],
            ["Position", `(${monProfil.x}, ${monProfil.y})`],
            ["Alliance", joueur?.alliance || Utils.alliance || "Aucune"],
            ["État", joueur?.etat || "N/A"],
            ["Colonies", joueur?.colonies || "N/A"],
            ["Terrain", joueur?.terrain || "N/A"],
            ["Fourmilière", joueur?.fourmilière || "N/A"],
            ["Technologie", joueur?.technologie || "N/A"],
            ["Combat", joueur?.combat || "N/A"],
            ["Serveur", Utils.serveur],
            ["Compte Plus", Utils.comptePlus ? "✅ Actif" : "❌ Inactif"]
        ];
        return `<table class="o_fm_table o_fm_infos">${lignes.map(([libelle, valeur]) => `<tr><td>${libelle}:</td><td>${Utils.echapper(String(valeur))}</td></tr>`).join("")}</table>`;
    }
    /**
    * Message sous la synthèse : données lues sur les pages du jeu, ou données estimées.
    *
    * @method afficherMessageDonnees
    */
    afficherMessageDonnees()
    {
        const ressources = this.synthese.donneesRessources;
        $("center").append(!ressources || !Object.keys(ressources).length
            ? `<div class="o_fm_message o_fm_messageEstime">⚠️ <strong>Données estimées</strong> - Utilisation des calculs par défaut (données réelles non disponibles)</div>`
            : `<div class="o_fm_message o_fm_messageReel">✅ <strong>Données réelles</strong> - ${this.synthese.donneesReelles().join(", ")} récupérées depuis la page</div>`);
        return this;
    }

    // ========================================
    // CONSTRUCTIONS ET RECHERCHES
    // ========================================

    /**
    * @method genererListeConstructions
    * @return {String} HTML
    */
    genererListeConstructions()
    {
        return this.genererListeActivites(this.synthese.donneesConstruction, CONSTRUCTION, monProfil.niveauConstruction);
    }
    /**
    * @method genererListeRecherches
    * @return {String} HTML
    */
    genererListeRecherches()
    {
        return this.genererListeActivites(this.synthese.donneesRecherche, RECHERCHE, monProfil.niveauRecherche);
    }
    /**
    * Liste des constructions ou des recherches lues sur la page du jeu (l'évolution en cours en rouge),
    * à défaut les noms et niveaux connus du profil.
    *
    * @method genererListeActivites
    * @param {Object} donnees {encours, liste} de SyntheseFourmiliere
    * @param {Array} noms CONSTRUCTION ou RECHERCHE
    * @param {Array} niveaux niveaux du profil
    * @return {String} HTML
    */
    genererListeActivites(donnees, noms, niveaux)
    {
        let lignes;
        if(donnees?.liste?.length > 0){
            const encours = donnees.encours?.encours;
            lignes = donnees.liste.filter((ligne) => ligne.titre && ligne.titre.trim() !== "").map((ligne) => {
                const enCours = !!encours && ligne.titre.includes(encours);
                return this._ligneActivite(ligne.titre, ligne.niveau, enCours ? `---> Niveau ${ligne.niveau + 1} terminé le ${donnees.encours.fin_encours}` : ligne.infos || `Niveau actuel: ${ligne.niveau}`, enCours);
            });
        }else
            lignes = noms.map((nom, i) => this._ligneActivite(nom, niveaux[i] || 0, `Niveau actuel: ${niveaux[i] || 0}`, false));
        return `<table class="o_fm_table o_fm_activites"><tbody>${lignes.join("")}</tbody></table>`;
    }
    /**
    * Ligne d'une construction ou d'une recherche : nom, jauge de niveau et information.
    *
    * @private
    * @method _ligneActivite
    * @param {String} titre
    * @param {Integer} niveau
    * @param {String} infos
    * @param {Boolean} enCours évolution en cours (en rouge)
    * @return {String} HTML
    */
    _ligneActivite(titre, niveau, infos, enCours)
    {
        const classe = enCours ? "o_fm_enCours" : (niveau > 0 ? "o_fm_construit" : "o_fm_absent");
        return `
            <tr class="${classe}">
                <td colspan="3">
                    <div class="o_fm_activiteTete">
                        <div class="o_fm_activiteNom">${Utils.echapper(titre)}</div>
                        <div class="o_fm_activiteJauge">${this.genererJaugeNiveau(niveau)}</div>
                    </div>
                    <div class="o_fm_activiteInfos">${Utils.echapper(infos)}</div>
                </td>
            </tr>`;
    }

    // ========================================
    // RESSOURCES
    // ========================================

    /**
    * Tableau des ressources : stocks et jauges, production, délai avant entrepôt plein, ouvrières,
    * détail de la production et solde. « ? » pour une valeur que la page ne donne pas.
    *
    * @method genererTableauRessourcesComplet
    * @return {String} HTML
    */
    genererTableauRessourcesComplet()
    {
        const bilan = this.synthese.bilanRessources(), n = bilan.nourriture, m = bilan.materiaux,
            nombre = (valeur, signe = "") => valeur === null ? "?" : signe + numeral(valeur).format("0,0"),
            jours = (valeur) => (valeur === null ? "?" : valeur) + " jours",
            couleur = (classe, positif) => positif ? classe : "o_fm_negatif";
        return `
            <table class="o_fm_ressources">
                <thead>
                    <tr>
                        <td>Stock</td>
                        <td><img src="images/icone/icone_pomme.png" height="18">${this.genererJaugeStock(n.stock, n.capacite, n.pourcentage)}</td>
                        <td><img src="images/icone/icone_bois.gif" height="18">${this.genererJaugeStock(m.stock, m.capacite, m.pourcentage)}</td>
                    </tr>
                </thead>
                <tbody>
                    ${this._ligneRessource("Production quotidienne", ["o_fm_n", nombre(n.production, "+")], ["o_fm_m", nombre(m.production, "+")])}
                    ${this._ligneRessource("Entrepôt plein dans...", [couleur("o_fm_n", n.joursAvantPlein === null || n.joursAvantPlein > 0), jours(n.joursAvantPlein)], [couleur("o_fm_m", m.joursAvantPlein === null || m.joursAvantPlein > 0), jours(m.joursAvantPlein)])}
                    ${this._ligneRessource("Ouvrières affectées", ["o_fm_n", nombre(n.ouvrieres)], ["o_fm_m", nombre(m.ouvrieres)])}
                    ${this._ligneRessource("Production terrain", ["o_fm_n", nombre(n.terrain, "+")], ["o_fm_m", nombre(m.terrain, "+")])}
                    ${this._ligneRessource("Champignonnière", ["o_fm_n", nombre(bilan.champignonniere, "+")], ["", "-"])}
                    ${this._ligneRessource("Consommation armée", ["o_fm_negatif", nombre(bilan.consommation, "-")], ["", "-"])}
                    ${this._ligneRessource("Solde net", [couleur("o_fm_n", n.solde === null || n.solde >= 0), nombre(n.solde, n.solde >= 0 ? "+" : "")], ["o_fm_m", nombre(m.solde, "+")], "o_fm_solde")}
                </tbody>
            </table>`;
    }
    /**
    * Ligne du tableau des ressources : libellé puis une cellule par ressource ([classe, texte]).
    *
    * @private
    * @method _ligneRessource
    * @return {String} HTML
    */
    _ligneRessource(libelle, nourriture, materiaux, classe = "")
    {
        return `<tr class="${classe}"><td>${libelle}</td><td class="${nourriture[0]}">${nourriture[1]}</td><td class="${materiaux[0]}">${materiaux[1]}</td></tr>`;
    }
    /**
    * Jauge de stock au style du jeu, avec lien vers Ressources.php.
    *
    * @method genererJaugeStock
    * @param {Number} stock
    * @param {Number} capacite
    * @param {Number} pourcentage remplissage
    * @return {String} HTML
    */
    genererJaugeStock(stock, capacite, pourcentage)
    {
        return `
            <a href="${location.origin}/Ressources.php" target="_blank" class="o_fm_lienJauge">
                <span class="o_fm_stock">${numeral(stock).format("0,0")}</span>
                <div class="o_fm_jauge o_fm_jaugeStock">
                    <div class="o_fm_jaugeRemplie" data-largeur="${Math.min(pourcentage, 100)}">${numeral(Math.round(pourcentage)).format("0,0")}%</div>
                </div>
                <span class="o_fm_capacite">Capacité : ${numeral(capacite).format("0,0")}</span>
            </a>`;
    }
    /**
    * Jauge de niveau au style du jeu (pleine au niveau 100).
    *
    * @method genererJaugeNiveau
    * @param {Integer} niveau
    * @return {String} HTML
    */
    genererJaugeNiveau(niveau)
    {
        return `<div class="o_fm_jauge"><div class="o_fm_jaugeRemplie" data-largeur="${Math.min(niveau, 100)}">${niveau}</div></div>`;
    }

    // ========================================
    // REINE
    // ========================================

    /**
    * Pontes en cours, ou invitation à aller sur la page de la reine.
    *
    * @method genererBlocReine
    * @return {String} HTML
    */
    genererBlocReine()
    {
        const pontes = this.synthese.donneesReine;
        if(!pontes || !Object.keys(pontes).length) return this.genererBlocReineVide();
        const lignes = Object.values(pontes).filter((ligne) => ligne.unites && ligne.unites.trim() !== "")
            .map((ligne) => `<tr><td>${Utils.echapper(ligne.unites)}</td><td>${Utils.echapper(ligne.garnison)}</td><td>${Utils.echapper(ligne.temps_restant)}</td></tr>`);
        return `
            <div class="o_fm_reine">
                <div class="o_fm_defilement">
                    <table class="o_fm_table o_fm_pontes">
                        <thead><tr><th>Unité</th><th>Garnison</th><th>Temps restant</th></tr></thead>
                        <tbody>${lignes.join("")}</tbody>
                    </table>
                </div>
            </div>`;
    }
    /**
    * Bloc de la reine quand aucune ponte n'est lue.
    *
    * @method genererBlocReineVide
    * @return {String} HTML
    */
    genererBlocReineVide()
    {
        return `
            <div class="o_fm_reine">
                <a class="o_fm_boutonReine" href="${location.origin}/Reine.php" target="_blank">👑 Aller à la Reine</a>
                <div class="o_fm_avertissement">
                    <small>
                        <strong>⚠️ Aucune donnée :</strong> Aucune ponte en cours détectée.<br/>
                        Rendez-vous sur la page <a href="${location.origin}/Reine.php" target="_blank">Reine</a>
                        pour lancer une ponte, puis revenez sur cette page.
                    </small>
                </div>
            </div>`;
    }
}
/**
* id du conteneur de l'onglet Historique TDC (sans #).
*/
PageFourmiliere.ID_HISTORIQUE = "contenu-historique";
