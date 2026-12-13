/*
 * class/GraphiqueHistorique.js
 * Graphique d'historique (joueur ou alliance) tiré des instantanés journaliers de l'API Fourmizzz, avec ses boutons de période.
 * Hraesvelg (réunit les anciens Joueur.getHistorique et Alliance.getHistorique)
 **********************************************************************/

/**
* Graphique d'historique d'un joueur ou d'une alliance.
*
* @class GraphiqueHistorique
*/
class GraphiqueHistorique
{
    /**
    * Boutons de période à placer au-dessus du graphique (30 jours sélectionné).
    *
    * @static
    * @return {String} HTML
    */
    static boutonsPeriode()
    {
        return `<div id='o_boutonPeriode' class='o_groupeBouton'><span id='o_selectHisto_1' class='active option_gestion ligne_paire' data='30'>30J</span><span id='o_selectHisto_2' class='option_gestion' data='90'>90J</span><span id='o_selectHisto_3' class='option_gestion' data='180'>180J</span><span id='o_selectHisto_4' class='option_gestion' data='all'>Tout</span></div>`;
    }
    /**
    * Début de l'axe des dates pour une période ("30", "90", "180" ou "all").
    *
    * @private
    */
    static _debut(periode)
    {
        return periode === "all" ? null : moment().subtract(periode, "days").valueOf();
    }
    /**
    * Affiche le graphique dans l'élément d'identifiant id, puis le bandeau de complétion de l'historique.
    *
    * @static
    * @param {String} id identifiant de l'élément du graphique
    * @param {Object} options
    * @param {String} options.type export de l'API : "players" ou "alliances"
    * @param {String} options.idBandeau identifiant du bandeau de complétion
    * @param {String} options.nettoyer sélecteur des éléments à retirer avant chaque affichage (en plus du bandeau)
    * @param {Function} options.lire async () → joueur ou alliance de l'export, null s'il en est absent
    * @param {String} options.absent message si lire ne trouve rien
    * @param {Function} options.preparer async (entite, graphique) → appelée avant de lire les instantanés (facultatif)
    * @param {Function} options.cle (entite) → clé des instantanés (id du joueur, tag de l'alliance)
    * @param {Function} options.colonnes (ligne) → valeurs d'un instantané, dans l'ordre de series puis les colonnes en plus
    * @param {Function} options.actuelles (entite) → les mêmes valeurs pour le dernier relevé de l'API
    * @param {Array} options.series séries Highcharts sans leurs données (une par colonne, dans l'ordre)
    * @param {Function} options.apres (colonnes) → appelée après le graphique avec les colonnes [[t, valeur], ...] ; tableau vide sans relevé (facultatif)
    */
    static afficher(id, options)
    {
        const graphique = $("#" + id);
        // boutons de période (liés une seule fois)
        $("span[id^=o_selectHisto]").off("click").click((e) => {
            const chart = graphique.highcharts();
            $("span[id^=o_selectHisto]").removeClass("active");
            $(e.currentTarget).addClass("active");
            if(chart) chart.xAxis[0].update({min : GraphiqueHistorique._debut($(e.currentTarget).attr("data"))});
            $("#o_boutonPeriode span.active").addClass("ligne_paire");
            $("#o_boutonPeriode span:not(.active)").removeClass("ligne_paire");
        });
        const afficher = async () => {
            const entite = await options.lire();
            $("#" + options.idBandeau + (options.nettoyer ? ", " + options.nettoyer : "")).remove();
            if(!entite){
                graphique.html(`<p class='small'><em>${options.absent}</em></p>`);
                return;
            }
            if(options.preparer) await options.preparer(entite, graphique);
            const instantanes = await ApiFourmizzz.historiqueDe(options.type, options.cle(entite)), versionCourante = await ApiFourmizzz.versionEnCache(options.type);
            let colonnes = null;
            const ajouter = (t, valeurs) => {
                colonnes = colonnes || valeurs.map(() => []);
                valeurs.forEach((valeur, i) => colonnes[i].push([t, valeur]));
            };
            for(const instantane of instantanes)
                if(instantane.ligne) ajouter(ApiFourmizzz.jourVersion(instantane.v), options.colonnes(instantane.ligne));
            // dernier relevé connu (heure exacte)
            if(versionCourante){
                const t = ApiFourmizzz.dateVersion(versionCourante).valueOf();
                if(!colonnes || colonnes[0][colonnes[0].length - 1][0] < t)
                    ajouter(t, options.actuelles(entite));
            }
            colonnes = colonnes || [];
            const periode = $("span[id^=o_selectHisto].active").attr("data") || "30";
            new Highcharts.Chart({
                chart : {renderTo : id, type : "spline", backgroundColor : null, height : 320},
                title : {text : ''},
                credits : {enabled : false},
                tooltip : {
                    crosshairs : [true],
                    formatter : function(){
                        let s = Highcharts.dateFormat("%A %e %b %Hh%M", this.x);
                        $.each(this.points, function(){s += "<br/><span style='color:" + this.series.color + "'>●</span> " + this.series.name + ": <b>" + numeral(this.y).format() + "</b>";});
                        return s;
                    },
                    shared : true,
                    useHTML : true
                },
                plotOptions : {series : {marker : {radius : 3}}},
                xAxis : {
                    type : "datetime",
                    lineColor : "#333333",
                    labels : {style : {color : "#222222"}},
                    min : GraphiqueHistorique._debut(periode)
                },
                yAxis : {
                    title : {text : null},
                    lineColor : "#333333",
                    gridLineColor : "#333333",
                    labels : {align : "left", x : 0, y : -2, style : {color : "#222222"}}
                },
                series : options.series.map((serie, i) => ({...serie, data : colonnes[i] || []}))
            });
            if(options.apres) options.apres(colonnes);
            const bandeau = $(`<div id='${options.idBandeau}'></div>`);
            graphique.after(bandeau);
            ApiFourmizzz.afficherBandeauHisto(bandeau, options.type, instantanes.length, () => afficher());
        };
        afficher().catch((erreur) => {
            console.warn(erreur);
            graphique.html("<p class='small'><em>Historique indisponible : l'API Fourmizzz n'a pas pu être interrogée.</em></p>");
        });
    }
}
