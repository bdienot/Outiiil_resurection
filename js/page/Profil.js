/*
 * page/Profil.js
 * Page Membre.php : boutons radar et surveillance d'un joueur.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour la page /Membre.php?Pseudo=?.
*
* @class PageProfil
* @constructor
*/
class PageProfil
{
    constructor(boiteRadar)
    {
        /**
        * Creation du modele profil
        */
        this._profil = null;
        /**
        * Acces à la boite radar
        */
        this._boiteRadar = boiteRadar;
    }
    executer()
    {
        this._profil = new Joueur({pseudo : $("h2").text()});
        let regexp = new RegExp("x=(\\d*) et y=(\\d*)"), ligne  = $(".boite_membre").find("a[href^='carte2.php?']").text();
        const coordonnees = ligne.match(regexp);
        this._profil.x = coordonnees ? ~~coordonnees[1] : -1;
        this._profil.y = coordonnees ? ~~coordonnees[2] : -1;
        this._profil.mv = $(".boite_membre table:eq(0) tr:eq(0) td:eq(0)").text().includes("Joueur en vacances");
        this._profil.id = (($("a[href^='commerce.php?ID=']").attr("href") || "").match(/\d+/) || [this._profil.id])[0];
        this._profil.terrain = numeral($(".tableau_score tr:eq(1) td:eq(1)").text()).value();
        // si on consulte un profil différent du sien
        if(!this._profil.estJoueurCourant()){
            // si on a pas de compte+ on affiche le temps de trajet
            !Utils.comptePlus && this.plus();
            // Affichage du retour dynamique
            $(".boite_membre:first div:first table").append(`<tr><td class='right'>Retour le :</td><td id='o_tempsRetour'>${moment().add(monProfil.getTempsParcours2(this._profil), 's').format("D MMM à HH[h]mm[m]ss[s]")}</td></tr><tr><td class='right'>Rapport :</td><td id='o_tempsRetourRapport'>${Utils.roundMinute(monProfil.getTempsParcours2(this._profil)).format("D MMM à HH[h]mm")}</td></tr>`);
            Utils.incrementTime(monProfil.getTempsParcours2(this._profil), "o_tempsRetour", "o_tempsRetourRapport");
        }

        // Ajout des options pour ajouter au radar et utiliser l'historique
        $(".boite_membre:eq(1) table tr td:eq(0)").append(`${Utils.comptePlus ? "<br/>" : ""}- <span id='o_surveiller' class='cursor gras'>${this._boiteRadar.libelleSurveillance(this._profil, PageProfil.LIBELLES_SURVEILLANCE)}</span><br/>- <span id='o_historique' class='cursor gras'>Historique</span>`);

        $("#o_historique").click((e) => {
            $(e.currentTarget).off().css("color", "#555555");
            this.historique();
        });
        this._boiteRadar.lierSurveillance("#o_surveiller", this._profil, PageProfil.LIBELLES_SURVEILLANCE);
        return this;
    }
    /**
    * Récupére et Affiche l'historique du joueur.
    *
    * @private
    * @method historique
    */
    historique()
    {
        $("#centre center .boite_membre:eq(1)").after(`<div class='boite_membre' id='o_boiteHistorique'>
            ${GraphiqueHistorique.boutonsPeriode()}
            <div id='o_chartJoueur'></div></div>`);
        const pseudo = this._profil.pseudo;
        GraphiqueHistorique.afficher("o_chartJoueur", {
            type : "players",
            idBandeau : "o_bandeauHistoJoueur",
            nettoyer : "#o_historiqueAlliance",
            lire : () => ApiFourmizzz.joueur(pseudo),
            absent : "Joueur absent de l'export public de l'API Fourmizzz.",
            cle : (joueur) => joueur.id,
            // terrain, fourmilière, technologie, trophées, puis l'alliance (tableau sous le graphique)
            colonnes : (ligne) => [ligne[2], ligne[3], ligne[4], ligne[5], ligne[1]],
            actuelles : (joueur) => [joueur.field, joueur.buildingScore, joueur.technologyScore, joueur.trophyScore, joueur.alliance || ""],
            series : [
                {name : "Terrain", color : "#21610B", type : "areaspline"},
                {name : "Fourmilière", color : "#DF7401", type : "areaspline", visible : false},
                {name : "Technologie", color : "#FF0000", type : "areaspline", visible : false},
                {name : "Trophées", color : "#013ADF", visible : false}
            ],
            apres : (colonnes) => this._tableauAlliances(colonnes[4] || [])
        });
        return this;
    }
    /**
    * Tableau des alliances successives du joueur, sous le graphique.
    *
    * @private
    * @param {Array} alliances relevés [t, tag]
    */
    _tableauAlliances(alliances)
    {
        const periodes = [];
        for(const [t, tag] of alliances){
            const derniere = periodes[periodes.length - 1];
            if(derniere && derniere.tag == tag) derniere.fin = t;
            else periodes.push({tag : tag, debut : t, fin : t});
        }
        if(periodes.length){
            const html = periodes.map((p) => `<tr><td class='left'>${moment(p.debut).format("DD/MM/YYYY")} -> ${moment(p.fin).format("DD/MM/YYYY")}</td><td class='centre'>${p.tag ? `<a href='classementAlliance.php?alliance=${encodeURIComponent(p.tag)}'>${Utils.echapper(p.tag)}</a>` : "Sans alliance"}</td></tr>`).join("");
            $("#o_chartJoueur").after("<table id='o_historiqueAlliance' cellspacing=0><thead><tr class='gras even'><th>Période</th><th>Alliance</th></tr></thead><tbody>" + html + "</tbody></table>");
            $("#o_historiqueAlliance tr:even").addClass("ligne_paire");
        }
        return this;
    }
    plus()
    {
        // Affichage du temps de trajet
        $(".boite_membre:first div:first table").append(`<tr><td style='text-align:right'>Temps de trajet :</td><td>${Utils.intToTime(monProfil.getTempsParcours2(this._profil))}</td></tr>`);
        return this;
    }
}
PageProfil.LIBELLES_SURVEILLANCE = ["Surveiller ce joueur", "Supprimer la surveillance"];
