/*
 * page/Construction.js
 * Page construction.php : fin et suivi des constructions, onglet Coûts.
 * Hraesvelg
 * Onglet « Coûts » : adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Classe de fonction pour la page /construction.php.
*
* @class PageConstruction
* @constructor
*/
class PageConstruction
{
    constructor(boiteComptePlus)
    {
        /**
        * Accés à la boite compte+
        */
        this._boiteComptePlus = boiteComptePlus;
    }
    executer()
    {
        // verification des niveaux
        monProfil.majNiveauxPage("niveauConstruction", 13);
        // Affichage de la rentabilité
        if(!$(".desciption_amelioration:eq(11) table").find(".verificationOK").length) this.titleEtable();
        // Sauvegarde construction
        if(!Utils.comptePlus) this.plus();
        // Onglet « Coûts » (construction.php#cout) : courbes de coûts et de temps par niveau
        this.couts();
        // délai avant de pouvoir payer chaque amélioration (production et stocks)
        Production.delaiRessources();
        return this;
    }
    /**
    * Ajoute l'onglet « Coûts » au menu de la fourmilière (lien vers construction.php#cout).
    *
    * @static
    * @method ajouterOngletCouts
    */
    static ajouterOngletCouts()
    {
        if($("#menuFourmiliere").length && !$("#o_ongletCouts").length)
            $("#menuFourmiliere").append(`<li><a id='o_ongletCouts' class='boutonDescription' href='construction.php#cout'><span></span>Coûts</a></li>`);
    }
    /**
    * Widget des coûts et temps par niveau des constructions et recherches, affiché à la place
    * de la simulation du jeu quand l'adresse se termine par #cout.
    *
    * @method couts
    */
    couts()
    {
        if(typeof Couts === "undefined" || $("#o_couts").length) return this;
        PageConstruction.ajouterOngletCouts();
        const options = (liste) => liste.map((item, i) => `<option value='${i}'>${Utils.echapper(item.nom)}</option>`).join(""),
            archi = Math.max(0, parseInt(monProfil.niveauRecherche[RECH.ARCHITECTURE]) || 0),
            salleAnalyse = Math.max(0, parseInt(monProfil.niveauConstruction[CONSTR.SALLE_ANALYSE]) || 0);
        $("#centre").append(`<div id='o_couts' class='boite_amelioration simulateur centre' style='display:none;'>
            <h2>Coûts et temps de développement</h2>
            <p class='reduce'>Temps, coûts et effets par niveau. Les niveaux d'Architecture et de Salle d'analyse sont les vôtres : modifiez-les pour simuler un autre profil (-10 % de temps par niveau).</p>
            <table class='o_maxWidth' id='o_coutsControles'>
                <tr><td><b>Construction</b></td><td><select id='o_coutsConstruction'>${options(COUTS_CONSTRUCTIONS)}</select></td>
                    <td><b>Recherche</b></td><td><select id='o_coutsRecherche'>${options(COUTS_RECHERCHES)}</select></td></tr>
                <tr><td>Niveaux</td><td colspan='3'><div id='o_coutsPlage'></div><span id='o_coutsPlageTexte' class='reduce'></span></td></tr>
                <tr><td>Architecture</td><td><input type='text' id='o_coutsArchi' value='${archi}' size='3'/></td>
                    <td>Salle d'analyse</td><td><input type='text' id='o_coutsSalleAnalyse' value='${salleAnalyse}' size='3'/></td></tr>
            </table>
            <div id='o_coutsGraphConstruction'></div>
            <p id='o_coutsTotalConstruction' class='reduce'></p>
            <div id='o_coutsGraphRecherche'></div>
            <p id='o_coutsTotalRecherche' class='reduce'></p>
            </div>`);
        const plage = [1, 20];
        $("#o_coutsPlageTexte").text(`${plage[0]} – ${plage[1]}`);
        $("#o_coutsPlage").slider({
            range : true, min : 1, max : 50, values : plage,
            slide : (e, ui) => {
                $("#o_coutsPlageTexte").text(`${ui.values[0]} – ${ui.values[1]}`);
                this._dessinerCouts(ui.values);
            }
        });
        $("#o_coutsArchi, #o_coutsSalleAnalyse").spinner({min : 0, max : 50, spin : () => setTimeout(() => this._dessinerCouts(), 0)});
        $("#o_coutsConstruction, #o_coutsRecherche").on("change", () => this._dessinerCouts());
        $("#o_coutsArchi, #o_coutsSalleAnalyse").on("input change", () => this._dessinerCouts());
        this._appliquerHashCouts();
        $(window).on("hashchange.o_couts", () => this._appliquerHashCouts());
        return this;
    }
    /**
    * Affiche le widget sur #cout (la simulation du jeu est alors masquée), la simulation sinon.
    *
    * @private
    * @method _appliquerHashCouts
    */
    _appliquerHashCouts()
    {
        const surCouts = location.hash === "#cout";
        // éléments de la simulation du jeu : lignes d'amélioration (avec les délais de ressources
        // ajoutés par Production.delaiRessources) et évolution en cours
        // (jamais un tableau qui contiendrait le widget lui-même)
        const natif = $(".ligneAmelioration").closest("table").filter((i, table) => !$(table).find("#o_couts").length)
            .add("#centre > strong, #centre > br, #centre > small, #centre > span.small");
        natif.each((i, elt) => {
            if(surCouts){
                if(!$(elt).data("o_coutsMasque")) $(elt).data("o_coutsMasque", {display : elt.style.display});
                elt.style.display = "none";
            }else if($(elt).data("o_coutsMasque")){
                elt.style.display = $(elt).data("o_coutsMasque").display;
                $(elt).removeData("o_coutsMasque");
            }
        });
        if(surCouts){
            $("#o_couts").show();
            // Highcharts mesure son conteneur : on ne dessine qu'une fois le widget visible
            this._dessinerCouts();
        }else
            $("#o_couts").hide();
    }
    /**
    * (Re)dessine les deux graphiques selon les choix du widget.
    *
    * @private
    * @method _dessinerCouts
    * @param {Array} plage [min, max] pendant le glissement du curseur
    */
    _dessinerCouts(plage = null)
    {
        if(location.hash !== "#cout" || !$("#o_couts").length) return;
        const [min, max] = plage || $("#o_coutsPlage").slider("values"),
            niveau = (id) => Math.max(0, Math.min(50, parseInt($(id).val()) || 0)),
            construction = parseInt($("#o_coutsConstruction").val()) || 0,
            recherche = parseInt($("#o_coutsRecherche").val()) || 0,
            serieC = Couts.serie(false, construction, min, max, niveau("#o_coutsArchi")),
            serieR = Couts.serie(true, recherche, min, max, niveau("#o_coutsSalleAnalyse"));
        const seriesC = [
            {name : "Temps", data : serieC.temps, yAxis : 0, color : "#3498db"},
            {name : "Matériaux", data : serieC.materiaux, yAxis : 1, color : "#e67e22"}
        ];
        if(serieC.effet) seriesC.push({name : serieC.effet.nom, data : serieC.effet.donnees, yAxis : 1, color : "#27ae60"});
        this._graphiqueCouts("o_coutsGraphConstruction", COUTS_CONSTRUCTIONS[construction].nom, serieC.niveaux, seriesC);
        const seriesR = [{name : "Temps", data : serieR.temps, yAxis : 0, color : "#3498db"}];
        if(serieR.ouvrieres.length) seriesR.push({name : "Ouvrières", data : serieR.ouvrieres, yAxis : 1, color : "#9b59b6"});
        seriesR.push({name : "Nourriture", data : serieR.nourriture, yAxis : 1, color : "#e74c3c"});
        seriesR.push({name : "Matériaux", data : serieR.materiaux, yAxis : 1, color : "#e67e22"});
        this._graphiqueCouts("o_coutsGraphRecherche", COUTS_RECHERCHES[recherche].nom, serieR.niveaux, seriesR);
        // totaux de la plage
        const total = (serie) => {
            if(!serie.niveaux.length) return "";
            const morceaux = [`<b>Niveaux ${serie.niveaux[0]} à ${serie.niveaux[serie.niveaux.length - 1]}</b> : ${Utils.intToTime(serie.total.temps)}`];
            if(serie.total.ouvrieres) morceaux.push(`${numeral(serie.total.ouvrieres).format()} ouvrières`);
            if(serie.total.nourriture) morceaux.push(`${numeral(serie.total.nourriture).format()} ${IMG_POMME}`);
            morceaux.push(`${numeral(serie.total.materiaux).format()} ${IMG_MAT}`);
            return morceaux.join(", ");
        };
        $("#o_coutsTotalConstruction").html(total(serieC));
        $("#o_coutsTotalRecherche").html(total(serieR));
    }
    /**
    * Graphique Highcharts : temps à gauche, coûts et effets à droite, axes logarithmiques
    * (les valeurs doublent presque à chaque niveau).
    *
    * @private
    * @method _graphiqueCouts
    */
    _graphiqueCouts(conteneur, titre, niveaux, series)
    {
        this._graphiques = this._graphiques || {};
        if(this._graphiques[conteneur]) this._graphiques[conteneur].destroy();
        this._graphiques[conteneur] = new Highcharts.Chart({
            chart : {renderTo : conteneur, backgroundColor : "transparent"},
            title : {text : titre},
            credits : {enabled : false},
            xAxis : {categories : niveaux, title : {text : "Niveau"}},
            yAxis : [{
                type : "logarithmic",
                title : {text : "Temps", style : {color : "#3498db"}},
                labels : {style : {color : "#3498db"}, formatter : function(){ return Utils.intToTime(this.value); }}
            }, {
                type : "logarithmic",
                opposite : true,
                title : {text : "Coût / effet", style : {color : "#e67e22"}},
                labels : {style : {color : "#e67e22"}, formatter : function(){ return numeral(this.value).format("0[.]0a"); }}
            }],
            tooltip : {
                shared : true,
                formatter : function(){
                    let html = `<b>Niveau ${this.x}</b><br/>`;
                    this.points.forEach((p) => {
                        const valeur = p.series.name === "Temps" ? Utils.intToTime(p.y) : numeral(p.y).format("0,0[.][0]");
                        html += `<span style="color:${p.series.color}">\u25CF</span> ${p.series.name} : <b>${valeur}</b><br/>`;
                    });
                    return html;
                }
            },
            plotOptions : {series : {marker : {enabled : niveaux.length <= 25}}},
            legend : {itemStyle : {fontSize : "12px"}},
            series : series
        });
    }
    /**
    * Ajoute un title detaillé pour connaitre la rentabilité de la construction : etable à pucerons.
    *
    * @private
    * @method titleEtable
    */
    titleEtable()
    {
        let ouvDispo = Utils.ouvrieres - Utils.terrain, perte = 80 * Math.pow(2, monProfil.niveauRecherche[RECH.COMMUNICATION]);
        let title = `<table>
            <tr><td>Ouvrières</td><td class='right'>${numeral(Utils.ouvrieres).format()}</td></tr>
            <tr><td>Disponible</td><td class='right'>${numeral(ouvDispo).format()}</td></tr>
            <tr><td>Capacité de livraison actuelle</td><td class='right'>${numeral(ouvDispo * Couts.chargeOuvriere()).format()}</td></tr>
            <tr><td>Perte ouvrières pour niveau ${(monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS] + 1)}</td><td class='right'>${numeral(perte).format()}</td></tr>
            <tr><td>Capacité de livraison niveau suivant</td><td class='right o_ecartG'>${numeral((ouvDispo - perte) * Couts.chargeOuvriere(monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS] + 1)).format()}</td></tr>
            <tr><td>Seuil rentabilité ouvrière</td><td class='right gras o_ecartG'>${numeral((21 + monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS]) * 40 * Math.pow(2, (monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS] + 3))).format()}</td></tr>
            </table>`;
        $(".cout_amelioration:eq(11) table").prepend("<tr class='centre'><td colspan='2' id='o_rentabiliteEtable' title=''>Rentabilité</td></tr>");
        $("#o_rentabiliteEtable").tooltip({
            position : {my : "right+15 center", at : "left center"},
            content : title,
            tooltipClass : "ui-tooltip-brown ui-tooltip-lightBrown"
        });
        return this;
    }
    /**
    * Sauvegarde la construction en cours.
    *
    * @private
    * @method plus
    */
    plus()
    {
        PageConstruction.suivreEvolution(this._boiteComptePlus, "Construction", "#centre > strong", "se termine", "Annuler");
        return this;
    }
    /**
    * Évolution en cours sur construction.php ou laboratoire.php (sans Compte+) : affiche son heure de fin,
    * l'enregistre dans la boîte Compte+ (propriétés construction / expConstruction / startConstruction
    * et majConstruction(), ou leurs équivalents « Recherche ») et l'efface si on l'annule.
    *
    * @static
    * @method suivreEvolution
    * @param {Object} boite boîte Compte+
    * @param {String} type "Construction" ou "Recherche"
    * @param {String} selecteur ligne de l'évolution en cours (nom et secondes restantes)
    * @param {String} finNom texte du jeu qui suit le nom de l'évolution
    * @param {String} lienAnnuler texte du lien d'annulation du jeu
    */
    static suivreEvolution(boite, type, selecteur, finNom, lienAnnuler)
    {
        const nom = type.toLowerCase(), exp = "exp" + type, start = "start" + type;
        // Affichage de la fin de l'évolution
        if($("#centre > strong").length)
            $("#centre > strong").after(`<span class='small'> Terminé le ${Utils.roundMinute(Utils.secondesRestantes($("#centre > strong"))).format("D MMM YYYY à HH[h]mm")}</span>`);
        // Sauvegarde de l'évolution en cours
        const ligne = $(selecteur).text(), evolution = ligne.substring(2, ligne.indexOf(finNom) - 1);
        if(evolution && (!boite[nom] || moment().diff(moment(boite[exp]), 's') > 0) && !Utils.comptePlus && $("#boiteComptePlus").length){
            boite[nom] = evolution.substr(0,1).toUpperCase() + evolution.substr(1);
            boite[exp] = moment().add(Utils.secondesRestantes(ligne), 's');
            boite[start] = moment();
            boite.sauvegarder()["maj" + type]();
        }
        // Suppression de l'évolution en cours si on annule
        $(`a:contains('${lienAnnuler}')`).click(() => {
            boite[exp] = 0;
            boite[nom] = "";
            boite[start] = 0;
            boite.sauvegarder();
        });
    }
}
