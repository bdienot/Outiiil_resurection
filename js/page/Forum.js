/*
 * page/Forum.js
 * Page alliance.php?forum_menu : sections de l'utilitaire, options du chef (sections SDC et guerre, état des commandes).
 * Hraesvelg ; client du forum déplacé dans class/ForumAlliance.js.
 **********************************************************************/

/**
 * Enrichissement de la page du forum d'alliance. Les requêtes au forum viennent de ForumAlliance :
 * new PageForum() et PageForum.texteReponse(...) restent utilisables partout.
 *
 * @class PageForum
 * @extends ForumAlliance
 * @constructor
 */
class PageForum extends ForumAlliance
{
    /**
     * Sections de l'utilitaire dont l'ID est enregistré dans un paramètre : {paramètre : nom de section}
     * @type {Object}
     */
    static SECTIONS_UTILITAIRE = {
        forumCommande: "Outiiil_Commande",
        forumMembre: "Outiiil_Membre",
        forumHistoTDC: "Outiiil_HistoTDC"
    };

    // ========================================
    // INITIALISATION ET OBSERVATION
    // ========================================

    /**
     * Initialise l'observateur du forum et lance le traitement
     *
     * @method executer
     * @return {PageForum} Instance de la classe pour le chaînage
     */
    executer()
    {
        // Si le forum est déjà chargé, lance le traitement
        if ($("#cat_forum").length) {
            this.traitementSection("#alliance");
        }
        // un seul traitement par élément pour un lot de mutations rapprochées
        const aTraiter = new Set();
        let minuteur = null;
        const observer = new MutationObserver((mutationsList) => {
            mutationsList.forEach((mutation) => aTraiter.add(mutation.target));
            clearTimeout(minuteur);
            minuteur = setTimeout(() => {
                const elements = [...aTraiter];
                aTraiter.clear();
                elements.forEach((element) => this.traitementSection(element));
            }, 50);
        });
        observer.observe($("#alliance")[0], { childList: true });
        return this;
    }

    /**
     * Traite les sections du forum et ajoute les fonctionnalités Outiiil
     *
     * @method traitementSection
     * @param {jQuery|String} element - Élément à traiter
     * @return {PageForum} Instance de la classe pour le chaînage
     */
    traitementSection(element)
    {
        // Ajouter les options pour Outiiil
        if ($(element).find("div.simulateur").length) {
            this.optionAdmin();
        }
        // Enregistrer les IDs des sections de l'utilitaire
        for (const [parametre, nomSection] of Object.entries(PageForum.SECTIONS_UTILITAIRE)) {
            const $section = $(element).find(`span[class^='forum']:contains('${nomSection}')`);
            if (!monProfil.parametre[parametre].valeur && $section.length) {
                monProfil.parametre[parametre].valeur = $section.attr("class").match(/\d+/)[0];
                monProfil.parametre[parametre].sauvegarde();
            }
        }
        // Selon la section ACTIVE, ajouter les outils nécessaires
        const sectionActive = $(element).find("span[class^='forum'][class$='ligne_paire']").html();
        // sur la liste des sujets de la section commande (pas dans un sujet), une seule fois
        if (sectionActive === "Outiiil_Commande" && $("#form_cat").length && !$("#o_afficherEtat").length) {
            this.optionAdminCommande();
        }
        return this;
    }

    // ========================================
    // INTERFACE UTILISATEUR
    // ========================================

    /**
     * Ajoute les options d'administration du forum
     *
     * @method optionAdmin
     * @return {PageForum} Instance de la classe pour le chaînage
     */
    optionAdmin()
    {
        // Il faut être chef pour préparer le forum
        if ($("img[src='images/icone/outil.gif']").length && !$("#o_afficheMenuUtilitaire").length) {
            $("#cat_forum").prepend(`
                <span id="o_afficheMenuUtilitaire" class="o_forumOption categorie_forum">
                    <img src="${IMG_OUTIIIL}" alt="outiiil"/>
                </span>
                <span id="o_menuUtilitaire" class="ligne_paire o_prepareUtilitaire">
                    <a href="#" id="o_creerUtilitaire">» Préparer le forum pour un SDC</a><br/>
                    <a href="#" id="o_preparerGuerre">» Préparer une section pour une guerre</a>
                </span>
            `);
            $("#o_afficheMenuUtilitaire").click((e) => {
                $("#o_menuUtilitaire").toggle();
                return false;
            });
            // Ajout de l'input pour la sélection du tag alliance
            $("#alliance .simulateur").append(`
                <div id="o_formGuerre" style="display:none;">
                    <input id="o_tagGuerre" type="text"/>
                    <button id="o_creerSectionGuerre">Créer section</button>
                </div>
            `);
            // Création de l'utilitaire
            $("#o_creerUtilitaire").click((e) => {
                this._creerSectionsUtilitaire();
                return false;
            });
            // Préparation d'une guerre
            $("#o_preparerGuerre").click((e) => {
                $("#o_formGuerre").toggle();
            });
            this._configurerAutocompleteGuerre();
            $("#o_creerSectionGuerre").click((e) => {
                this._creerSectionGuerre($("#o_tagGuerre").val());
            });
        }
        return this;
    }

    /**
     * Ajoute les options d'administration des commandes
     *
     * @method optionAdminCommande
     * @return {PageForum} Instance de la classe pour le chaînage
     */
    optionAdminCommande()
    {
        if ($("img[src='images/icone/outil.gif']").length) {
            let options = "";
            for (let etat in ETAT_COMMANDE) {
                options += `<option value="${ETAT_COMMANDE[etat]}">${etat}</option>`;
            }
            $("#form_cat td:last")
                .prepend(`<img class="cursor" id="o_afficherEtat" src="${IMG_CHANGE}" height="16" alt="changer" title="Changer l'état des commandes sélectionnées"/>`)
                .append(`<select id="o_selectEtatCommande" style="display:none;">${options}</select> <button id="o_changerEtat" style="display:none;">Modifier l'état</button>`);
            $("#o_afficherEtat").click((e) => {
                $("#o_changerEtat, #o_selectEtatCommande").toggle();
            });
            $("#o_changerEtat").click((e) => {
                this._modifierEtatCommandes();
                return false;
            });
        }
        return this;
    }

    // ========================================
    // MÉTHODES PRIVÉES
    // ========================================

    /**
     * Crée les sections de l'utilitaire (Commande puis Membre)
     *
     * @private
     * @method _creerSectionsUtilitaire
     */
    async _creerSectionsUtilitaire()
    {
        await this._creerSectionCachee("Outiiil_Commande", "commande");
        await this._creerSectionCachee("Outiiil_Membre", "membre");
    }

    /**
     * Crée une section puis la cache (on ne peut pas créer directement une section cachée).
     *
     * @private
     * @method _creerSectionCachee
     * @param {String} nom - Nom de la section
     * @param {String} libelle - Libellé dans les messages ("commande", "membre")
     */
    async _creerSectionCachee(nom, libelle)
    {
        if ($(`#cat_forum span:contains(${nom})`).length) {
            $.toast({
                ...TOAST_WARNING,
                text: `Section ${libelle} est déjà créée !`
            });
            return;
        }
        let data = null;
        try {
            data = await this.creerSection(nom);
        } catch (erreur) {
            $.toast({
                ...TOAST_ERROR,
                text: `Une erreur réseau a été rencontrée lors de la création de la section ${libelle}.`
            });
            return;
        }
        let idCat = null;
        try {
            idCat = PageForum.contenuReponse(data).find(`input[value='${nom}']`).parent().attr("id").match(/\d+/)[0];
        } catch (erreur) {
            console.warn(`Outiiil : ID de la section ${nom} illisible après sa création`, erreur);
            return;
        }
        try {
            await this.modifierSection(nom, idCat, "cache");
        } catch (erreur) {
            $.toast({
                ...TOAST_ERROR,
                text: `Une erreur réseau a été rencontrée lors de la protection de la section ${libelle}.`
            });
            return;
        }
        $.toast({
            ...TOAST_SUCCESS,
            text: `La section ${libelle} a été correctement créée.`
        });
    }

    /**
     * Configure l'autocomplétion pour la sélection d'alliance en guerre
     *
     * @private
     * @method _configurerAutocompleteGuerre
     */
    _configurerAutocompleteGuerre()
    {
        $("#o_tagGuerre").autocomplete({
            source: (request, response) => {
                Alliance.rechercher(request.term).then((data) => {
                    response(Utils.extraitRecherche(data, false, true));
                });
            },
            position: { my: "left top-6", at: "left bottom" },
            delay: 0,
            minLength: 1,
            select: (e, ui) => {
                $("#o_tagGuerre").val(ui.item.tag);
                return false;
            }
        }).data("ui-autocomplete")._renderItem = (ul, item) => {
            return $("<li>").append(`<a>${item.value_avec_html}</a>`).appendTo(ul);
        };
    }

    /**
     * Crée la section "Guerre TAG" et un sujet par membre de l'alliance ennemie (un par un, arrêt à la première erreur),
     * puis recharge la page.
     *
     * @private
     * @method _creerSectionGuerre
     * @param {String} tag - Tag de l'alliance ennemie
     */
    async _creerSectionGuerre(tag)
    {
        const alliance = new Alliance({ tag: tag });
        const titreSection = "Guerre " + alliance.tag;
        if ($("#cat_forum span[class^='forum']").text().toUpperCase().includes(titreSection.toUpperCase())) {
            $.toast({
                ...TOAST_WARNING,
                text: `La section "Guerre ${alliance.tag}" existe déjà !`
            });
            return;
        }
        let data = null;
        try {
            data = await this.creerSection(titreSection);
        } catch (erreur) {
            $.toast({
                ...TOAST_ERROR,
                text: "Une erreur réseau a été rencontrée lors de la création de la section guerre."
            });
            return;
        }
        // section créée : on récupère son ID pour y ajouter les sujets des joueurs
        const idCat = PageForum.contenuReponse(data).find(`input[value='${titreSection}']`).parent().attr("id").match(/\d+/)[0];
        let membres = null;
        try {
            membres = await alliance.getMembres();
        } catch (erreur) {
            $.toast({
                ...TOAST_ERROR,
                text: "Une erreur réseau a été rencontrée lors de la récupération des membres de l'alliance."
            });
            return;
        }
        try {
            for (const membre of membres) {
                await this.creerSujet(membre.pseudo, `[player]${membre.pseudo}[/player]`, idCat);
            }
        } catch (erreur) {
            $.toast({
                ...TOAST_ERROR,
                text: "Une erreur réseau a été rencontrée lors de la création des sujets de la section guerre."
            });
            return;
        }
        location.reload();
    }

    /**
     * Modifie l'état des commandes sélectionnées (envois un par un, arrêt à la première erreur)
     *
     * @private
     * @method _modifierEtatCommandes
     */
    async _modifierEtatCommandes()
    {
        const modifications = [];
        $("#form_cat tr:gt(0)").each((i, elt) => {
            // Si la commande est sélectionnée
            if ($(elt).find("input[name='topic[]']:checked").length) {
                const titreSujet = $(elt).find("td:eq(1)").text().trim();
                const id = $(elt).find("input[name='topic[]']").val();
                if (titreSujet) {
                    const commande = new Commande();
                    commande.parseUtilitaire(
                        id,
                        $(elt).next().find("a").text(),
                        titreSujet.split("] ")[0].split("[")[1],
                        titreSujet.split("] ")[1].split(" / ")
                    );
                    commande.etat = $("#o_selectEtatCommande").val();
                    modifications.push({ titre: commande.toUtilitaire(), id: id });
                }
            }
        });
        try {
            for (const modification of modifications) {
                await this.modifierSujet(modification.titre, " ", modification.id);
            }
        } catch (erreur) {
            $.toast({
                ...TOAST_ERROR,
                text: "Une erreur réseau a été rencontrée lors de la mise à jour des commandes."
            });
            return;
        }
        $.toast({
            ...TOAST_SUCCESS,
            text: modifications.length > 1 ?
                "Commandes mises à jour avec succès." :
                "Commande mise à jour avec succès."
        });
        location.reload();
    }
}
