/*
 * page/Alliance.js
 * Page alliance.php?Membres : tableau des membres enrichi et options du chef.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour la page /alliance.php.
*
* @class PageAlliance
* @constructor
*/
class PageAlliance
{
    constructor()
    {
        /**
        * Creation du modele Alliance
        */
        this._alliance = new Alliance({tag : Utils.alliance});
        /**
        * Connexion à l'utilitaire.
        */
        this._utilitaire = window.forumGlobal || new ForumAlliance();
    }
    executer()
    {
        // si les membres sont deja chargé on peux executé la fonction sinon on observe
        if($("#tabMembresAlliance").length)
            this.traitementMembre();
        else{
            // Ajout des infos sur le tableau des membres
            let observer = new MutationObserver((mutationsList) => {
                this.traitementMembre();
                observer.disconnect();
            });
            observer.observe($("#alliance")[0], {childList : true});
        }
        return this;
    }
    /**
    * Affiche les modifications du tableau des membres.
    *
    * @private
    * @method traitementMembre
    */
    traitementMembre()
    {
        $("#tabMembresAlliance td:eq(5)").css("white-space", "nowrap");
        $(".simulateur table[class='ligne_paire'] tr:eq(0) td:eq(1)").append(` (${$("img[alt='Actif']").length})`);
        $(".simulateur table[class='ligne_paire'] tr:eq(0) td:eq(3)").append(` (${$("img[alt='Vacances']").length})`);
        $(".simulateur table[class='ligne_paire'] tr:eq(1) td:eq(1)").append(` (${$("img[alt='Inactif depuis 3 jours']").length})`);
        $(".simulateur table[class='ligne_paire'] tr:eq(1) td:eq(3)").append(` (${$("img[alt='Bannie']").length})`);
        $(".simulateur table[class='ligne_paire'] tr:eq(2) td:eq(1)").append(` (${$("img[alt='Inactif depuis 10 jours']").length})`);
        $(".simulateur table[class='ligne_paire'] tr:eq(2) td:eq(3)").append(` (${$("img[alt='Colonisé']").length})`);
        // ajout des totaux de l'alliance
        this._alliance.lireTableauMembres(3);

        $("#tabMembresAlliance").append(`<tfoot class='${Object.keys(this._alliance.joueurs).length % 2 ? "ligne_paire" : ""}'><tr class='gras centre'><td colspan='12'>Terrain : <span id='totalTerrain'>${numeral(this._alliance.calculTerrain()).format()}</span> cm² | Fourmilière : ${numeral(this._alliance.calculFourmiliere()).format()} | Technologie : ${numeral(this._alliance.calculTechnologie()).format()}.</td></tr></tfoot>`);
        // Recupération des données de l'utilitaire sinon on met en forme le tableau directement
        $("#tabMembresAlliance tr:first").remove();
        $("#tabMembresAlliance").prepend(`<thead><tr class='alt'><th></th><th></th><th>Rang</th><th>Pseudo</th><th></th><th>Terrain</th><th></th><th><span style='padding-right:10px'>Technologie</span></th><th><span style='padding-right:10px'>Fourmiliere</span></th><th colspan='2'>Etat</th><th></th></tr></thead>`);

        // Si on dispose d'un utilitaire pour la gestion des membres
        if(monProfil.parametre["forumMembre"].valeur){
            // recuperation des commandes sur l'utilitaire
            this._utilitaire.consulterSection(monProfil.parametre["forumMembre"].valeur).then((data) => {
                if(this._utilitaire.chargerJoueur(data)) this.traitementUtilitaire();
            }, (jqXHR, textStatus, errorThrown) => {
                $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de la récupération des membres."});
            });
        }else
            this.tableau();
        return this;
    }
    /**
    * Ajoute le tri.
    *
    * @private
    * @method tableau
    */
    tableau()
    {
        $("#tabMembresAlliance th:eq(7), #tabMembresAlliance th:eq(8)").css({maxWidth:"50px",textOverflow:"ellipsis",overflow:"hidden"});
        $("#tabMembresAlliance").DataTable(Utils.optionsDataTable("Aucun joueur trouvé", {
            stripeClasses : ["", "alt"],
            columnDefs : [
                {type : "quantite-grade", targets : 5},
                {sortable : false, targets : [0, 1, 4, 6, 10, 11]}
            ]
        }));
        return this;
    }
    /**
    * Ajout des infos du SDC.
    *
    * @private
    * @method traitementUtilitaire
    */
    traitementUtilitaire()
    {
        this._copierUtilitaire();
        // On retraicie les colonnes des niveaux
        $("#tabMembresAlliance th:eq(1)").after(`<th>Grade</th>`);
        $("#tabMembresAlliance th:eq(9)").after(`<th>Tdt</th><th>Retour</th>`);
        $("#tabMembresAlliance tfoot td:eq(0)").attr("colspan", 15);
        // On compléte les données
        $("#tabMembresAlliance tr:gt(0):lt(-1)").each((i, elt) => {
            let pseudo = $(elt).find("td:eq(3)").text();
            // si nous avons les coordonnées on affiche les tempts de trajet
            $(elt).find("td:eq(1)").after(`<td align="center">${Utils.echapper(this._alliance.joueurs.hasOwnProperty(pseudo) ? this._alliance.joueurs[pseudo].rang : Utils.alliance)}</td>`);
            $(elt).find("td:eq(9)").after(this._alliance.joueurs[pseudo].x != -1 && this._alliance.joueurs[pseudo].y != -1 ? `<td>${Utils.intToTime(monProfil.getTempsParcours2(this._alliance.joueurs[pseudo]))}</td><td>${Utils.roundMinute(monProfil.getTempsParcours2(this._alliance.joueurs[pseudo])).format("D MMM à HH[h]mm")}</td>` : `<td>N/C</td><td>N/C</td>`);
            // si on est chef de l'alliance on peut modifier les rangs et que le joueur est dans l'utilitaire
            if($("img[src='images/crayon.gif']").length && this._alliance.joueurs.hasOwnProperty(pseudo)){
                $(elt).find("td:eq(0)").append(`<a id="o_rang${this._alliance.joueurs[pseudo].id}" href=""><img src="${IMG_UTILITY}" alt="rang"/></a>`);
                $("#o_rang" + this._alliance.joueurs[pseudo].id).click((e) => {
                    let boiteForm = new BoiteRang(this._alliance.joueurs[pseudo], this._utilitaire, this);
                    boiteForm.afficher();
                    return false;
                });
            }
        });
        this.tableauUtilitaire().optionAdmin();
        return this;
    }
    /**
    * Recopie, pour chaque membre du tableau présent dans l'utilitaire, ce que l'utilitaire en sait :
    * coordonnées, id, sujet du forum, grade et ordre du grade.
    *
    * @private
    * @method _copierUtilitaire
    */
    _copierUtilitaire()
    {
        const membres = this._utilitaire.alliance.joueurs;
        for(const pseudo in membres){
            if(!this._alliance.joueurs.hasOwnProperty(pseudo)) continue;
            for(const champ of ["x", "y", "id", "sujetForum", "rang", "ordreRang"])
                this._alliance.joueurs[pseudo][champ] = membres[pseudo][champ];
        }
        return this;
    }
    optionAdmin()
    {
        // si on est chef de l'alliance on peut mettre à jour les membres
        if($("img[src='images/crayon.gif']").length){
            $("#tabMembresAlliance_wrapper .dt-buttons").prepend(`<a id="o_actualiserAlliance" class="dt-button" href="#"><span>Actualiser l'alliance</span></a>`);
            $("#o_actualiserAlliance").click((e) => {
                e.preventDefault();
                this._actualiserAlliance();
            });
        }
        return this;
    }
    /**
    * Bouton « Actualiser l'alliance » (chef) : complète l'utilitaire avec les membres absents, lit par l'API les
    * profils dont les coordonnées manquent, puis crée un sujet forum pour chaque membre qui n'en a pas encore.
    * Les sujets sont créés un par un, 2 secondes entre deux, avec arrêt à la première erreur.
    *
    * @private
    * @method _actualiserAlliance
    */
    async _actualiserAlliance()
    {
        const membres = this._utilitaire.alliance.joueurs, sansCoordonnees = [];
        for(const pseudo in this._alliance.joueurs){
            if(!membres.hasOwnProperty(pseudo)) membres[pseudo] = this._alliance.joueurs[pseudo];
            if(membres[pseudo].x == -1 && membres[pseudo].y == -1) sansCoordonnees.push(membres[pseudo]);
        }
        // lectures de l'API officielle : pas d'action dans le jeu, elles peuvent partir ensemble
        const profils = await Promise.all(sansCoordonnees.map((joueur) => joueur.getProfil().catch(() => null)));
        sansCoordonnees.forEach((joueur, i) => joueur.chargerProfil(profils[i]));
        // créations de sujets : une à la fois
        const sansSujet = Object.keys(this._alliance.joueurs).map((pseudo) => membres[pseudo]).filter((joueur) => !joueur.sujetForum);
        for(let i = 0 ; i < sansSujet.length ; i++){
            if(i) await new Promise((resolve) => setTimeout(resolve, 2000));
            try{
                const reponse = await this._utilitaire.creerSujet(sansSujet[i].toUtilitaire(), " ", monProfil.parametre["forumMembre"].valeur);
                if(PageForum.accesRefuse(PageForum.texteReponse(reponse))) throw new Error("accès refusé");
            }catch(erreur){
                $.toast({...TOAST_ERROR, text : `Création du sujet de ${Utils.echapper(sansSujet[i].pseudo)} impossible : mise à jour arrêtée.`});
                return;
            }
        }
        $.toast({...TOAST_SUCCESS, text : "La mise à jour s'est correctement effectuée."});
        this.actualiserMembre();
    }
    actualiserMembre()
    {
        $("#tabMembresAlliance").DataTable().destroy();
        // mise à jour de l'alliance
        this._copierUtilitaire();
        $("#tabMembresAlliance tr:gt(0):lt(-1)").each((i, elt) => {
            let pseudo = $(elt).find("td:eq(4)").text();
            $(elt).find("td:eq(2)").text(this._alliance.joueurs.hasOwnProperty(pseudo) ? this._alliance.joueurs[pseudo].rang : Utils.alliance);
            $(elt).find("td:eq(10)").text(Utils.intToTime(monProfil.getTempsParcours2(this._alliance.joueurs[pseudo])));
            $(elt).find("td:eq(11)").text(Utils.roundMinute(monProfil.getTempsParcours2(this._alliance.joueurs[pseudo])).format("D MMM à HH[h]mm"));
        });
        this.tableauUtilitaire().optionAdmin();
        return this;
    }
    /**
    * Ajoute le tri.
    *
    * @private
    * @method tableauUtilitaire
    */
    tableauUtilitaire()
    {
        $("#tabMembresAlliance th:eq(8), #tabMembresAlliance th:eq(9)").css({maxWidth:"50px",textOverflow:"ellipsis",overflow:"hidden"});
        $("#tabMembresAlliance").DataTable(Utils.optionsDataTable("Aucun joueur trouvé", {
            stripeClasses : ["", "alt"],
            columnDefs : [
                {type : "quantite-grade", targets : 6},
                {visible : false, targets : [3, 8, 9]},
                {sortable : false, targets : [0, 1, 5, 7, 12, 13, 14]}
            ]
        }));
        return this;
    }
}
