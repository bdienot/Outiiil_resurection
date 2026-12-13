/*
 * boite/Radar.js
 * Boîte Radar : surveillance des joueurs et des alliances choisis.
 * Hraesvelg
 **********************************************************************/
/**
* Creer une boite radar pour la surveillance des joueurs/alliances.
*
* @class BoiteRadar
* @constructor
*/
class BoiteRadar
{
    constructor()
    {
        /**
        * liste des joueurs
        */
        this._joueurs = {};
        /**
        * liste des alliances
        */
        this._alliances = {};
        // on recupére les données
        this.getData();
    }
    get joueurs() { return this._joueurs; }
    set joueurs(newJoueurs) { this._joueurs = newJoueurs; }
    get alliances() { return this._alliances; }
    set alliances(newAlliances) { this._alliances = newAlliances; }
    ajouteJoueur(joueur)
    {
        this._joueurs[joueur.pseudo] = joueur;
        this._joueurs[joueur.pseudo].ordreRadar = this.getOrdreMax() + 1;
        return this;
    }
    supprimeJoueur(joueur)
    {
        delete this._joueurs[joueur.pseudo];
        return this;
    }
    ajouteAlliance(alliance)
    {
        this._alliances[alliance.tag] = alliance;
        this._alliances[alliance.tag].ordreRadar = this.getOrdreMax() + 1;
        return this;
    }
    supprimeAlliance(alliance)
    {
        delete this._alliances[alliance.tag];
        return this;
    }
    getOrdreMax()
    {
        let max = 0;
        for(let j in this._joueurs)
            if(this._joueurs[j].ordreRadar > max)
                max = this._joueurs[j].ordreRadar;
        for(let a in this._alliances)
            if(this._alliances[a].ordreRadar > max)
                max = this._alliances[a].ordreRadar;
        return max;
    }
    calculeOrdre(serie)
    {
        let newOrdre = serie.split("&"), item = new Array(), lien = "";
        for(let i = 0 ; i < newOrdre.length ; i++){
            item = newOrdre[i].split("=");
            lien = $("#o_item_" + item[1]).find("a:eq(1)");
            // si l'item correspond à un joueur
            if(lien.attr("href").includes("Membre.php"))
                this._joueurs[lien.text()].ordreRadar = i;
            else // sinon c'est une alliance
                this._alliances[lien.text()].ordreRadar = i;
        }
        return this.sauvegarder();
    }
    /**
    * Récupére les données sur les joueurs sous surveillance.
    *
    * @method getData
    */
    getData()
    {
        let data = Utils.lireStockage(STOCKAGE.RADAR, {});
        // Si des données sont deja presente et à jour on les charges
        if(data.hasOwnProperty("joueurs"))
            for(let item in data.joueurs)
                this._joueurs[item] = new Joueur(data.joueurs[item]);
        if(data.hasOwnProperty("alliances"))
            for(let item in data.alliances)
                this._alliances[item] = new Alliance(data.alliances[item]);
    }
    toJSON()
    {
        let json = {}, joueurs = {}, alliances = {};
        for(let j in this._joueurs) joueurs[j] = JSON.parse(JSON.stringify(this._joueurs[j], ["pseudo", "id", "x", "y", "mv", "terrain", "ordreRadar"]));
        for(let a in this._alliances) alliances[a] = JSON.parse(JSON.stringify(this._alliances[a], ["tag", "terrain", "ordreRadar"]));
        // si on a des joueurs sous surveillance on ajoute à l'objet
        if(Object.keys(joueurs).length) json["joueurs"] = joueurs;
        // si on a des alliances sous surveillance on ajoute à l'objet
        if(Object.keys(alliances).length) json["alliances"] = alliances;
        return json;
    }
    sauvegarder()
    {
        Utils.ecrireStockage(STOCKAGE.RADAR, this);
        return this;
    }
    /**
    * Affiche la boie.
    *
    * @private
    * @method afficher
    */
    afficher()
    {
        // si il y a des joueurs ou des alliances surveillés on affiche la boite
        if(Object.keys(this._joueurs).length || Object.keys(this._alliances).length){
            // Modification de la boite compte plus pour faire apparaitre la boite radar
            $("#boiteComptePlus .titre_colonne_cliquable").replaceWith(() => {return `<div class='titre_colonne_cliquable'>${IMG_FLECHE} <span class='titre_compte_plus'>Outiiil ${VERSION.substring(0, 2)}<span class='reduce'>${VERSION.substring(2)}</span></span> ${IMG_FLECHE}</div>`;});
            // Event sur le titre si on utilise le radar
            $("#boiteComptePlus .titre_colonne_cliquable").click((e) => {
                if($(e.currentTarget).next().find("table:visible").attr("id"))
                    localStorage.setItem(STOCKAGE.BOITE_ACTIVE, "C");
                else
                    localStorage.setItem(STOCKAGE.BOITE_ACTIVE, "R");
                $("#boiteComptePlus .contenu_boite_compte_plus table").toggle();
            });
            // Remplissage de la boite
            this.actualiser();
        }
        return this;
    }
    /**
    * Rafraichie la boite radar quand un element est inséré ou retiré.
    *
    * @private
    * @method actualiser
    */
    actualiser()
    {
        let affiche = localStorage.getItem(STOCKAGE.BOITE_ACTIVE), html = `<table id='o_radar' ${!affiche || affiche === "C" ? `style="display:none"` : ""}><tbody></tbody></table>`;
        // on vide le contenu (le tri par glisser reste attaché au tbody) ou on crée la table
        if($("#o_radar").length)
            $("#o_radar").toggle(!(!affiche || affiche === "C")).find("tbody").empty();
        else{
            $("#boiteComptePlus .contenu_boite_compte_plus table").after(html);
            $("#o_radar tbody").sortable({
                placeholder : "o_radarPlaceholder",
                update : (e, ui) => {
                    this.calculeOrdre($("#o_radar tbody").sortable("serialize"));
                }
            });
        }
        // affichage des éléments dans l'ordre du radar (joueurs avant alliances à ordre égal)
        const elements = Object.values(this._joueurs).concat(Object.values(this._alliances));
        elements
            .map((elt, rang) => ({elt, rang, ordre : Number.isFinite(+elt.ordreRadar) ? +elt.ordreRadar : Infinity}))
            .sort((a, b) => a.ordre - b.ordre || a.rang - b.rang)
            .forEach(({elt}, i) => elt instanceof Alliance ? this._ligneAlliance(elt, i + 1) : this._ligneJoueur(elt, i + 1));
        return this;
    }
    /**
    * Contenu de la cellule terrain d'un joueur : lien d'attaque s'il est à portée, en bleu s'il est en vacances.
    *
    * @private
    */
    _celluleTerrain(joueur)
    {
        return joueur.estAttaquable() ? `<a class="gras ${joueur.mv ? "blue_light" : ""}" href="/ennemie.php?Attaquer=${joueur.id}&lieu=1">${numeral(joueur.terrain).format()}</a>` : `<span ${joueur.mv ? `class="blue_light" title="En vacances"` : ""}>${numeral(joueur.terrain).format()}</span>`;
    }
    /**
    * Fait clignoter une cellule terrain dont la valeur vient de changer et ouvre une infobulle avec l'écart.
    *
    * @private
    * @param {Object} cellule objet jQuery de la cellule, déjà mise à jour
    * @param {Number} diff écart de terrain (non nul)
    */
    _signalerVariation(cellule, diff)
    {
        cellule
            .effect("highlight", {color : (diff > 0 ? "#458D58" : "#8D4545")}, 1000)
            .attr("title", numeral(diff).format())
            .tooltip({
                position : {my : "left+10 center", at : "right center"},
                content : `<span class='${diff > 0 ? "green_light" : "red_xlight"}'>${diff > 0 ? "+ " + cellule.attr("title") : cellule.attr("title")} cm²</span>`,
                hide : {effect: "fade", duration: 10},
                tooltipClass : "warning-tooltip ui-tooltip-right"
            }).tooltip("open");
    }
    /**
    * Fait tourner l'icône d'actualisation d'une ligne.
    *
    * @private
    */
    _tourner(lien)
    {
        $({deg : 0}).animate({deg : 360}, {duration : 600, step : (now) => {$(lien).find("img").css({transform: "rotate(" + now + "deg)"});}});
    }
    /**
    * Ligne d'un joueur surveillé : actualisation par l'API, temps de trajet en infobulle.
    *
    * @private
    * @param {Joueur} joueur
    * @param {Integer} indice position dans le radar (identifiant de tri o_item_)
    */
    _ligneJoueur(joueur, indice)
    {
        const id = joueur.id;
        $("#o_radar").append(`<tr id="o_item_${indice}" class="lien"><td><a id="o_maj_${id}" class='o_actualiser' href=""><img src="${IMG_ACTUALISER}" alt="rang" height="20"/></a></td><td id="o_nom_${id}" class="left" title=""><a class="gras ${joueur.mv ? "blue_light" : ""}" href="Membre.php?Pseudo=${encodeURIComponent(joueur.pseudo)}">${Utils.echapper(joueur.pseudo)}</a></td><td id="o_terrain_${id}" class="right reduce" title="">${this._celluleTerrain(joueur)}</td></tr>`);
        $("#o_maj_" + id).click((e) => {
            const oldTerrain = numeral($("#o_terrain_" + id).text()).value(), oldMV = joueur.mv;
            let bSave = false;
            this._tourner(e.currentTarget);
            joueur.getProfil().then((data) => {
                if(joueur.chargerProfil(data)){
                    const diff = joueur.terrain - oldTerrain, cellTerrain = this._celluleTerrain(joueur);
                    // si le joueur est sorti de MV ou s'il l'a mise
                    if(oldMV != joueur.mv){
                        $("#o_terrain_" + id).html(cellTerrain);
                        $("#o_nom_" + id + " a").toggleClass("blue_light", !!joueur.mv);
                        bSave = true;
                    }
                    if(diff){
                        this._signalerVariation($("#o_terrain_" + id).html(cellTerrain), diff);
                        bSave = true;
                    }
                    bSave && this.sauvegarder();
                }else{
                    $.toast({...TOAST_WARNING, text : `Le joueur ${joueur.pseudo} n'existe plus.`});
                    this.supprimeJoueur(joueur).sauvegarder().actualiser();
                }
            });
            return false;
        });
        // tooltip vacance...
        $("#o_terrain_" + id).tooltip({position : {my : "left+10 center", at : "right center"}, tooltipClass : "warning-tooltip"});
        // creation du tooltip sur les joueurs pour avoir le temps de trajet
        $("#o_nom_" + id).tooltip({
            position : {my : "left+10 bottom", at : "right center"},
            content : "NC",
            open : (e, ui) => {
                if(this._joueurs.hasOwnProperty(joueur.pseudo)){
                    const temps = monProfil.getTempsParcours2(this._joueurs[joueur.pseudo]);
                    $(e.currentTarget).tooltip({
                        position : {my : "left+10 center", at : "right center"},
                        content : `<table><tr><td>Temps de trajet</td><td class="right">${Utils.intToTime(temps)}</td></tr><td>Retour le</td><td class="right">${moment().add(temps, 's').format("D MMM à HH[h]mm[m]ss[s]")}</td><tr></tr></table>`,
                        hide : {effect: "fade", duration: 10},
                        tooltipClass : "warning-tooltip ui-tooltip-right"
                    });
                }
            },
            hide : {effect: "fade", duration: 10},
            tooltipClass : "warning-tooltip ui-tooltip-right"
        });
        return this;
    }
    /**
    * Ligne d'une alliance surveillée : actualisation du terrain total par l'API.
    *
    * @private
    * @param {Alliance} alliance
    * @param {Integer} indice position dans le radar (identifiant de tri o_item_)
    */
    _ligneAlliance(alliance, indice)
    {
        // identifiant sûr pour le DOM (un tag peut contenir des points, espaces, apostrophes...)
        const cleDom = Utils.empreinte(String(alliance.tag));
        $("#o_radar").append(`<tr id="o_item_${indice}" class="lien"><td><a id="o_maj_${cleDom}" class='o_actualiser' href=""><img src="${IMG_ACTUALISER}" alt="rang" height="20"/></a></td><td class="left"><a class="gras" href="classementAlliance.php?alliance=${encodeURIComponent(alliance.tag)}">${Utils.echapper(alliance.tag)}</a></td><td id="o_terrain_${cleDom}" class="right reduce" title="">${numeral(alliance.terrain).format()}</td></tr>`);
        $("#o_maj_" + cleDom).click((e) => {
            const oldTerrain = numeral($("#o_terrain_" + cleDom).text()).value();
            this._tourner(e.currentTarget);
            alliance.getMembres().then((membres) => {
                // alliance absente de l'export (dissoute ?) : on ne remplace pas le terrain connu par 0
                if(!membres.length) return;
                alliance.terrain = membres.reduce((total, membre) => total + membre.field, 0);
                const diff = alliance.terrain - oldTerrain;
                if(diff){
                    this._signalerVariation($("#o_terrain_" + cleDom).text(numeral(alliance.terrain).format()), diff);
                    this.sauvegarder();
                }
            }, (erreur) => {
                console.warn(erreur);
                $.toast({...TOAST_ERROR, text : "Impossible de récupérer l'alliance depuis l'API Fourmizzz."});
            });
            return false;
        });
        return this;
    }
    /**
    * Libellé du bouton « surveiller » d'une page, selon que l'élément est déjà au radar.
    *
    * @param {Joueur|Alliance} element
    * @param {Array} libelles [libellé pour surveiller, libellé pour retirer du radar]
    * @return {String} HTML à placer dans le bouton
    */
    libelleSurveillance(element, libelles)
    {
        return `<span class='o_libelleSurveillance'>${this._estSurveille(element) ? libelles[1] : libelles[0]}</span>`;
    }
    /**
    * Clic sur le bouton « surveiller » d'une page profil ou alliance : ajoute ou retire l'élément du radar.
    *
    * @param {String} selecteur bouton contenant libelleSurveillance(element, libelles)
    * @param {Joueur|Alliance} element
    * @param {Array} libelles les mêmes que pour libelleSurveillance
    */
    lierSurveillance(selecteur, element, libelles)
    {
        const estAlliance = element instanceof Alliance;
        $(selecteur).click((e) => {
            if(!this._estSurveille(element)){
                $(e.currentTarget).find(".o_libelleSurveillance").text(libelles[1]);
                estAlliance ? this.ajouteAlliance(element) : this.ajouteJoueur(element);
            }else{
                $(e.currentTarget).find(".o_libelleSurveillance").text(libelles[0]);
                estAlliance ? this.supprimeAlliance(element) : this.supprimeJoueur(element);
            }
            this.sauvegarder().actualiser();
        });
        return this;
    }
    /**
    * @private
    */
    _estSurveille(element)
    {
        return element instanceof Alliance ? this._alliances.hasOwnProperty(element.tag) : this._joueurs.hasOwnProperty(element.pseudo);
    }
}
