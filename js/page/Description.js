/*
 * page/Description.js
 * Page classementAlliance.php?alliance= : tableau des membres d'une alliance.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour la page /classementAlliance.php?alliance=?.
*
* @class PageDescription
* @constructor
*/
class PageDescription
{
    constructor(boiteRadar)
    {
        /**
        * Creation de la classe modele d'une alliance
        */
        this._alliance = new Alliance({tag : Utils.extractUrlParams()["alliance"]});
        /**
        * Accés au radar
        */
        this._boiteRadar = boiteRadar;
    }
    /**
    *
    * @private
    * @method executer
    * @return
    */
    executer()
    {
        // Suppression du cadre classement
        $("#centre center:first").remove();
        // construction de l'alliance
        this._alliance.lireTableauMembres(2);

        $("#tabMembresAlliance tr:first").remove();
        $("#tabMembresAlliance")
            .append(`<tfoot><tr class='gras centre'><td colspan='8'>Terrain : <span id='totalTerrain'>${numeral(this._alliance.calculTerrain()).format()}</span> cm² | Fourmilière : ${numeral(this._alliance.calculFourmiliere()).format()} | Technologie : ${numeral(this._alliance.calculTechnologie()).format()}.</td></tr></tfoot>`)
            .wrap("<div class='simulateur'>")
            .css({"border" : "0px", "width" : "100%", "padding" : "0px"})
            .prepend(`<thead><tr class='alt'><th></th><th>Rang</th><th>Pseudo</th><th></th><th>Terrain</th><th></th><th><span style='padding-right:10px'>Technologie</span></th><th><span style='padding-right:10px'>Fourmiliere</span></th></tr></thead>`)
            .after(`<div id='o_boutonAlliance' class='o_groupeBouton'><span id='o_historique' class='option_gestion'><img src="${IMG_HISTORIQUE}" alt="historique"/> Historique</span><span id='o_surveiller' class='option_gestion'><img src="${IMG_RADAR}" alt="surveiller"/> ${this._boiteRadar.libelleSurveillance(this._alliance, PageDescription.LIBELLES_SURVEILLANCE)}</span></div><div id='o_separation_graph' class='clear'></div>`);
        this.tableau();

        $("#o_historique").click((e) => {
            $(e.currentTarget).off().css("backgroundColor", "#bbb");
            this.historique();
        });
        this._boiteRadar.lierSurveillance("#o_surveiller", this._alliance, PageDescription.LIBELLES_SURVEILLANCE);
        return this;
    }
    /**
    * Ajoute le tri sur le tableau des membres.
    *
    * @private
    * @method tableau
    */
    tableau()
    {
        $("#tabMembresAlliance").DataTable(Utils.optionsDataTable("Aucun joueur trouvé", {
            columnDefs : [
                {type : "quantite-grade", targets : 4},
                {sortable : false, targets : [0, 3, 5]}
            ]
        }));
        return this;
    }
    /**
    * Récupére et Affiche l'historique de l'alliance.
    *
    * @private
    * @method historique
    */
    historique()
    {
        $("#o_separation_graph").after(`<div id='o_boiteAlliance' class='simulateur o_marginT15'>${GraphiqueHistorique.boutonsPeriode()}<div id='o_chartAlliance'></div></div>`);
        const tag = this._alliance.tag;
        let completionAuto = true;
        GraphiqueHistorique.afficher("o_chartAlliance", {
            type : "alliances",
            idBandeau : "o_bandeauHistoAlliance",
            lire : () => ApiFourmizzz.alliance(tag),
            absent : "Alliance absente de l'export public de l'API Fourmizzz.",
            // l'export alliances est léger (~0,6 Mo) : on complète automatiquement les 30 derniers jours une première fois
            preparer : async (alliance, graphique) => {
                if(!completionAuto) return;
                completionAuto = false;
                const manquants = await ApiFourmizzz.joursManquants("alliances", 30).catch(() => []);
                if(manquants.length){
                    graphique.html(`<p class='small'><em>Chargement de l'historique (${manquants.length} jour(s))...</em></p>`);
                    await ApiFourmizzz.completerHistorique("alliances", 30).catch((erreur) => console.warn(erreur));
                }
            },
            cle : (alliance) => alliance.tag,
            colonnes : (ligne) => [ligne[0], ligne[1], ligne[2], ligne[3]],
            actuelles : (alliance) => [alliance.playersCount, alliance.totalField, alliance.totalBuildingScore, alliance.totalTechnologyScore],
            series : [
                {name : "Membre", color : "#013ADF", visible : false},
                {name : "Terrain", color : "#21610B", type : "areaspline"},
                {name : "Fourmilière", color : "#DF7401", type : "areaspline", visible : false},
                {name : "Technologie", color : "#FF0000", type : "areaspline", visible : false}
            ]
        });
        return this;
    }
}
PageDescription.LIBELLES_SURVEILLANCE = ["Surveiller", "Ignorer"];
