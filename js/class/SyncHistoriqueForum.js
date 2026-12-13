/*
 * class/SyncHistoriqueForum.js
 * Synchronisation de l'historique TDC avec le sujet du joueur dans la section cachée Outiiil_HistoTDC du forum d'alliance.
 * Extrait de page/Forum.js (Hraesvelg).
 **********************************************************************/

/**
 * Lecture et écriture du sujet d'historique TDC du joueur (titre : son pseudo, contenu : JSON).
 * Utilise les requêtes d'un ForumAlliance ; appelée par ForumAlliance.lireSujetHistoriqueTDC / gererSujetHistoriqueTDC.
 *
 * @class SyncHistoriqueForum
 * @constructor
 * @param {ForumAlliance} forum - Client du forum
 */
class SyncHistoriqueForum
{
    /**
     * Sujet lu par lireSujet, réutilisé par l'écriture qui suit (évite de reconsulter la section) :
     * {idSection, pseudo, idSujet, date}. Partagé entre les instances.
     * @type {Object|null}
     */
    static _sujetHistoTDC = null;

    /** Nom de la section cachée du forum */
    static NOM_SECTION = "Outiiil_HistoTDC";

    /** Durée de validité du sujet mémorisé (ms) */
    static DUREE_MEMO = 10 * 60 * 1000;

    /** Délai avant de retenter une création de section ratée (ms) */
    static DELAI_ECHEC = 24 * 3600 * 1000;

    constructor(forum)
    {
        /**
         * Client du forum
         * @type {ForumAlliance}
         * @private
         */
        this._forum = forum;

        /**
         * Une écriture est en cours (les appels simultanés sont ignorés)
         * @type {Boolean}
         * @private
         */
        this._synchronisationEnCours = false;
    }

    /**
     * ID de la section Outiiil_HistoTDC enregistré dans les paramètres, ou null.
     *
     * @private
     * @method _idSectionStocke
     * @return {String|null}
     */
    _idSectionStocke()
    {
        return monProfil.parametre["forumHistoTDC"] && monProfil.parametre["forumHistoTDC"].valeur ?
            monProfil.parametre["forumHistoTDC"].valeur : null;
    }

    /**
     * Enregistre l'ID de la section dans les paramètres
     *
     * @private
     * @method _enregistrerIdSection
     * @param {String} idSection - ID de la section à enregistrer
     */
    _enregistrerIdSection(idSection)
    {
        if (!monProfil.parametre["forumHistoTDC"]) {
            monProfil.parametre["forumHistoTDC"] = new Parametre("forumHistoTDC", "ID Section Historique TDC", "input", idSection);
        } else {
            monProfil.parametre["forumHistoTDC"].valeur = idSection;
        }
        monProfil.parametre["forumHistoTDC"].sauvegarde();
    }

    /**
     * Recherche la section par son nom et enregistre son ID si elle existe.
     *
     * @private
     * @method _rechercherSection
     * @return {Promise<String>} ID de la section, ou "0"
     */
    async _rechercherSection()
    {
        const id = await this._forum.chercherSection(SyncHistoriqueForum.NOM_SECTION);
        if (id !== "0") {
            this._enregistrerIdSection(id);
        }
        return id;
    }

    /**
     * Recherche une section existante ou en crée une nouvelle (cachée)
     *
     * @private
     * @method _rechercherOuCreerSection
     * @return {Promise<String>} ID de la section, ou "0" si impossible
     */
    async _rechercherOuCreerSection()
    {
        let idSection = "0";
        try {
            idSection = await this._rechercherSection();
        } catch (erreur) {
            return "0";
        }
        if (idSection !== "0") {
            return idSection;
        }
        // une création déjà ratée récemment (pas d'alliance, pas de droits...) n'est pas retentée avant 24h
        const echec = parseInt(localStorage.getItem(STOCKAGE.HISTO_TDC_ECHEC)) || 0;
        if (Date.now() - echec < SyncHistoriqueForum.DELAI_ECHEC) {
            return "0";
        }
        return this._creerSection();
    }

    /**
     * Crée la section, enregistre son ID puis la cache (on ne peut pas créer directement une section cachée).
     *
     * @private
     * @method _creerSection
     * @return {Promise<String>} ID de la section, ou "0" si la création a échoué
     */
    async _creerSection()
    {
        const nom = SyncHistoriqueForum.NOM_SECTION;
        let data = null;
        try {
            data = await this._forum.creerSection(nom);
        } catch (error) {
            console.warn("Erreur lors de la création automatique de la section Outiiil_HistoTDC:", error);
            localStorage.setItem(STOCKAGE.HISTO_TDC_ECHEC, Date.now());
            return "0";
        }
        let idSection = null;
        try {
            const id = ForumAlliance.contenuReponse(data).find(`input[value='${nom}']`).parent().attr("id");
            idSection = id && id.match(/\d+/) ? id.match(/\d+/)[0] : null;
        } catch (erreur) {
            idSection = null;
        }
        if (!idSection) {
            console.warn("Outiiil : impossible de créer la section Outiiil_HistoTDC (droits insuffisants ou pas d'alliance ?)");
            localStorage.setItem(STOCKAGE.HISTO_TDC_ECHEC, Date.now());
            return "0";
        }
        this._enregistrerIdSection(idSection);
        try {
            await this._forum.modifierSection(nom, idSection, "cache");
        } catch (error) {
            console.warn("Erreur lors du masquage de la section Outiiil_HistoTDC:", error);
        }
        return idSection;
    }

    /**
     * Consulte la section Outiiil_HistoTDC. Si l'ID enregistré n'est plus valable (accès refusé),
     * la section est recherchée par son nom (et créée si "creer").
     *
     * @method consulterSection
     * @param {Boolean} creer - Créer la section si elle n'existe pas
     * @return {Promise<Object|null>} {idSection, page} ou null si la section est inaccessible
     */
    async consulterSection(creer = false)
    {
        const rechercher = () => creer ? this._rechercherOuCreerSection() : this._rechercherSection();
        let idSection = this._idSectionStocke();
        const depuisStock = !!idSection;
        if (!idSection) {
            idSection = await rechercher();
        }
        if (idSection === "0") {
            return null;
        }
        let texte = ForumAlliance.texteReponse(await this._forum.consulterSection(idSection));
        if (ForumAlliance.accesRefuse(texte) && depuisStock) {
            // L'ID stocké n'est plus valide : chercher une section existante ou en créer une nouvelle
            const nouvelId = await rechercher();
            if (nouvelId === "0" || nouvelId === idSection) {
                return null;
            }
            idSection = nouvelId;
            texte = ForumAlliance.texteReponse(await this._forum.consulterSection(idSection));
        }
        if (ForumAlliance.accesRefuse(texte)) {
            return null;
        }
        return { idSection: idSection, page: Utils.parseHtml(texte) };
    }

    /**
     * Lit le sujet d'historique TDC du joueur (section consultée une seule fois).
     * L'ID du sujet est mémorisé pour l'écriture qui suit (ecrireSujet).
     *
     * @method lireSujet
     * @return {Promise<String>} Texte (HTML) du sujet, ou "" s'il n'existe pas
     */
    async lireSujet()
    {
        const pseudoJoueur = monProfil.pseudo;
        const section = pseudoJoueur ? await this.consulterSection() : null;
        if (!section) {
            return "";
        }
        const sujet = ForumAlliance.sujetDansSection(section.page, pseudoJoueur);
        if (!sujet || !sujet.id) {
            return "";
        }
        SyncHistoriqueForum._sujetHistoTDC = { idSection: section.idSection, pseudo: pseudoJoueur, idSujet: sujet.id, date: Date.now() };
        return ForumAlliance.texteReponse(await this._forum.consulterSujet(sujet.id));
    }

    /**
     * Sujet mémorisé par lireSujet s'il correspond à la section et au joueur et qu'il est récent.
     *
     * @private
     * @method _sujetMemorise
     * @param {String} idSection - ID de la section
     * @param {String} pseudo - Pseudo du joueur
     * @return {String|null} ID du sujet
     */
    _sujetMemorise(idSection, pseudo)
    {
        const memo = SyncHistoriqueForum._sujetHistoTDC;
        if (memo && memo.idSection === idSection && memo.pseudo === pseudo && Date.now() - memo.date < SyncHistoriqueForum.DUREE_MEMO) {
            return memo.idSujet;
        }
        return null;
    }

    /**
     * Crée ou met à jour le sujet d'historique TDC du joueur.
     * Aucune requête si le contenu n'a pas changé depuis la dernière synchronisation (empreinte).
     *
     * @method ecrireSujet
     * @param {Object} donneesHistorique - Données d'historique à sauvegarder
     * @return {Promise} Promise résolue quand le sujet est géré
     */
    async ecrireSujet(donneesHistorique)
    {
        // données vides ou écriture déjà en cours : rien à faire
        if (!donneesHistorique || Object.keys(donneesHistorique).length === 0 || this._synchronisationEnCours) {
            return;
        }
        const pseudoJoueur = monProfil.pseudo;
        if (!pseudoJoueur) {
            console.warn("Pseudo du joueur non disponible pour la synchronisation");
            return;
        }
        this._synchronisationEnCours = true;
        try {
            await this._ecrire(pseudoJoueur, JSON.stringify(donneesHistorique));
        } catch (error) {
            console.warn("Erreur lors de la consultation de la section historique TDC:", error);
        } finally {
            this._synchronisationEnCours = false;
        }
    }

    /**
     * Écrit le contenu dans le sujet du joueur (créé s'il n'existe pas), puis enregistre l'empreinte.
     *
     * @private
     * @method _ecrire
     * @param {String} pseudoJoueur - Pseudo du joueur (titre du sujet)
     * @param {String} contenu - JSON de l'historique
     */
    async _ecrire(pseudoJoueur, contenu)
    {
        const empreinteDe = (id) => id + ":" + contenu.length + ":" + Utils.empreinte(contenu);
        const dejaEcrit = (id) => localStorage.getItem(STOCKAGE.HISTO_TDC_EMPREINTE) === empreinteDe(id);
        // rien à écrire si le contenu n'a pas changé depuis la dernière synchronisation (testé avant toute requête)
        let idSection = this._idSectionStocke();
        if (!idSection) {
            idSection = await this._rechercherOuCreerSection();
            if (idSection === "0") {
                console.warn("Impossible de créer ou accéder à la section Outiiil_HistoTDC");
                return;
            }
        }
        if (dejaEcrit(idSection)) {
            return;
        }
        // ID du sujet lu juste avant (lireSujet) : inutile de reconsulter la section
        let idSujet = this._sujetMemorise(idSection, pseudoJoueur);
        let sujetExiste = false;
        if (!idSujet) {
            const section = await this.consulterSection(true);
            if (!section) {
                console.warn("Impossible de créer ou accéder à la section Outiiil_HistoTDC");
                return;
            }
            idSection = section.idSection;
            if (dejaEcrit(idSection)) {
                return;
            }
            const sujet = ForumAlliance.sujetDansSection(section.page, pseudoJoueur);
            if (sujet && !sujet.id) {
                console.warn("Impossible de trouver l'ID du sujet d'historique TDC pour", pseudoJoueur);
            }
            idSujet = sujet ? sujet.id : null;
            sujetExiste = !!sujet;
        }
        if (idSujet) {
            try {
                await this._forum.modifierSujet(pseudoJoueur, contenu, idSujet);
            } catch (error) {
                console.warn("Erreur lors de la mise à jour du sujet d'historique TDC:", error);
            }
        } else if (!sujetExiste) {
            try {
                await this._forum.creerSujet(pseudoJoueur, contenu, idSection);
            } catch (error) {
                console.warn("Erreur lors de la création du sujet d'historique TDC:", error);
                return;
            }
        }
        // sujet présent mais illisible (sujetExiste sans idSujet) : rien envoyé, empreinte enregistrée comme avant
        localStorage.setItem(STOCKAGE.HISTO_TDC_EMPREINTE, empreinteDe(idSection));
    }
}
