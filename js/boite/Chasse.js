/*
 * boite/Chasse.js
 * Boîte Chasse : analyse des rapports de chasse, simulateur, répartition par pertes et bestiaire.
 * Hraesvelg
 * Onglets « Simuler », « Par pertes » et « Bestiaire » adaptés de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Classe permettant d'analyser, simuler et lancer des chasses.
*
* @class BoiteChasse
* @constructor
* @extends Boite
*/
class BoiteChasse extends Boite
{
    constructor()
    {
        super("o_boiteChasse", "Outils pour Chasseur", `<div id='o_tabsChasse' class='o_tabs'><ul><li><a href='#o_tabsChasse1'>Analyser</a></li><li><a href='#o_tabsChasse3'>Simuler</a></li><li><a href='#o_tabsChasse4'>Par pertes</a></li><li><a href='#o_tabsChasse2'>Bestiaire</a></li></ul><div id='o_tabsChasse1'></div><div id='o_tabsChasse3'></div><div id='o_tabsChasse4'></div><div id='o_tabsChasse2'></div></div>`);
        /**
        * Ce que le joueur a vraiment (armée et places de chasse libres), chargé à la première ouverture
        * de « Simuler » ou « Par pertes » : sert à remplir l'armée et à autoriser un lancement.
        */
        this._reel = null;
        /**
        * Chargement en cours de l'état réel (une seule lecture à la fois)
        */
        this._chargement = null;
        /**
        * Dernière simulation de l'onglet « Simuler », pour la copie et le lancement
        */
        this._simu = null;
        /**
        * Simulation de l'option choisie dans l'onglet « Par pertes »
        */
        this._simuPertes = null;
        /**
        * Chasses en cours de lancement : les formulaires sont figés pendant ce temps
        */
        this._lancement = false;
        /**
        * Options de l'onglet « Par pertes », une par nombre de chasses, et celle choisie (à partir de 1)
        */
        this._optionsPertes = [];
        this._choixPertes = 0;
    }
    /**
    * Affiche la boite.
    *
    * @private
    * @method afficher
    */
    afficher()
    {
        if(super.afficher()){
            Boite.creerOnglets("#o_tabsChasse", {
                activate : (event, ui) => {
                    const panneau = ui.newPanel.attr("id");
                    if(panneau === "o_tabsChasse3" && !this._reel) this._chargerEtatReel().catch(() => {});
                    if(panneau === "o_tabsChasse4") (this._reel ? Promise.resolve() : this._chargerEtatReel()).then(() => this._actualiserPertes(), () => {});
                }
            });
            this.analyse().simuler().parPertes().bestiaire().event();
        }
    }
    /**
    * Formulaire pour analyser une ou plusieurs chasse(s).
    *
    * @private
    * @method analyse
    */
    analyse()
    {
        $("#o_tabsChasse1").append("<textarea id='o_rcChasse' class='o_maxWidth' placeholder='Colle un ou plusieurs rapports de chasse à la suite : chacun est analysé, et le bilan les additionne.'></textarea><p id='o_rcChasseErreur' class='reduce red' style='display:none;'></p><div class='o_marginT15'><table id='o_resultatChasse' class='o_maxWidth'></table></div>");
        $("#o_rcChasse").on("input", (e) => {
            // un rapport commence par ses troupes : on découpe là (une chasse ratée ne se termine pas par la nourriture ramenée)
            let morceaux = e.currentTarget.value.split(/(?=Troupes en attaque\s*:)/).filter((m) => /Troupes en attaque\s*:/.test(m)),
                bilan = new Chasse(""), lues = 0, lignes = [], illisibles = [];
            // on nettoie l'ancien affichage
            $("#o_resultatChasse").html("");
            morceaux.forEach((morceau, i) => {
                let chasse = new Chasse(morceau);
                // un rapport illisible n'empêche pas d'analyser les autres ; les lignes de chaque chasse portent son numéro
                if(chasse.analyse()){
                    lignes.push(...$(chasse.toHTMLBoite(false)).filter("tr").attr("data-chasse", lues).get());
                    bilan.ajoute(chasse);
                    lues++;
                }else
                    illisibles.push(i + 1);
            });
            $("#o_rcChasseErreur").toggle(illisibles.length > 0).text(illisibles.length == 1 ? `Le rapport n°${illisibles[0]} n'a pas pu être analysé, il est ignoré.` : `Les rapports n°${illisibles.join(", ")} n'ont pas pu être analysés, ils sont ignorés.`);
            if(lues){
                $("#o_resultatChasse").append("<tr class='gras'><td colspan='2'>Avant</td><td colspan='2'>Evolution</td><td colspan='2'>Résultat</td></tr>", lignes);
                this.afficherBilan(bilan, lues);
            }
        });
        return this;
    }
    /**
    * Ajoute le bilan des chasses analysées et la liste qui choisit la chasse affichée : chaque ligne de
    * #o_resultatChasse porte dans data-chasse le numéro de sa chasse, le bilan a le numéro « nombre ».
    *
    * @private
    * @method afficherBilan
    * @param {Object} bilan somme des chasses
    * @param {Integer} nombre nombre de chasses analysées
    */
    afficherBilan(bilan, nombre = 0)
    {
        let options = "";
        for(let i = 0 ; i < nombre ; i++)
            options += `<option value='${i}'>Chasse ${i + 1}</option>`;
        $("#o_resultatChasse").append($(bilan.toHTMLBoite(true)).filter("tr").attr("data-chasse", nombre), `<tr><td colspan='6'><select id='o_choixChasse' class='o_marginT15'>${options}<option value='${nombre}' selected>Bilan</option></select></td></tr>`);
        $("#o_choixChasse").change((e) => {
            const choix = e.currentTarget.value;
            $("#o_resultatChasse tr[data-chasse]").each((i, tr) => {$(tr).toggle(tr.getAttribute("data-chasse") === choix);});
        });
    }
    /**
    * Onglet « Simuler » : simulateur de chasse de Calystene 2.00.38 (cf. class/SimulationChasse.js),
    * alimenté par l'armée, les niveaux et le terrain que le joueur saisit.
    *
    * @private
    * @method simuler
    */
    simuler()
    {
        const niveau = (id, label, valeur) => `<tr><td><input id="${id}" value="${valeur || 0}" size="6"/></td><td class="left">${label}</td></tr>`,
            unites = NOM_UNITE.slice(1).map((nom, i) => `<tr><td><input name="o_scUnite${i}" value="0" size="12"/></td><td class="left">${nom}</td></tr>`).join(""),
            ratios = RATIO_CHASSE.map((r, i) => `<option value="${r}" class="${SimulationChasse.classeRatio(r)}"${i == 9 ? " selected" : ""}>${r.toFixed(1)}</option>`).join(""),
            terrain = Utils.terrain || 0;
        $("#o_tabsChasse3").append(`
            <table id="o_scForm" class="o_maxWidth">
                <tr><td valign="top">
                    <table id="o_scArmee">
                        <tr class="gras entete"><td><span id="o_scPlacement" class="cursor" title="Remplir avec votre armée, ou vider">${IMG_FLECHE} Armée ${IMG_FLECHE}</span></td><td></td></tr>
                        ${unites}
                        <tr><td id="o_scAttaque" class="right">0</td><td class="left">${IMG_ATT} Attaque avec Armes</td></tr>
                    </table>
                </td><td valign="top">
                    <table id="o_scNiveau">
                        <tr class="gras entete"><td colspan="2" id="o_scNiveauJoueur" class="cursor" title="Vos niveaux, ou 0">${IMG_FLECHE} Niveaux ${IMG_FLECHE}</td></tr>
                        ${niveau("o_scArmes", "Armes", monProfil.niveauRecherche[RECH.ARMES])}
                        ${niveau("o_scBouclier", "Bouclier thoracique", monProfil.niveauRecherche[RECH.BOUCLIER])}
                        ${niveau("o_scVitesse", "Vitesse de chasse", monProfil.niveauRecherche[RECH.VITESSE_CHASSE])}
                        <tr class="gras entete"><td colspan="2" class="cursor" id="o_scPonteJoueur" title="Ne sert qu'à convertir les pertes en temps de ponte">${IMG_FLECHE} Ponte (facultatif) ${IMG_FLECHE}</td></tr>
                        ${niveau("o_scCouveuse", "Couveuse", monProfil.niveauConstruction[CONSTR.COUVEUSE])}
                        ${niveau("o_scSolarium", "Solarium", monProfil.niveauConstruction[CONSTR.SOLARIUM])}
                        ${niveau("o_scPonte", "Technique de ponte", monProfil.niveauRecherche[RECH.PONTE])}
                        <tr class="gras entete"><td colspan="2">Chasse</td></tr>
                        <tr><td><input id="o_scTdcLancement" value="${terrain}" size="14" title="Fixe la durée des chasses"/></td><td class="left">TdC au lancement</td></tr>
                        <tr><td><input id="o_scTdcArrivee" value="${terrain}" size="14" title="Fixe la difficulté des chasses : à modifier si votre TdC doit bouger pendant la chasse (flood…)"/></td><td class="left">TdC à l'arrivée</td></tr>
                        <tr><td colspan="2"><select id="o_scRatio" class="o_maxWidth" title="Difficulté = attaque de votre armée / difficulté de la chasse. Plus elle est faible, plus la chasse est risquée.">${ratios}</select></td></tr>
                        <tr><td><input id="o_scNombre" value="1" size="14"/></td><td class="left">Nombre de chasses <input id="o_scNombreAuto" type="checkbox" checked/><label for="o_scNombreAuto">Auto</label></td></tr>
                        <tr><td><input id="o_scTdcChasse" value="1" size="14"/></td><td class="left">TdC par chasse <input id="o_scTdcChasseAuto" type="checkbox" checked/><label for="o_scTdcChasseAuto">Auto</label></td></tr>
                        <tr><td><input id="o_scRetour" value="" size="14" placeholder="JJ-MM-AAAA HH:mm" title="Calcule le TdC par chasse pour rentrer à cette heure, en partant maintenant"/></td><td class="left">Retour souhaité <button type="button" id="o_scRetourAppliquer" disabled>Appliquer</button></td></tr>
                        <tr><td colspan="2" id="o_scRetourInfo" class="left reduce"></td></tr>
                    </table>
                </td></tr>
            </table>
            <div id="o_scResultat"></div>
            <p class="reduce"><em>Basé sur le simulateur de chasse de <a href="http://alliancead2.free.fr" target="_blank" rel="noopener">Calystene</a> (rév. 2.00.38).</em></p>`);
        $("#o_scArmee input, #o_scTdcLancement, #o_scTdcArrivee").spinner({min : 0, numberFormat : "i"});
        $("#o_scNombre, #o_scTdcChasse").spinner({min : 1, numberFormat : "i", disabled : true});
        $("#o_scArmes, #o_scBouclier, #o_scVitesse, #o_scCouveuse, #o_scSolarium, #o_scPonte").spinner({min : 0, max : 50, numberFormat : "d2"});
        $("#o_scRetour").datetimepicker({...DATEPICKER_OPTION, dateFormat : "dd-mm-yy", timeFormat : "HH:mm", timeText : "Horaire", hourText : "Heure", minuteText : "Minute", minDate : 0});
        return this.evenementsSimulateur().actualiserSimulation();
    }
    /**
    * Événements de l'onglet « Simuler ».
    *
    * @private
    * @method evenementsSimulateur
    */
    evenementsSimulateur()
    {
        Boite.saisieNombre("#o_scForm input.ui-spinner-input", () => this.actualiserSimulation(), 0);
        $("#o_scRatio").change(() => this.actualiserSimulation());
        $("#o_scNombreAuto, #o_scTdcChasseAuto").click((e) => {
            const input = e.currentTarget.id === "o_scNombreAuto" ? "#o_scNombre" : "#o_scTdcChasse";
            $(input).spinner($(e.currentTarget).is(":checked") ? "disable" : "enable");
            this.actualiserSimulation();
        });
        $("#o_scPlacement").click(() => {
            (this._reel ? Promise.resolve() : this._chargerEtatReel()).then(() => this._placerArmee(), () => {});
            return false;
        });
        $("#o_scRetour").on("change", () => this._actualiserDateRetour());
        $("#o_scRetourAppliquer").click(() => {
            const terrain = $("#o_scRetour").data("tdc");
            if(!terrain) return false;
            $("#o_scTdcChasseAuto").prop("checked", false);
            $("#o_scTdcChasse").spinner("enable").spinner("value", terrain);
            this.actualiserSimulation();
            return false;
        });
        // bascule entre les niveaux du joueur et 0, comme le simulateur de combat
        const basculer = (ids, valeurs) => {
            Boite.basculerNiveaux(ids, valeurs);
            this.actualiserSimulation();
            return false;
        };
        $("#o_scNiveauJoueur").click(() => basculer(["#o_scArmes", "#o_scBouclier", "#o_scVitesse"], [RECH.ARMES, RECH.BOUCLIER, RECH.VITESSE_CHASSE].map((i) => monProfil.niveauRecherche[i])));
        $("#o_scPonteJoueur").click(() => basculer(["#o_scCouveuse", "#o_scSolarium", "#o_scPonte"], [monProfil.niveauConstruction[CONSTR.COUVEUSE], monProfil.niveauConstruction[CONSTR.SOLARIUM], monProfil.niveauRecherche[RECH.PONTE]]));
        $("#o_scResultat").on("click", "#o_scAutresTdcToggle", () => {
            $("#o_scAutresTdc").toggle();
            const fleche = $("#o_scAutresTdc").is(":visible") ? "▲" : "▼";
            $("#o_scAutresTdcToggle").text(`${fleche} Pertes selon le TdC à l'arrivée ${fleche}`);
        });
        $("#o_scResultat").on("click", "#o_scCopierDonnees", () => this._copierSimulation());
        $("#o_scResultat").on("click", "#o_scLancer", () => this._lancer(false));
        return this;
    }
    /**
    * Remplit l'armée avec celle du joueur, ou la vide si elle y est déjà.
    *
    * @private
    * @method _placerArmee
    */
    _placerArmee()
    {
        const actuelle = $("#o_scArmee input").map((i, elt) => $(elt).spinner("value") || 0).get(),
            armee = this._reel.armee.unite,
            mienne = armee.every((n, i) => n == actuelle[i]);
        this._setArmee(mienne ? new Array(NB_UNITES).fill(0) : armee);
    }
    /**
    * @private
    * @method _setArmee
    */
    _setArmee(unites)
    {
        $("#o_scArmee input").each((i, elt) => {$(elt).spinner("value", unites[i] || 0);});
        this.actualiserSimulation();
    }
    /**
    * Lit le formulaire, lance le simulateur et affiche le résultat.
    *
    * @private
    * @method actualiserSimulation
    */
    actualiserSimulation()
    {
        // un lancement est en cours sur la répartition affichée : on n'y touche pas
        if(this._lancement) return this;
        const val = (id) => $(id).spinner("value") || 0,
            unites = $("#o_scArmee input").map((i, elt) => $(elt).spinner("value") || 0).get(),
            autoNombre = $("#o_scNombreAuto").is(":checked"),
            autoTerrain = $("#o_scTdcChasseAuto").is(":checked"),
            vitesse = val("#o_scVitesse"),
            p = {
                unites : unites,
                armes : val("#o_scArmes"),
                bouclier : val("#o_scBouclier"),
                tdcLancement : val("#o_scTdcLancement"),
                tdcArrivee : val("#o_scTdcArrivee"),
                ratio : parseFloat($("#o_scRatio").val()),
                nombreMax : vitesse + 1
            };
        $("#o_scAttaque").text(numeral(Math.round(SimulationChasse.attaqueArmee(unites, p.armes))).format());
        this._actualiserDateRetour();
        // ce que donnerait chaque difficulté, dans la liste
        SimulationChasse.apercusRatios(p).forEach((a, i) => {
            let texte = `${RATIO_CHASSE[i].toFixed(1)} → Rép. 10 % : ${Math.round(REPLIQUE_CHASSE[i] * 100)} %`;
            if(a) texte += ` · Pertes moy. ${numeral(Math.round(a.pertes.AVG)).format()} JSN · ${a.nombre} × ${numeral(a.terrain).format()} cm²`;
            $(`#o_scRatio option:eq(${i})`).text(texte);
        });
        if(!unites.some((n) => n > 0) || !p.tdcArrivee){
            this._simu = null;
            $("#o_scResultat").html(`<p class="o_marginT15"><em>Renseignez une armée et votre TdC pour lancer la simulation.</em></p>`);
            return this;
        }
        const simu = SimulationChasse.simuler({...p, nombreFixe : autoNombre ? 0 : val("#o_scNombre"), terrainFixe : autoTerrain ? 0 : val("#o_scTdcChasse")});
        if(autoNombre) $("#o_scNombre").spinner("value", simu.nombre);
        if(autoTerrain) $("#o_scTdcChasse").spinner("value", simu.terrain);
        // la liste suit la difficulté de référence réellement atteinte
        $("#o_scRatio").val(String(RATIO_CHASSE[simu.indexRef])).css("color", SimulationChasse.classeRatio(RATIO_CHASSE[simu.indexRef]));
        const duree = SimulationChasse.duree(p.tdcLancement, simu.terrain, vitesse),
            niveauPonte = val("#o_scCouveuse") + val("#o_scSolarium") + val("#o_scPonte");
        this._simu = {...simu, p, vitesse, duree, niveauPonte, tableau : "#o_scRepartition"};
        $("#o_scResultat").html(this._htmlDetails() + this._htmlRepartition() + this._htmlAutresTdc() +
            `<div class="o_marginT15"><button type="button" id="o_scLancer" class="o_button f_success" disabled>Lancer les chasses</button>
            <button type="button" id="o_scCopierDonnees" class="o_button">Copier le résumé</button></div>
            <p id="o_scLancerInfo" class="reduce"></p>`);
        this._actualiserEtatLancement();
        return this;
    }
    /**
    * Récapitulatif et estimation des pertes de la dernière simulation.
    *
    * @private
    * @method _htmlDetails
    */
    _htmlDetails()
    {
        const s = this._simu,
            total = s.nombre * s.terrain,
            retour = Utils.roundMinute(s.duree).format("dddd D MMM YYYY [à] HH[h]mm"),
            tempsPonte = (pertes) => Math.round(pertes * TEMPS_UNITE[1] * Math.pow(0.9, s.niveauPonte)),
            lignePertes = (label, f) => `<tr><td class="left">${label}</td>${["MIN", "AVG", "MAX"].map((k) => `<td class="right${k === "AVG" ? " gras" : ""}">${f(s.pertes[k])}</td>`).join("")}</tr>`;
        return `
            <hr class="o_scSepar"/>
            <table id="o_scDetails" class="o_maxWidth o_marginT15" cellspacing="0">
                <tr><td class="left">TdC total chassé</td><td class="right green">${numeral(total).format()} cm²</td><td class="left">Découpage</td><td class="right">${s.nombre} × ${numeral(s.terrain).format()} cm²</td></tr>
                <tr><td class="left">Durée</td><td class="right">${Utils.intToTime(s.duree)}</td><td class="left">Retour</td><td class="right">${retour.charAt(0).toUpperCase() + retour.slice(1)}</td></tr>
                <tr><td class="left">Rentabilité</td><td class="right">${s.duree ? numeral(Math.round(total / s.duree * 86400)).format() : "-"} cm² / jour</td><td class="left">Nourriture récoltée</td><td class="right">${numeral(Math.round(s.difficulte * 0.8)).format()}</td></tr>
                <tr><td class="left">Ratio réel</td><td class="right">${numeral(s.ratio).format("0.00")}</td><td class="left" title="La difficulté de la liste juste en dessous du ratio réel : c'est elle qui sert aux estimations de pertes">Difficulté de référence</td><td class="right ${SimulationChasse.classeRatio(RATIO_CHASSE[s.indexRef])}">${RATIO_CHASSE[s.indexRef].toFixed(1)}</td></tr>
                <tr><td class="left">Difficulté de la chasse</td><td class="right">${numeral(Math.round(s.difficulte)).format()}</td><td class="left">Réplique à 10 %</td><td class="right">${Math.round(REPLIQUE_CHASSE[s.indexRef] * 100)} %</td></tr>
            </table>
            <div class="centre gras o_marginT15">Estimation des pertes</div>
            <table id="o_scPertes" class="o_maxWidth" cellspacing="0">
                <thead><tr><th></th><th class="right">Min</th><th class="right">Moyenne</th><th class="right">Max</th></tr></thead>
                <tbody>
                    ${lignePertes("JSN tuées", (l) => numeral(Math.round(l)).format())}
                    ${lignePertes("Temps de ponte", (l) => Utils.intToTime(tempsPonte(l)))}
                    ${lignePertes("Part de la durée de chasse", (l) => s.duree ? numeral(tempsPonte(l) / s.duree * 100).format("0.00") + " %" : "-")}
                    <tr class="reduce"><td colspan="4"><em>Pertes en JSN, Bouclier compris, d'après les tables du simulateur de Calystene.</em></td></tr>
                </tbody>
            </table>`;
    }
    /**
    * Tableau de répartition des unités par chasse.
    *
    * @private
    * @method _htmlTableauRepartition
    * @param {Object} s simulation
    * @param {String} id id du tableau
    * @param {Boolean} complet avec difficulté, attaque et ratio
    */
    _htmlTableauRepartition(s, id, complet)
    {
        const utilisees = s.p.unites.map((n) => n > 0),
            somme = (f) => s.chasses.reduce((acc, c) => acc + f(c), 0),
            fmt = (n) => numeral(Math.round(n)).format(),
            entete = NOM_RAC_UNITE.slice(1).map((nom, u) => utilisees[u] ? `<th class="right">${nom}</th>` : "").join(""),
            lignes = s.chasses.map((c, i) => `<tr><td>${i + 1}</td>${c.unites.map((n, u) => utilisees[u] ? `<td class="right">${n ? fmt(n) : ""}</td>` : "").join("")}<td class="right">${fmt(c.pertes.AVG)}</td><td class="right">${fmt(c.pertes.MAX)}</td>${complet ? `<td class="right">${fmt(c.difficulte)}</td><td class="right">${fmt(c.att)}</td><td class="right">${numeral(c.ratio).format("0.00")}</td>` : ""}</tr>`).join(""),
            attTotale = somme((c) => c.att),
            total = complet ? `<tr class="gras"><td>Total</td>${utilisees.map((u, i) => u ? `<td class="right">${fmt(somme((c) => c.unites[i]))}</td>` : "").join("")}<td class="right">${fmt(s.pertes.AVG)}</td><td class="right">${fmt(s.pertes.MAX)}</td><td class="right">${fmt(s.difficulte)}</td><td class="right">${fmt(attTotale)}</td><td class="right">${numeral(attTotale / s.difficulte).format("0.00")}</td></tr>` : "";
        return `
            <div class="centre gras o_marginT15">Répartition des unités</div>
            <div class="o_scDefile">
            <table id="${id}" class="o_maxWidth" cellspacing="0">
                <thead><tr><th>N°</th>${entete}<th class="right">Pertes moy.</th><th class="right">Pertes max</th>${complet ? `<th class="right">Difficulté</th><th class="right">Attaque</th><th class="right">Ratio</th>` : ""}</tr></thead>
                <tbody>${lignes}${total}</tbody>
            </table>
            </div>`;
    }
    /**
    * Répartition des unités par chasse de la dernière simulation.
    *
    * @private
    * @method _htmlRepartition
    */
    _htmlRepartition()
    {
        return this._htmlTableauRepartition(this._simu, "o_scRepartition", true);
    }
    /**
    * Pertes de la dernière simulation si le TdC à l'arrivée des chasses diffère de celui prévu.
    *
    * @private
    * @method _htmlAutresTdc
    */
    _htmlAutresTdc()
    {
        const s = this._simu,
            fmt = (n) => numeral(Math.round(n)).format(),
            lignes = [s.p.tdcArrivee, 1000000, 5000000, 10000000, 15000000, 20000000, 30000000, 40000000, 50000000, 75000000, 100000000].map((tdc, i) => {
                const a = SimulationChasse.pertesAutreTdc(s.attArmee, s.p.tdcArrivee, tdc, s.terrain, s.nombre, s.indexRef, s.p.bouclier),
                    v = s.pertes.AVG > 0 ? (a.AVG - s.pertes.AVG) / s.pertes.AVG * 100 : 0,
                    cls = v > 0.5 ? "red" : v < -0.5 ? "green" : "";
                return `<tr${i ? "" : ' class="gras"'}><td class="left">${fmt(tdc)} cm²${i ? "" : ' <span class="small">(prévu)</span>'}</td><td class="right">${fmt(a.MIN)}</td><td class="right">${fmt(a.AVG)}</td><td class="right">${fmt(a.MAX)}</td><td class="right">${i ? `<span class="${cls}">${v >= 0 ? "+" : ""}${v.toFixed(1)} %</span>` : "-"}</td><td class="right">${numeral(a.ratio).format("0.00")}</td></tr>`;
            }).join("");
        return `
            <div class="o_marginT15"><a id="o_scAutresTdcToggle" class="cursor souligne">▼ Pertes selon le TdC à l'arrivée ▼</a></div>
            <table id="o_scAutresTdc" class="o_maxWidth o_marginT15" cellspacing="0" style="display:none">
                <thead><tr><th class="left">TdC à l'arrivée</th><th class="right">Pertes min</th><th class="right">Pertes moy.</th><th class="right">Pertes max</th><th class="right">Variation moy.</th><th class="right">Ratio</th></tr></thead>
                <tbody>${lignes}
                    <tr class="reduce"><td colspan="6"><em>Les armées restent celles de la répartition : ce sont les premières chasses qui souffrent le plus d'une hausse du TdC.</em></td></tr>
                </tbody>
            </table>`;
    }
    /**
    * Copie un résumé texte de la dernière simulation (gras BBCode pour le forum), comme la 2.00.38 de Calystene.
    *
    * @private
    * @method _copierSimulation
    */
    _copierSimulation()
    {
        const s = this._simu;
        if(!s) return;
        const fmt = (n) => numeral(Math.round(n)).format(),
            retour = Utils.roundMinute(s.duree).format("dddd D MMM YYYY [à] HH[h]mm"),
            texte = `TdC total chassé : ${fmt(s.nombre * s.terrain)} cm² (${s.nombre} × ${fmt(s.terrain)} cm²)\n` +
                `Durée : ${Utils.intToTime(s.duree)}, retour ${retour}\n` +
                `Rentabilité : ${s.duree ? fmt(s.nombre * s.terrain / s.duree * 86400) : "-"} cm² / jour\n\n` +
                `TdC au lancement : ${fmt(s.p.tdcLancement)} cm²\nTdC à l'arrivée : ${fmt(s.p.tdcArrivee)} cm²\n\n` +
                `Ratio réel : ${numeral(s.ratio).format("0.00")} (référence ${RATIO_CHASSE[s.indexRef].toFixed(1)})\n` +
                `Difficulté : ${fmt(s.difficulte)}, nourriture récoltée : ${fmt(s.difficulte * 0.8)}\n\n` +
                `Estimation des pertes min / [b] moy [/b] / max : ${fmt(s.pertes.MIN)} / [b] ${fmt(s.pertes.AVG)} [/b] / ${fmt(s.pertes.MAX)} JSN\n`;
        copierTexte(texte).then(() => $.toast({...TOAST_SUCCESS, text : "Résumé copié."}), () => $.toast({...TOAST_ERROR, text : "La copie a échoué."}));
    }
    /**
    * Récupère ce que le joueur a vraiment : l'armée (Armee.php, une lecture) et les places de chasse libres
    * (Vitesse de chasse + 1, moins les chasses en cours : lues sur la page si on est sur Ressources.php,
    * sinon une lecture de Ressources.php). Les deux lectures se suivent, jamais en parallèle.
    *
    * @private
    * @method _chargerEtatReel
    * @return {Promise}
    */
    _chargerEtatReel()
    {
        if(this._chargement) return this._chargement;
        const armee = new Armee(),
            places = (racine) => Utils.placesRestantes("chasse", racine.find("#boite_tdc").text());
        this._chargement = Promise.resolve(armee.getArmee()).then((htmlArmee) => {
            armee.chargeData(htmlArmee);
            if(location.pathname === "/Ressources.php") return places($(document));
            return Promise.resolve($.ajax({url : location.origin + "/Ressources.php"})).then((html) => places(Utils.parseHtml(html)));
        }).then((libres) => {
            this._reel = {armee, places : libres};
            this._actualiserEtatLancement();
        }).catch((e) => {
            $.toast({...TOAST_ERROR, text : "Impossible de lire votre armée ou vos chasses en cours."});
            throw e;
        }).finally(() => {this._chargement = null;});
        return this._chargement;
    }
    /**
    * Terrain par chasse qui fait rentrer les chasses à l'heure demandée si elles partent maintenant.
    *
    * @private
    * @method _actualiserDateRetour
    */
    _actualiserDateRetour()
    {
        const brut = String($("#o_scRetour").val() || ""),
            vitesse = $("#o_scVitesse").spinner("value") || 0,
            tdcLancement = $("#o_scTdcLancement").spinner("value") || 0,
            afficher = (html, terrain = 0) => {
                $("#o_scRetour").data("tdc", terrain);
                $("#o_scRetourInfo").html(html);
                $("#o_scRetourAppliquer").prop("disabled", !terrain);
            };
        if(!brut) return afficher("");
        const cible = moment(brut, "DD-MM-YYYY HH:mm", true);
        if(!cible.isValid()) return afficher("<span class='red'>Date non valide.</span>");
        const terrain = SimulationChasse.terrainPourRetour(cible.diff(moment(), "s"), tdcLancement, vitesse);
        if(terrain < 1){
            // même une chasse de 1 cm² dure le temps du TdC de lancement
            const auPlusTot = moment().add(Math.ceil((tdcLancement + 1) * Math.pow(0.9, vitesse)), "s");
            return afficher(`<span class='red'>Pas de retour possible avant le ${auPlusTot.format("DD/MM [à] HH[h]mm")}.</span>`);
        }
        afficher(`→ TdC par chasse : <span class='gras'>${numeral(terrain).format()} cm²</span>`, terrain);
    }
    /**
    * Ce qui empêche de lancer la simulation affichée telle quelle : l'armée et les niveaux saisis doivent être ceux
    * du joueur, et les chasses doivent tenir dans les places libres. Le TdC à l'arrivée reste libre (prévoir un flood).
    *
    * @private
    * @method _blocagesLancement
    * @return {Array} raisons, vide si le lancement est possible
    */
    _blocagesLancement(s)
    {
        const r = this._reel, fmt = (n) => numeral(n).format(), raisons = [];
        if(!r) return ["Chargement de votre armée…"];
        s.p.unites.forEach((n, u) => {
            if(n > r.armee.unite[u]) raisons.push(`${NOM_UNITES[u + 1]} : ${fmt(n)} saisies, vous en avez ${fmt(r.armee.unite[u])}.`);
        });
        [["Armes", s.p.armes, monProfil.niveauRecherche[RECH.ARMES]], ["Bouclier thoracique", s.p.bouclier, monProfil.niveauRecherche[RECH.BOUCLIER]], ["Vitesse de chasse", s.vitesse, monProfil.niveauRecherche[RECH.VITESSE_CHASSE]]].forEach(([nom, saisi, mien]) => {
            if(saisi != mien) raisons.push(`${nom} : niveau ${saisi} saisi, le vôtre est ${mien}.`);
        });
        if(s.p.tdcLancement != Utils.terrain) raisons.push(`TdC au lancement : ${fmt(s.p.tdcLancement)} saisi, votre terrain est de ${fmt(Utils.terrain)}.`);
        if(r.places <= 0) raisons.push("Aucune chasse possible : toutes vos places sont prises.");
        else if(s.nombre > r.places) raisons.push(`Il ne vous reste que ${r.places} chasse${r.places > 1 ? "s" : ""} possible${r.places > 1 ? "s" : ""}.`);
        return raisons;
    }
    /**
    * Active le bouton de lancement de l'onglet « Simuler », ou liste ce qui l'empêche.
    *
    * @private
    * @method _actualiserEtatLancement
    */
    _actualiserEtatLancement()
    {
        if(!this._simu || this._lancement) return;
        const raisons = this._blocagesLancement(this._simu);
        $("#o_scLancer").prop("disabled", raisons.length > 0);
        $("#o_scLancerInfo").html(raisons.length ? `<span class="red">${raisons.map((r) => Utils.echapper(r)).join("<br/>")}</span>` : "<em>Une chasse part toutes les 2 secondes : restez sur la page pendant le lancement.</em>");
    }
    /**
    * Onglet « Par pertes » : les chasses sont réglées sur les pertes que le joueur accepte, en moyenne ou au pire,
    * plutôt que sur une difficulté. Toujours avec son armée, ses niveaux et son terrain : c'est un lanceur.
    *
    * @private
    * @method parPertes
    */
    parPertes()
    {
        let pertes = 1000;
        try{
            pertes = parseInt(localStorage.getItem(STOCKAGE.CHASSE_PERTES)) || pertes;
        }catch(e){}
        $("#o_tabsChasse4").append(`
            <table id="o_spForm" class="o_maxWidth">
                <tr><td class="left">Pertes acceptées</td><td class="left"><input id="o_spPertes" value="${pertes}" size="12"/> JSN</td></tr>
                <tr><td class="left">Calculées</td><td class="left"><select id="o_spCritere" title="En moyenne : les pertes tournent autour de ce nombre, parfois plus. Au pire : elles ne le dépassent pas, même avec une mauvaise réplique."><option value="AVG">en moyenne</option><option value="MAX">au pire</option></select></td></tr>
                <tr><td class="left">TdC à l'arrivée</td><td class="left"><input id="o_spTdcArrivee" value="${Utils.terrain || 0}" size="12" title="À modifier si votre TdC doit bouger pendant la chasse (flood…)"/></td></tr>
            </table>
            <div id="o_spResultat"></div>`);
        $("#o_spPertes, #o_spTdcArrivee").spinner({min : 0, numberFormat : "i"});
        Boite.saisieNombre("#o_spPertes, #o_spTdcArrivee", () => {
            this._choixPertes = 0;
            this._actualiserPertes();
        }, 0);
        $("#o_spCritere").change(() => {
            this._choixPertes = 0;
            this._actualiserPertes();
        });
        $("#o_spResultat").on("change", "input[name='o_spChoix']", (e) => {
            this._choixPertes = parseInt(e.currentTarget.value);
            this._actualiserPertes();
        });
        $("#o_spResultat").on("click", "#o_spLancer", () => this._lancer(true));
        return this;
    }
    /**
    * Recalcule les options de l'onglet « Par pertes » et la répartition de celle choisie.
    *
    * @private
    * @method _actualiserPertes
    */
    _actualiserPertes()
    {
        if(this._lancement) return;
        const r = this._reel, pertesMax = $("#o_spPertes").spinner("value") || 0;
        try{
            localStorage.setItem(STOCKAGE.CHASSE_PERTES, pertesMax);
        }catch(e){}
        this._simuPertes = null;
        if(!r) return $("#o_spResultat").html(`<p><em>Chargement de votre armée…</em></p>`);
        if(r.places <= 0) return $("#o_spResultat").html(`<p class="red">Aucune chasse possible : toutes vos places sont prises.</p>`);
        const calcul = this._calculerOptionsPertes(r, pertesMax);
        if(!calcul) return $("#o_spResultat").html(`<p class="red">Aucune chasse ne tient dans ces pertes${r.armee.getSommeUnite() ? "" : " : votre armée est vide"}.</p>`);
        const choix = this._optionsPertes[this._choixPertes - 1],
            simu = SimulationChasse.simuler({...calcul.p, ratio : RATIO_CHASSE[0], nombreFixe : choix.nombre, terrainFixe : choix.terrain});
        this._simuPertes = {...simu, p : calcul.p, vitesse : calcul.p.vitesse, tableau : "#o_spRepartition"};
        $("#o_spResultat").html(`
            <div class="centre gras o_marginT15">Chasses possibles</div>
            <table id="o_spOptions" class="o_maxWidth" cellspacing="0">
                <thead><tr><th></th><th class="right">Chasses</th><th class="right">TdC total</th><th class="right">Durée</th><th class="right">Pertes moy.</th><th class="right">Pertes max</th><th class="right">Ratio</th><th class="right">cm² / jour</th></tr></thead>
                <tbody>${this._optionsPertes.map((o, i) => this._htmlOptionPertes(o, i, calcul)).join("")}
                    <tr class="reduce"><td colspan="8"><em>En gras la plus rentable. Choisie : ratio ${numeral(choix.ratio).format("0.00")}, réplique à 10 % : ${Math.round(REPLIQUE_CHASSE[choix.indexRef] * 100)} %. Pertes en JSN, Bouclier compris, d'après les tables du simulateur de Calystene.</em></td></tr>
                </tbody>
            </table>
            ${this._htmlTableauRepartition(this._simuPertes, "o_spRepartition", false)}
            <div class="o_marginT15"><button type="button" id="o_spLancer" class="o_button f_success">Lancer les chasses</button></div>
            <p id="o_spLancerInfo" class="reduce"><em>Une chasse part toutes les 2 secondes : restez sur la page pendant le lancement.</em></p>`);
    }
    /**
    * Calcule les options de l'onglet « Par pertes » (this._optionsPertes) avec l'armée, les niveaux et le terrain
    * du joueur, et garde le choix du joueur s'il existe encore (sinon la plus rentable).
    *
    * @private
    * @method _calculerOptionsPertes
    * @param {Object} r état réel du joueur
    * @param {Integer} pertesMax pertes acceptées
    * @return {Object|null} {p, meilleure, ratioLanceur, lanceur}, null si aucune chasse ne tient dans ces pertes
    */
    _calculerOptionsPertes(r, pertesMax)
    {
        const p = {
            unites : r.armee.unite,
            armes : monProfil.niveauRecherche[RECH.ARMES],
            bouclier : monProfil.niveauRecherche[RECH.BOUCLIER],
            vitesse : monProfil.niveauRecherche[RECH.VITESSE_CHASSE],
            tdcLancement : Utils.terrain,
            tdcArrivee : $("#o_spTdcArrivee").spinner("value") || 0,
            nombreMax : r.places,
            pertesMax,
            critere : $("#o_spCritere").val()
        };
        this._optionsPertes = SimulationChasse.parPertes(p);
        if(!this._optionsPertes.length) return null;
        const meilleure = this._optionsPertes.reduce((m, o, i, t) => o.rentabilite > t[m].rentabilite ? i : m, 0);
        if(!this._choixPertes || !this._optionsPertes[this._choixPertes - 1]) this._choixPertes = meilleure + 1;
        // la ligne que proposerait le lanceur de la page Ressources à la même difficulté : il ne descend jamais sous un quart du TdC par chasse
        const ratioLanceur = RATIO_CHASSE[this._optionsPertes[meilleure].indexRef];
        return {p, meilleure, ratioLanceur, lanceur : SimulationChasse.nombreLanceur(ratioLanceur, p)};
    }
    /**
    * Ligne d'une option de l'onglet « Par pertes ».
    *
    * @private
    * @method _htmlOptionPertes
    * @param {Object} o option
    * @param {Integer} i indice de l'option
    * @param {Object} calcul résultat de _calculerOptionsPertes
    */
    _htmlOptionPertes(o, i, calcul)
    {
        const fmt = (n) => numeral(Math.round(n)).format(),
            lanceur = o.nombre == calcul.lanceur && RATIO_CHASSE[o.indexRef] == calcul.ratioLanceur ? `<span class="reduce" title="Ce que propose le lanceur de la page Ressources à la difficulté ${calcul.ratioLanceur.toFixed(1)} : il ne descend jamais sous un quart de votre TdC par chasse">lanceur</span> ` : "";
        return `<tr${i == calcul.meilleure ? ' class="gras"' : ""}><td><input type="radio" name="o_spChoix" value="${i + 1}"${i + 1 == this._choixPertes ? " checked" : ""}/></td>` +
            `<td class="right">${lanceur}${o.nombre} × ${fmt(o.terrain)}</td><td class="right green">${fmt(o.nombre * o.terrain)}</td><td class="right">${Utils.intToTime(o.duree)}</td>` +
            `<td class="right">${fmt(o.pertes.AVG)}</td><td class="right">${fmt(o.pertes.MAX)}</td>` +
            `<td class="right ${SimulationChasse.classeRatio(RATIO_CHASSE[o.indexRef])}" title="Réplique à 10 % : ${Math.round(REPLIQUE_CHASSE[o.indexRef] * 100)} %">${numeral(o.ratio).format("0.00")}</td><td class="right">${fmt(o.rentabilite)}</td></tr>`;
    }
    /**
    * Lance les chasses de l'onglet « Simuler » (pertes = false) ou « Par pertes » (pertes = true).
    * État réel relu juste avant, confirmation, puis envoi par SimulationChasse.envoyerChasses (une chasse à la fois,
    * 2 secondes entre deux, jeton relu dans chaque réponse, arrêt à la première chasse refusée).
    *
    * @private
    * @method _lancer
    * @param {Boolean} pertes
    */
    async _lancer(pertes)
    {
        if(this._lancement) return;
        const prefixe = pertes ? "#o_sp" : "#o_sc";
        $(`${prefixe}Lancer`).prop("disabled", true);
        // l'armée a pu bouger depuis l'ouverture de la boite : on la relit avant de vérifier
        try{
            await this._chargerEtatReel();
        }catch(e){
            $(`${prefixe}Lancer`).prop("disabled", false);
            return;
        }
        if(pertes) this._actualiserPertes();
        else this.actualiserSimulation();
        const s = pertes ? this._simuPertes : this._simu;
        if(!s) return;
        const raisons = this._blocagesLancement(s);
        if(raisons.length){
            $(`${prefixe}LancerInfo`).html(`<span class="red">${raisons.map((r) => Utils.echapper(r)).join("<br/>")}</span>`);
            return;
        }
        if(!confirm(`Lancer ${s.nombre} chasse${s.nombre > 1 ? "s" : ""} de ${numeral(s.terrain).format()} cm² ?\nUne chasse part toutes les 2 secondes ; le lancement s'arrête à la première chasse refusée.`)){
            $(`${prefixe}Lancer`).prop("disabled", false);
            return;
        }
        this._lancement = true;
        $(`${prefixe}Lancer`).prop("disabled", true);
        $("#o_scForm, #o_spForm, #o_spOptions").css({opacity : 0.6, "pointer-events" : "none"});
        $(`${prefixe}LancerInfo`).html("<em>Lancement en cours, restez sur la page…</em>");
        const marquer = (i, ok) => $(`${s.tableau} tbody tr:eq(${i})`).addClass(ok ? "green" : "red").find("td:first").text(`${ok ? "✓" : "✗"} ${i + 1}`),
            lancees = await SimulationChasse.envoyerChasses(s.terrain, s.chasses.slice(0, s.nombre).map((c) => c.unites), {surChasse : marquer});
        this._finLancement(lancees, s.nombre);
    }
    /**
    * Fin d'un lancement : bilan, puis relecture de ce que le joueur a, puisque l'armée est partie.
    * Sur Ressources.php c'est la page qui est rechargée.
    *
    * @private
    * @method _finLancement
    */
    _finLancement(lancees, nombre)
    {
        if(lancees == nombre)
            $.toast({...TOAST_SUCCESS, text : `${nombre} chasse${nombre > 1 ? "s lancées" : " lancée"}.`});
        else
            $.toast({...TOAST_ERROR, hideAfter : 8000, text : `${lancees} chasse${lancees > 1 ? "s lancées" : " lancée"} sur ${nombre} : le jeu a refusé la suivante, lancement arrêté.`});
        if(location.pathname === "/Ressources.php") return location.reload();
        this._lancement = false;
        $("#o_scForm, #o_spForm, #o_spOptions").css({opacity : "", "pointer-events" : ""});
        this._chargerEtatReel().then(() => this._actualiserPertes(), () => {});
    }
    /**
    * Onglet « Bestiaire » : les 17 espèces de faune avec image et stats (js/data/faune.js).
    *
    * @private
    * @method bestiaire
    */
    bestiaire()
    {
        const lignes = FAUNE.map((f) => `<tr><td><img src="${chrome.runtime.getURL("images/faune/" + f.slug + ".png")}" height="32" alt="${f.nom}"/></td><td class="left">${f.nom}</td><td class="right">${numeral(f.fdf).format()}</td><td class="right">${numeral(f.vie).format()}</td><td class="right">${numeral(f.diff).format("0,0.[00]")}</td></tr>`).join("");
        $("#o_tabsChasse2").append(`
            <table id="o_bestiaireTable" class="o_maxWidth centre" cellspacing="0">
                <thead><tr><th></th><th class="left">Espèce</th><th class="right">FdF</th><th class="right">Vie</th><th class="right">Difficulté</th></tr></thead>
                <tbody>${lignes}</tbody>
                <tfoot><tr><td colspan="5" class="reduce"><em>Stats issues du <a href="http://alliancead2.free.fr/Bestiaire.html" target="_blank" rel="noopener">Bestiaire</a> de Calystène (2017).</em></td></tr></tfoot>
            </table>`);
        return this;
    }
}
