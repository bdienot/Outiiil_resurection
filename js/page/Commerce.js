/*
 * page/Commerce.js
 * Page commerce.php : convois en cours et commandes de l'utilitaire.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour la page /commerce.php.
*
* @class PageCommerce
* @constructor
*/
class PageCommerce
{
    constructor(boiteComptePlus)
    {
        /**
        * Accés à la boite compte+
        */
        this._boiteComptePlus = boiteComptePlus;
        /**
        * Connexion à l'utilitaire.
        */
        this._utilitaire = window.forumGlobal || new ForumAlliance();
    }
    executer()
    {
        // convois en cours, lus une fois avant toute modification de la page
        this._convois = PageCommerce.lireConvois();
        // ajout d'information
        const capacite = Couts.chargeOuvriere(), ouvrieres = PageCommerce.ouvrieresDisponibles(),
            dispo = ouvrieres ? `<br/>Ouvrières disponibles : <strong>${numeral(ouvrieres.disponibles).format()}</strong> (${numeral(ouvrieres.total).format()} − ${numeral(ouvrieres.terrain).format()} sur le terrain de chasse), soit <strong>${numeral(Math.floor(ouvrieres.disponibles * capacite)).format()}</strong> ressources transportables.` : "";
        $("form table").append(`<tr class='centre'><td colspan=6>Info : Niveau d'étable <strong>${monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS]}</strong>, 1 ouvrière peut transporter : <strong>${numeral(capacite).format("0[.]0")}</strong> ressources.${dispo}</td></tr>`);
        // ajout des boutons pour arrondir les quantités (nourriture ou matériaux), puis mise à jour des ouvrières
        const arrondir = (champ, autre) => {
            const valeur = Utils.arrondiQuantite(Math.floor($("#" + champ).val())), nbOuvrieres = Math.floor((valeur + Math.floor($("#" + autre).val())) / capacite);
            $("#input_" + champ).val(numeral(valeur).format());
            $("#" + champ).val(valeur);
            $("#input_nbOuvriere").val(numeral(nbOuvrieres).format());
            $("#nbOuvriere").val(nbOuvrieres);
            return false;
        };
        $("#bouton_nourriture_max").html(`Nourriture donnée <span id="o_arrondirNou" class="gras small">arrondir...</span>`);
        $("#o_arrondirNou").click(() => arrondir("nbNourriture", "nbMateriaux"));
        $("#bouton_materiaux_max").html(`Matériaux donnés <span id="o_arrondirMat" class="gras small">arrondir...</span>`);
        $("#o_arrondirMat").click(() => arrondir("nbMateriaux", "nbNourriture"));
        // option c+
        if(!Utils.comptePlus) this.plus();
        // tableau des convois en cours (tous comptes)
        try{
            this.tableauConvois();
        }catch(erreur){
            console.warn("Outiiil : tableau des convois indisponible", erreur);
        }
        // Si on dispose d'un utilitaire pour le commerce on affiche les outils
        if(monProfil.parametre["forumCommande"].valeur){
            // recuperation des commandes sur l'utilitaire
            this._utilitaire.consulterSection(monProfil.parametre["forumCommande"].valeur).then((data) => {
                if(this._utilitaire.chargerCommande(data)) this.afficherCommande();
            }, (jqXHR, textStatus, errorThrown) => {
                $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de la récupération des commandes."});
            });
            this.formulaireConvoi();
        }
        return this;
    }
    /**
    * Affiche les retours, et sauvegarde les convois en cours pour la boite compte plus.
    *
    * @private
    * @method plus
    */
    plus()
    {
        // autocomplete sur le champs pseudo
        $("#pseudo_convoi").autocomplete({
            source : (request, response) => {
                // requete pour autocomplete
                Joueur.rechercher(request.term).then((data) => {response(Utils.extraitRecherche(data, true, false));});
            },
            position : {my : "left top-5", at : "left bottom"},
            delay : 0,
            minLength : 3
        });
        // sauvegarde des convois (le retour est affiché dans le tableau des convois)
        const listeConvoi = this._convois.map((c) => ({cible : c.joueur, sens : c.sens, nou : c.nourriture, mat : c.materiaux, exp : c.fin}));
        listeConvoi.sort((a, b) => moment(a.exp).diff(moment(b.exp)));
        // une liste vide (dernier convoi annulé ou rentré) doit aussi être enregistrée
        this._boiteComptePlus.enregistrer("convoi", listeConvoi, "cible");
        return this;
    }
    /**
    * Ouvrières pouvant partir en convoi, d'après le script de la page (max_ouvriere, terrain) :
    * celles qui ne sont pas sur le terrain de chasse.
    *
    * @return {Object|null} {total, terrain, disponibles}
    */
    static ouvrieresDisponibles()
    {
        const html = $("script").toArray().map((s) => s.textContent).find((t) => t.includes("max_ouvriere")) || "",
            lire = (nom) => {
                const m = html.match(new RegExp(`var ${nom}\\s*=\\s*(\\d+)`));
                return m ? parseInt(m[1]) : null;
            },
            total = lire("max_ouvriere") ?? Utils.ouvrieres,
            terrain = lire("terrain") ?? Utils.terrain;
        if(isNaN(total) || isNaN(terrain)) return null;
        return {total, terrain, disponibles : Math.max(0, total - terrain)};
    }
    /**
    * Lignes « Convois en cours » du jeu :
    * « - Vous allez livrer N [img] et M [img] à <a>Pseudo</a> dans 9H 38m 20s » suivi du lien Annuler.
    * Pour un envoi, « dans » est le retour des ouvrières (aller-retour).
    *
    * @return {Array} [{elt, envoi, sens, joueur, nourriture, materiaux, ouvrieres, secondes, fin}]
    */
    static lireConvois()
    {
        const entier = (t) => parseInt(String(t).replace(/\D/g, "")) || 0, capacite = Couts.chargeOuvriere();
        return $("#centre > strong").toArray().filter((elt) => $(elt).find("a").length && /\bdans\b/.test($(elt).text())).map((elt) => {
            const texte = $(elt).text(), [charge, duree] = texte.split(/\bdans\b/),
                nombres = charge.replace(/\s/g, "").match(/\d+/g) || [],
                envoi = /Vous allez livrer/.test(texte),
                nourriture = entier(nombres[0]), materiaux = entier(nombres[1]),
                secondes = Utils.timeToInt(duree.trim());
            return {elt, envoi, sens : texte.includes("livrer"), joueur : $(elt).find("a").first().text().trim(), nourriture, materiaux,
                ouvrieres : envoi ? Math.ceil((nourriture + materiaux) / capacite) : 0, secondes, fin : moment().add(secondes, "s")};
        });
    }
    /**
    * Remplace les lignes « Convois en cours » du jeu par un tableau, avec une copie pour le forum.
    * Le lien Annuler du jeu est déplacé dans le tableau.
    *
    * @private
    * @method tableauConvois
    */
    tableauConvois()
    {
        const convois = [...this._convois].sort((a, b) => a.secondes - b.secondes);
        if(!convois.length) return this;
        const somme = (cle) => convois.reduce((s, c) => s + c[cle], 0);
        let html = `<div id='o_convoisEnCours' class='boite_amelioration simulateur centre'>
            <h2>Convois en cours</h2>
            <table class='o_convoisEnCours o_maxWidth centre' cellspacing='0'>
            <thead><tr><th></th><th>Joueur</th><th>${IMG_POMME}</th><th>${IMG_MAT}</th><th>Ouvrières</th><th>Dans</th><th>Le*</th><th></th></tr></thead><tbody>`;
        convois.forEach((c, i) => {
            html += `<tr${i % 2 ? " class='ligne_paire'" : ""}>
                <td>${c.envoi ? "Envoi à" : "Reçu de"}</td><td><a href='Membre.php?Pseudo=${encodeURIComponent(c.joueur)}'>${Utils.echapper(c.joueur)}</a></td>
                <td class='right'>${numeral(c.nourriture).format()}</td>
                <td class='right'>${numeral(c.materiaux).format()}</td>
                <td class='right'>${c.envoi ? numeral(c.ouvrieres).format() : "-"}</td>
                <td id='o_convoiReste${i}'></td>
                <td>${Utils.roundMinute(c.secondes).format("D MMM [à] HH[h]mm")}</td>
                <td id='o_convoiAnnuler${i}'></td></tr>`;
        });
        html += `<tr class='gras'><td colspan='2'>${convois.length} convoi${convois.length > 1 ? "s" : ""}</td>
            <td class='right'>${numeral(somme("nourriture")).format()}</td>
            <td class='right'>${numeral(somme("materiaux")).format()}</td>
            <td class='right'>${numeral(somme("ouvrieres")).format()}</td><td colspan='3'></td></tr>
            <tr class='reduce'><td colspan='8'><em>* : pour un envoi, retour de vos ouvrières (aller-retour). Les ouvrières sont déduites de la charge, le jeu ne les affiche pas.</em></td></tr>
            </tbody></table>
            <button type='button' id='o_convoisCopier' class='o_marginT15 o_button'>Copier pour le forum</button>
            <button type='button' id='o_convoisToutAnnuler' class='o_marginT15 o_button f_error' style='display:none;'>Tout annuler</button>
        </div>`;
        const titre = $("#centre > h3").filter((i, h) => $(h).text().includes("Convois en cours")).first();
        if(titre.length) titre.after(html);
        else $(convois[0].elt).before(html);
        // lignes natives : le lien Annuler passe dans le tableau, le reste est masqué (la ligne reste en place)
        convois.forEach((c, i) => {
            let n = c.elt.nextSibling;
            while(n && !(n.nodeType == 1 && n.tagName === "BR")){
                const suivant = n.nextSibling;
                if(n.nodeType == 1 && n.tagName === "A" && /annuler=/.test(n.getAttribute("href") || ""))
                    $(n).appendTo(`#o_convoiAnnuler${i}`);
                else if(n.nodeType == 3)
                    n.remove();
                else
                    $(n).hide();
                n = suivant;
            }
            if(n) $(n).hide();
            $(c.elt).hide();
            Utils.compteARebours(c.secondes, "o_convoiReste" + i, {aZero : () => $("#o_convoiReste" + i).text(c.envoi ? "rentré" : "arrivé")});
        });
        this.toutAnnulerConvois();
        copierAuClic("#o_convoisCopier", () => PageCommerce.formatForum(convois), "Les convois ont été copiés dans le presse-papier.");
        return this;
    }
    /**
    * Bouton « Tout annuler » : appelle l'un après l'autre les liens Annuler du jeu, chacun relu dans la réponse
    * précédente (le jeu renouvelle le jeton de ses liens après chaque annulation), puis recharge la page.
    *
    * @private
    */
    toutAnnulerConvois()
    {
        const CLE_ECHEC = "outiiil_convoiAnnulationEchec", liens = () => $("#o_convoisEnCours a[href*='annuler=']").toArray(),
            id = (href) => (String(href).match(/annuler=(\d+)/) || [])[1], echecs = sessionStorage.getItem(CLE_ECHEC);
        if(echecs){
            sessionStorage.removeItem(CLE_ECHEC);
            $.toast({...TOAST_WARNING, text : `${echecs} convoi(s) n'ont pas pu être annulé(s).`});
        }
        if(liens().length < 2) return this;
        $("#o_convoisToutAnnuler").show().click(() => {
            const encore = liens();
            if(!encore.length || !confirm(`Annuler les ${encore.length} convois en cours ?`)) return;
            $("#o_convoisToutAnnuler").prop("disabled", true).text("Annulation…");
            encore.reduce((suite, a) => suite.then((html) => {
                const href = $(a).attr("href"),
                    frais = html ? Utils.parseHtml(html).find(`a[href*='annuler=${id(href)}&']`).attr("href") : null;
                return $.get(frais || href);
            }), Promise.resolve(null)).then((html) => {
                const restants = new Set(Utils.parseHtml(html).find("a[href*='annuler=']").toArray().map((a) => id($(a).attr("href")))),
                    nb = encore.filter((a) => restants.has(id($(a).attr("href")))).length;
                if(nb) sessionStorage.setItem(CLE_ECHEC, nb);
            }, () => sessionStorage.setItem(CLE_ECHEC, "?"))
            // navigation GET et non reload() : la page peut être la réponse du POST d'envoi d'un convoi
            .finally(() => location.replace(location.pathname));
        });
        return this;
    }
    /**
    * Texte à coller sur le forum : un convoi par ligne, au format des lignes du jeu.
    */
    static formatForum(convois)
    {
        return convois.map((c) => {
            const secondes = Math.max(0, c.fin.diff(moment(), "s")),
                charge = `${numeral(c.nourriture).format()} nourritures et ${numeral(c.materiaux).format()} materiaux`,
                duree = [Math.floor(secondes / 3600) ? `${Math.floor(secondes / 3600)}H` : "", `${Math.floor(secondes % 3600 / 60)}m`, `${secondes % 60}s`].filter(Boolean).join(" "),
                fin = `dans ${duree} - Retour le ${Utils.roundMinute(secondes).format("D MMM [à] HH[h]mm")}`;
            return c.envoi ? `Vous allez livrer ${charge} à ${c.joueur} ${fin}` : `Vous allez recevoir ${charge} de ${c.joueur} ${fin}`;
        }).join("\n");
    }
    /**
    * Affiche les commandes en cours issu de l'utilitaire.
    *
    * @private
    * @method afficherCommande
    * @param {Object} liste des lignes de commandes.
    */
    afficherCommande()
    {
        const commandes = this._utilitaire.commande, {ids, pied} = this._totauxCommandes(),
            // convois à afficher : ceux de nos commandes en cours, ou terminées depuis moins d'un jour
            tabCommandePersoEnCours = Object.keys(commandes).filter((id) => commandes[id].demandeur.pseudo == monProfil.pseudo
                && (commandes[id].etat == ETAT_COMMANDE["En cours"] || (commandes[id].etat == ETAT_COMMANDE["Terminée"] && commandes[id].estTermineRecent())));
        $("#centre .Bas").before(`<div id="o_listeCommande" class="simulateur centre o_marginT15"><h2>Commandes</h2><table id='o_tableListeCommande' class="o_maxWidth" cellspacing=0>
            <thead><tr class="ligne_paire"><th>Pseudo</th><th>${IMG_POMME}</th><th>${IMG_MAT}</th><th>Echéance</th><th>Status</th><th>État</th><th>Temps de trajet</th><th>Livrer</th><th>Options</th></tr></thead>`
            + ids.map((id) => commandes[id].toHTML()).join("") + `<tfoot>${pied}</tfoot></table></div><br/>`);
        // event
        for(let id of ids)
            commandes[id].ajouterEvent(this, this._utilitaire);
        $("#o_tableListeCommande").DataTable(Utils.optionsDataTable("Aucune commande trouvée", {
            order : [[5, "desc"]],
            stripeClasses : ["", "ligne_paire"],
            columnDefs : [
                {type : "quantite-grade", targets : [1, 2]},
                {type : "moment-D MMM YYYY", targets : 3},
                {type : "time-unformat", targets : 6},
                {sortable : false, targets : [7, 8]}
            ]
        }));
        $("#o_tableListeCommande_wrapper .dt-buttons").prepend(`<a id="o_ajouterCommande" class="dt-button" href="#"><span>Commander</span></a>`);
        $("#o_ajouterCommande").click((e) => {
            let boiteCommande = new BoiteCommande(new Commande(), this._utilitaire, this);
            boiteCommande.afficher();
        });
        // récuperation des convois sur l'utilitaire
        this.afficherConvoi(tabCommandePersoEnCours);
        return this;
    }
    /**
    * Réaffiche le tableau des commandes après une modification (boîte Commande).
    *
    * @method actualiserCommande
    */
    actualiserCommande()
    {
        const commandes = this._utilitaire.commande, {ids, pied} = this._totauxCommandes();
        $("#o_tableListeCommande").DataTable().clear().rows.add(ids.map((id) => $(commandes[id].toHTML())[0])).draw();
        for(let id of ids)
            commandes[id].ajouterEvent(this, this._utilitaire);
        $("#o_tableListeCommande tfoot").html(pied);
        return this;
    }
    /**
    * Commandes à faire (dans l'ordre de l'utilitaire) et pied du tableau : leur nombre, le total des matériaux
    * et la part en retard.
    *
    * @private
    * @method _totauxCommandes
    * @return {Object} {ids, pied (html de la ligne)}
    */
    _totauxCommandes()
    {
        const ids = [];
        let total = 0, totalRouge = 0;
        for(const id in this._utilitaire.commande){
            const commande = this._utilitaire.commande[id];
            if(!commande.estAFaire()) continue;
            ids.push(id);
            total += parseInt(commande.materiaux);
            if(commande.estHorsTard()) totalRouge += parseInt(commande.materiaux);
        }
        return {ids, pied : `<tr class='gras ${ids.length % 2 ? "ligne_paire" : ""}'><td colspan='9'>${ids.length} commande(s) : ${numeral(total).format("0.00 a")} ~ <span class='red'>${numeral(totalRouge).format("0.00 a")}</span> en retard !</td></tr>`};
    }
    /**
    * Afficher les convois en cours.
    *
    * @private
    * @method afficherConvoi
    */
    afficherConvoi(tabCommande)
    {
        if(!Utils.comptePlus){
            for(let id of tabCommande){
                this._utilitaire.consulterSujet(id).then((data) => {
                    let response = PageForum.texteReponse(data);
                    if(PageForum.accesRefuse(response))
                        $.toast({...TOAST_ERROR, text : "L'identifiant du sujet pour les convois est érroné."});
                    else{
                        let convoi = null, message = "", nombres = new Array();
                        // messages du forum analysés sans charger leurs images ([img] externes)
                        Utils.parseHtml(response).find(".messageForum").each((i, elt) => {
                            message = $(elt).text();
                            if(message.trim()){
                                nombres = message.replace(/ /g, '').split("dans")[0].match(/^\d+|\d+\b|\d+(?=\w)/g);
                                convoi = new Convoi({expediteur : $(elt).prev().find("a").text(), destinataire : monProfil.pseudo, nourriture : nombres[0], materiaux : nombres[1], idCommande : id, dateArrivee : moment(message.split("Retour le ")[1], "D MMM YYYY à HH[h]mm")});
                                // si la commande est toujours en cours et que je suis le destinaitaire et que le convoi est n'est pas encore arrivée
                                if(!convoi.estTermine())
                                    convoi.toHTML($("h3:contains('Convois en cours:')").length ? "h3" : ".simulateur:first", convoi.type);
                            }
                        });
                    }
                }, (jqXHR, textStatus, errorThrown) => {
                     $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de la récupération des convois."});
                });
            }
            // sans Compte+, plus() a déjà été appelée plus haut
            if(Utils.comptePlus) this.plus();
        }
        return this;
    }
    /**
    * Modifie le bouton d'envoie des convois pour prendre ne compte l'utilitaire.
    *
    * @private
    * @method formulaireConvoi
    */
    formulaireConvoi()
    {
        $("input[name='convoi']").before("<input id='o_idCommande' type='hidden' value='-1' name='o_idCommande'/>").after(` <button id='o_resetConvoi'>Effacer</button>`).click((e) => {
            let idCommande = $("#o_idCommande").val();
            if(idCommande != -1){ // convoi pour une commande : enregistré sur l'utilitaire avant l'envoi au jeu
                e.preventDefault();
                this.enregistrerConvoi(idCommande);
                // le clic relancé après l'enregistrement envoie le convoi au jeu
                $("#o_idCommande").val("-1");
            }
        });
        $("#o_resetConvoi").click((e) => {
            e.preventDefault();
            $("#pseudo_convoi, #input_nbNourriture, #input_nbMateriaux, #input_nbOuvriere").val("");
            // -1 : aucune commande liée (une valeur vide bloquait l'envoi suivant)
            $("#o_idCommande").val("-1");
            return false;
        });
        return this;
    }
    /**
    * Enregistre sur l'utilitaire le convoi saisi pour une commande, met la commande à jour (et passe en cours la
    * commande en attente suivante s'il n'y en a plus en cours), puis envoie le convoi au jeu par son bouton.
    * Le convoi est lu dans le formulaire avant toute attente.
    *
    * @method enregistrerConvoi
    * @param {String} idCommande id du sujet de la commande
    */
    async enregistrerConvoi(idCommande)
    {
        const commande = this._utilitaire.commande[idCommande],
            monConvoi = new Convoi({
                expediteur  : monProfil.pseudo,
                destinataire : $("#pseudo_convoi").val(),
                materiaux   : numeral($("#nbMateriaux").val()).value(),
                nourriture  : numeral($("#nbNourriture").val()).value(),
                idCommande  : numeral(idCommande).value(),
                dateArrivee : moment().add(monProfil.getTempsParcours2(commande.demandeur), 's')
            });
        try{
            await this._utilitaire.envoyerMessage(idCommande, monConvoi.toUtilitaire());
        }catch(e){
            $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de l'enregistrement de votre convoi."});
            return this;
        }
        commande.ajouteConvoi(monConvoi);
        try{
            await this._utilitaire.modifierSujet(commande.toUtilitaire(), " ", idCommande);
        }catch(e){
            $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de la mise à jour des commandes."});
            return this;
        }
        const suivante = this.commandeSuivante();
        if(suivante !== null){
            this._utilitaire.commande[suivante].etat = ETAT_COMMANDE["En cours"];
            // mise à jour non attendue avant l'envoi du convoi (comme avant)
            this._utilitaire.modifierSujet(this._utilitaire.commande[suivante].toUtilitaire(), " ", suivante).then(() => {
                $.toast({...TOAST_SUCCESS, text : "Nouvelle commande en cours à jour."});
            }, () => {
                $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de la mise à jour des commandes."});
            });
        }
        // Lancement du convoi dans fourmizzz
        $("input[name='convoi']").trigger("click");
        return this;
    }
    /**
    * Commande à passer en cours : aucune si une commande est déjà en cours, sinon la commande en attente
    * de plus petit id (comparaison numérique des ids).
    *
    * @method commandeSuivante
    * @return {String|null} id de la commande
    */
    commandeSuivante()
    {
        let suivante = null, plusPetit = Infinity;
        for(const id in this._utilitaire.commande){
            const etat = this._utilitaire.commande[id].etat;
            if(etat == ETAT_COMMANDE["En cours"]) return null;
            if(etat == ETAT_COMMANDE["En attente"] && Number(id) < plusPetit){
                plusPetit = Number(id);
                suivante = id;
            }
        }
        return suivante;
    }
}
