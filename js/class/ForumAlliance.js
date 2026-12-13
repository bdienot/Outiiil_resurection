/*
 * class/ForumAlliance.js
 * Client du forum d'alliance (requêtes xajax) : sections, sujets, messages, commandes et membres de l'utilitaire.
 * Extrait de page/Forum.js (Hraesvelg).
 **********************************************************************/

/**
 * Client du forum d'alliance, sans interface : crée, modifie et consulte les sections et sujets,
 * charge les commandes et les membres de l'utilitaire, et synchronise l'historique TDC (SyncHistoriqueForum).
 * Une instance globale (window.forumGlobal) est partagée par les pages.
 *
 * @class ForumAlliance
 * @constructor
 */
class ForumAlliance
{
    constructor()
    {
        /**
         * Commandes de l'utilitaire, par ID de sujet
         * @type {Object}
         * @private
         */
        this._commande = {};

        /**
         * Alliance chargée depuis la section des membres de l'utilitaire
         * @type {Alliance|null}
         * @private
         */
        this._monAlliance = null;

        /**
         * Synchronisation de l'historique TDC avec le forum
         * @type {SyncHistoriqueForum}
         * @private
         */
        this._syncHistorique = new SyncHistoriqueForum(this);
    }

    get commande() { return this._commande; }

    set commande(newCommande) { this._commande = newCommande; }

    get alliance() { return this._monAlliance; }

    set alliance(newAlliance) { this._monAlliance = newAlliance; }

    // ========================================
    // LECTURE DES RÉPONSES XAJAX
    // ========================================

    /**
     * Texte (HTML) d'une commande d'une réponse xajax (par défaut la seconde, cmd:eq(1)).
     * La réponse est du XML (<xjx><cmd ...><![CDATA[...]]></cmd>...) : sa lecture ne charge rien.
     *
     * @static
     * @method texteReponse
     * @param {Document|String} data - Réponse xajax
     * @param {Number} indice - Rang de la commande
     * @return {String} Contenu de la commande, ou "" si absente
     */
    static texteReponse(data, indice = 1)
    {
        let doc = data;
        if (typeof data === "string") {
            doc = new DOMParser().parseFromString(data, "text/xml");
        }
        const cmd = doc && doc.getElementsByTagName ? doc.getElementsByTagName("cmd")[indice] : null;
        return cmd ? cmd.textContent : "";
    }

    /**
     * Contenu HTML d'une réponse xajax, analysé dans un document inerte (aucune image ni script chargé).
     *
     * @static
     * @method contenuReponse
     * @param {Document|String} data - Réponse xajax
     * @param {Number} indice - Rang de la commande
     * @return {jQuery} Document analysé
     */
    static contenuReponse(data, indice = 1)
    {
        return Utils.parseHtml(ForumAlliance.texteReponse(data, indice));
    }

    /**
     * Le jeu répond "Vous n'avez pas accès à ce forum." pour une section absente ou interdite.
     *
     * @static
     * @method accesRefuse
     * @param {String} texte - Texte d'une réponse (texteReponse)
     * @return {Boolean}
     */
    static accesRefuse(texte)
    {
        return texte.includes("Vous n'avez pas accès à ce forum.");
    }

    /**
     * Cherche un sujet par son titre dans une section analysée (contenuReponse).
     *
     * @static
     * @method sujetDansSection
     * @param {jQuery} page - Section analysée
     * @param {String} titre - Titre exact du sujet
     * @return {Object|null} {id} (id null s'il n'est pas lisible), ou null si le sujet n'existe pas
     */
    static sujetDansSection(page, titre)
    {
        let sujet = null;
        page.find("#form_cat tr:gt(0)").each((i, elt) => {
            if ($(elt).find("td:eq(1)").text().trim() === titre) {
                const onclickAttr = $(elt).find("a.topic_forum").attr("onclick");
                const match = onclickAttr ? onclickAttr.match(/\d+/) : null;
                sujet = { id: match ? match[0] : null };
                return false; // Sortir de la boucle
            }
        });
        return sujet;
    }

    // ========================================
    // REQUÊTES XAJAX
    // ========================================

    /**
     * Envoie une requête xajax au forum de l'alliance.
     *
     * @private
     * @method _xajax
     * @param {String} action - Fonction xajax du jeu
     * @param {String} [args] - Argument xajaxargs[] (omis s'il est absent)
     * @return {Promise} Requête AJAX
     */
    _xajax(action, args)
    {
        const data = { "xajax": action };
        if (args !== undefined) {
            data["xajaxargs[]"] = args;
        }
        data["xajaxr"] = moment().valueOf();
        return $.ajax({
            type: "post",
            url: `${location.origin}/alliance.php?forum_menu`,
            data: data
        });
    }

    /**
     * Crée une nouvelle section dans le forum
     *
     * @method creerSection
     * @param {String} nomSection - Nom de la section à créer
     * @return {Promise} Requête AJAX
     */
    creerSection(nomSection)
    {
        return this._xajax("ajoutCategorie", `<xjxquery><q>nom=${nomSection}</q></xjxquery>`);
    }

    /**
     * Cherche une section dans le forum par son nom (insensible à la casse)
     *
     * @method chercherSection
     * @param {String} nomSection - Nom de la section à chercher
     * @return {Promise<String>} ID de la section, ou "0" si elle n'est pas trouvée
     */
    async chercherSection(nomSection)
    {
        let data = null;
        try {
            data = await this._xajax("callGetForum");
        } catch (error) {
            console.warn("Erreur lors de la requête pour chercher la section:", error);
            return "0";
        }
        try {
            return ForumAlliance._idSectionDansListe(data, nomSection);
        } catch (error) {
            console.warn("Erreur lors de l'analyse de la réponse du forum:", error);
            return "0";
        }
    }

    /**
     * Lit l'ID d'une section dans la liste des sections (réponse de callGetForum sans argument).
     *
     * @private
     * @static
     * @method _idSectionDansListe
     * @param {Document|String} data - Réponse xajax
     * @param {String} nomSection - Nom de la section (insensible à la casse)
     * @return {String} ID de la section, ou "0"
     */
    static _idSectionDansListe(data, nomSection)
    {
        const $response = $(typeof data === "string" ? new DOMParser().parseFromString(data, "text/xml") : data);
        // contenu de la commande qui remplit #alliance
        const cmdAlliance = $response.find('cmd[n="as"][t="alliance"]');
        if (cmdAlliance.length === 0) {
            return "0";
        }
        const contenu = cmdAlliance.attr("p") === "innerHTML" ? cmdAlliance.text() : cmdAlliance.html();
        // sections : <span class="forumXXXX">nom</span> (document inerte : aucune image ni script chargé)
        let idSection = "0";
        Utils.parseHtml(contenu).find('span[class^="forum"]').each((index, element) => {
            const $section = $(element);
            if ($section.text().trim().toLowerCase() === nomSection.toLowerCase()) {
                const matchId = $section.attr("class").match(/forum(\d+)/);
                if (matchId) {
                    idSection = matchId[1];
                    return false;
                }
            }
        });
        return idSection;
    }

    /**
     * Modifie une section existante
     *
     * @method modifierSection
     * @param {String} nomSection - Nouveau nom de la section
     * @param {String} id - ID de la section à modifier
     * @param {String} categorie - Type de catégorie
     * @return {Promise} Requête AJAX
     */
    modifierSection(nomSection, id, categorie)
    {
        return this._xajax("renommerCategorie", `<xjxquery><q>nom=${nomSection}&type=${categorie}&ID_cat=${id}&del=Supprimer</q></xjxquery>`);
    }

    /**
     * Consulte une section du forum
     *
     * @method consulterSection
     * @param {String} id - ID de la section à consulter
     * @return {Promise} Requête AJAX
     */
    consulterSection(id)
    {
        return this._xajax("callGetForum", id);
    }

    /**
     * Crée un nouveau sujet dans une section
     *
     * @method creerSujet
     * @param {String} nomSujet - Nom du sujet
     * @param {String} contenu - Contenu du sujet
     * @param {String} id - ID de la section
     * @param {String} type - Type de sujet (défaut: "normal")
     * @return {Promise} Requête AJAX
     */
    creerSujet(nomSujet, contenu, id, type = "normal")
    {
        return this._xajax("envoiNouveauSujet", `<xjxquery><q>cat=${id}&sujet=${nomSujet}&message=${encodeURIComponent(contenu)}&type=${type}&modifiable=envoyer&send=Envoyer&question=&reponse[]=&reponse[]=&reponse[]=</q></xjxquery>`);
    }

    /**
     * Modifie un sujet existant
     *
     * @method modifierSujet
     * @param {String} nomSujet - Nouveau nom du sujet
     * @param {String} contenu - Nouveau contenu
     * @param {String} id - ID du sujet à modifier
     * @return {Promise} Requête AJAX
     */
    modifierSujet(nomSujet, contenu, id)
    {
        return this._xajax("envoiEditTopic", `<xjxquery><q>IDTopic=${id}&sujet=${nomSujet}&message=${encodeURIComponent(contenu)}&modifiable=envoyer&send=Envoyer</q></xjxquery>`);
    }

    /**
     * Consulte un sujet du forum
     *
     * @method consulterSujet
     * @param {String} id - ID du sujet à consulter
     * @return {Promise} Requête AJAX
     */
    consulterSujet(id)
    {
        return this._xajax("callGetTopic", id);
    }

    /**
     * Envoie un message dans un sujet
     *
     * @method envoyerMessage
     * @param {String} id - ID du sujet
     * @param {String} message - Contenu du message
     * @return {Promise} Requête AJAX
     */
    envoyerMessage(id, message)
    {
        return this._xajax("envoiNouveauMessage", `<xjxquery><q>topic=${id}&message=${message}&send=Envoyer</q></xjxquery>`);
    }

    // ========================================
    // DONNÉES DE L'UTILITAIRE
    // ========================================

    /**
     * Charge les commandes depuis la section Outiiil_Commande
     *
     * @method chargerCommande
     * @param {Document|String} data - Réponse xajax de la section
     * @return {Boolean} True si le chargement a réussi
     */
    chargerCommande(data)
    {
        const response = ForumAlliance.texteReponse(data);
        if (ForumAlliance.accesRefuse(response)) {
            $.toast({
                ...TOAST_ERROR,
                text: "L'identifiant du sujet pour les commandes est erroné."
            });
            return false;
        }
        Utils.parseHtml(response).find("#form_cat tr:gt(0)").each((i, elt) => {
            const titreSujet = $(elt).find("td:eq(1)").text().trim();
            // Les lignes des commandes ont 3 td et du contenu
            if (titreSujet) {
                const id = $(elt).find("a.topic_forum").attr("onclick").match(/\d+/)[0];
                this._commande[id] = new Commande().parseUtilitaire(
                    id,
                    $(elt).next().find("a").text(),
                    titreSujet.split("] ")[0].split("[")[1],
                    titreSujet.split("] ")[1].split(" / "),
                    $(elt).find("td:last :not(a)").contents().filter(function() {
                        return (this.nodeType === 3);
                    }).text()
                );
            }
        });
        return true;
    }

    /**
     * Charge les joueurs depuis la section Outiiil_Membre
     *
     * @method chargerJoueur
     * @param {Document|String} data - Réponse xajax de la section
     * @return {Boolean} True si le chargement a réussi
     */
    chargerJoueur(data)
    {
        const response = ForumAlliance.texteReponse(data);
        if (ForumAlliance.accesRefuse(response)) {
            $.toast({
                ...TOAST_ERROR,
                text: "L'identifiant du sujet pour les membres est erroné."
            });
            return false;
        }
        const joueurs = {};
        Utils.parseHtml(response).find("#form_cat tr:gt(0)").each((i, elt) => {
            const titreSujet = $(elt).find("td:eq(1)").text().trim();
            const id = $(elt).find("input[name='topic[]']").val();
            // titre : pseudo / id / x / y [/ rang / ordre du rang]
            if (titreSujet) {
                const infos = titreSujet.split(" / ");
                joueurs[infos[0]] = {
                    id: infos[1],
                    pseudo: infos[0],
                    x: infos[2],
                    y: infos[3],
                    sujetForum: id
                };
                if (infos.length > 4) {
                    joueurs[infos[0]].rang = infos[4];
                    joueurs[infos[0]].ordreRang = infos[5];
                }
            }
        });
        this._monAlliance = new Alliance({
            tag: Utils.alliance,
            joueurs: joueurs
        });
        return true;
    }

    // ========================================
    // HISTORIQUE TDC (voir SyncHistoriqueForum)
    // ========================================

    /**
     * Lit le sujet d'historique TDC du joueur.
     *
     * @method lireSujetHistoriqueTDC
     * @return {Promise<String>} Texte (HTML) du sujet, ou "" s'il n'existe pas
     */
    lireSujetHistoriqueTDC()
    {
        return this._syncHistorique.lireSujet();
    }

    /**
     * Crée ou met à jour le sujet d'historique TDC du joueur.
     *
     * @method gererSujetHistoriqueTDC
     * @param {Object} donneesHistorique - Données d'historique à sauvegarder
     * @return {Promise} Promise résolue quand le sujet est géré
     */
    gererSujetHistoriqueTDC(donneesHistorique)
    {
        return this._syncHistorique.ecrireSujet(donneesHistorique);
    }
}
