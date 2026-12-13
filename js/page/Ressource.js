/*
 * page/Ressource.js
 * Page Ressources.php : affectation des ouvrières et lanceur de chasses.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour la page /Ressource.php.
*
* @class PageRessource
* @constructor
*/
class PageRessource
{
    constructor(boiteComptePlus)
    {
        /**
        * Accés à la boite compte+
        */
        this._boiteComptePlus = boiteComptePlus;
        /**
        * Nombre de chasse restante
        */
        this._nbChasse = Utils.placesRestantes("chasse", $("#boite_tdc").text());
        /**
        * Armée du joueur pour envoyer des chasses
        */
        this._armee = new Armee();
        /**
        * Dernière simulation du lanceur (SimulationChasse.simuler), celle que le bouton Envoyer lance
        */
        this._simu = null;
        /**
        * Chasses en cours d'envoi : la simulation affichée ne bouge plus
        */
        this._lancement = false;
    }
    executer()
    {
        this._armee.getArmee().then((data) => {
            // la page va se recharger (affectation des ouvrières) : un lancement de chasses serait coupé en route
            if(this._rechargement) return;
            this._armee.chargeData(data);
            // Ajout du lanceur de chasse
            this.lanceur();
        });
        // Sauvegarde les chasses en cours et ajoute les boutons max recolte
        if(!Utils.comptePlus) this.plus();
        // Affectation automatique des ouvrières (tous comptes : le Compte+ n'a pas le ratio)
        this.affectation();
        // Bouton « Annuler toutes les chasses » si au moins une est en cours
        this.boutonAnnulerChasses();
        return this;
    }
    /**
    * Ajoute un bouton « Annuler toutes les chasses » dans la boîte des chasses en cours.
    * Les annulations sont faites l'une après l'autre, chacune avec le lien relu dans la réponse précédente
    * (le jeu peut renouveler le jeton de ses liens après chaque annulation).
    *
    * @private
    * @method boutonAnnulerChasses
    */
    boutonAnnulerChasses()
    {
        const chasses = $("#boite_tdc span[id^='chasse_']");
        if(!chasses.length) return this;
        $("#boite_tdc").append(`<div class="o_marginT15 centre"><button id="o_annulerChasses" class="o_button f_error" type="button">Annuler toutes les chasses (${chasses.length})</button></div>`);
        $("#o_annulerChasses").click(() => {
            if(!confirm(`Annuler les ${chasses.length} chasse(s) en cours ? Action irréversible.`)) return;
            $("#o_annulerChasses").prop("disabled", true).text("Annulation…");
            const ids = chasses.toArray().map((span) => span.id.replace("chasse_", "")),
                lienDans = (racine, id) => racine.find(`a[href*='annuler=${id}']`).filter((i, a) => new RegExp(`annuler=${id}(\\D|$)`).test($(a).attr("href"))).attr("href");
            ids.reduce((suite, id) => suite.then((html) => {
                const href = (html ? lienDans(Utils.parseHtml(html), id) : null) || lienDans($(document), id) || `Ressources.php?annuler=${id}`;
                return $.get(href);
            }), Promise.resolve(null)).then(() => {}, () => {
                sessionStorage.setItem(STOCKAGE.CHASSE_ANNULATION_ECHEC, "1");
            }).finally(() => location.replace(location.pathname));
        });
        if(sessionStorage.getItem(STOCKAGE.CHASSE_ANNULATION_ECHEC)){
            sessionStorage.removeItem(STOCKAGE.CHASSE_ANNULATION_ECHEC);
            $.toast({...TOAST_WARNING, text : "Au moins une chasse n'a pas pu être annulée."});
        }
        return this;
    }
    /**
    * Choix du mode d'affectation automatique des ouvrières sur la page, et application du mode enregistré.
    * En Compte+ le jeu propose déjà Matériaux / Nourriture : on y ajoute seulement le choix « Ratio ».
    *
    * @private
    * @method affectation
    */
    affectation()
    {
        if(!$("#ChangeRessource").length) return this;
        let affection = parseInt(monProfil.parametre["affectationRessource"].valeur) || 0,
            ratio = Math.min(100, Math.max(0, parseInt(monProfil.parametre["ratioRecolte"].valeur) || 0));
        const libelleRatio = (r) => `<input id="o_ratioRecoltePart" class="o_sliderValeur" type="text" value="${r}"/> % <img alt="nourriture" src="images/icone/icone_pomme.png" height="14" class="o_vAlign"/> nourriture, <span id="o_ratioRecolteReste" class="gras">${100 - r} %</span> <img alt="matériaux" src="images/icone/icone_bois.png" height="13" class="o_vAlign"/> matériaux`,
            majRatio = (r) => {
                $("#o_ratioRecoltePart").spinner("value", r);
                $("#o_ratioRecolteReste").text(`${100 - r} %`);
            },
            ligneRatio = `<tr id="o_ratioRecolte" style="display:none;">
                <td><span class="text"><img src="images/icone/favicon.gif" height="16"> Répartition : <span id="o_ratioRecolteValeur">${libelleRatio(ratio)}</span></span></td>
                <td><div id="o_ratioRecolteCurseur" class="slider"></div></td>
            </tr>`;
        if(Utils.comptePlus){
            // Compte+ : on ajoute « Ratio » dans le groupe de radios du jeu. Sa valeur est « rien », comme la croix :
            // le jeu enregistre « pas d'affectation automatique » et l'extension garde le mode Ratio de son côté.
            const natifCoche = $("input[name=choixOuvriere]:checked").val();
            $("input[name=choixOuvriere][value=rien]").closest("label").before(`<label title="Répartir les ouvrières entre nourriture et matériaux selon une part fixe, refaite à chaque consultation de la page (Outiiil)"><input type="radio" name="choixOuvriere" value="rien" id="o_ratioRadio"> Ratio</label> `);
            // inséré hors du formulaire du jeu, notre radio formerait un groupe à part : on le rattache au formulaire
            const formNatif = ($("input[name=choixOuvriere]").not("#o_ratioRadio")[0] || {}).form;
            if(formNatif){
                if(!formNatif.id) formNatif.id = "o_formRessource";
                $("#o_ratioRadio").attr("form", formNatif.id);
            }
            // si le serveur a enregistré autre chose que « rien », l'affectation native a été choisie depuis
            if(affection == 3 && natifCoche && natifCoche !== "rien"){
                affection = 0;
                monProfil.parametre["affectationRessource"].valeur = 0;
                monProfil.parametre["affectationRessource"].sauvegarde();
            }
            if(affection == 3) $("#o_ratioRadio").prop("checked", true);
            $("input[name=choixOuvriere]").closest("tr").after(ligneRatio);
        }else
            $("#ChangeRessource").parent().parent().before(`<tr>
                <td><span class="text"><img src="images/icone/favicon.gif" height="16"> Affectation des ouvrières lors de la consultation de la page : </span></td>
                <td class="o_nowrap"><label><input type="radio" name="o_choixOuvriere" value="nourriture" ${affection == 2 ? 'checked="checked"' : ''}><img alt="nourritures" src="images/icone/icone_pomme.png" height="18" title="Nourriture"></label>
                <label><input type="radio" name="o_choixOuvriere" value="materiaux" ${affection == 1 ? 'checked="checked"' : ''}> <img alt="materiaux" src="images/icone/icone_bois.png" height="17" title="Materiaux"></label>
                <label title="Répartir les ouvrières entre nourriture et matériaux selon une part fixe, conservée après une chasse ou un flood"><input type="radio" name="o_choixOuvriere" value="ratio" ${affection == 3 ? 'checked="checked"' : ''}> Ratio</label>
                <label><input type="radio" name="o_choixOuvriere" value="rien" ${affection == 0 ? 'checked="checked"' : ''}> <img alt="rien" src="images/croix.gif" height="23" title="Pas d'affectation automatique"></label>
            </td></tr>${ligneRatio}`);
        $("#o_ratioRecolte").toggle(affection == 3);
        $("#o_ratioRecoltePart").spinner({min : 0, max : 100, numberFormat : "i"});
        // un réglage du ratio n'est qu'un aperçu dans les champs du jeu, enregistré par le bouton du jeu
        const apercuRatio = (r) => {
            ratio = r;
            majRatio(ratio);
            const repartition = this.repartitionRatio(ratio);
            $("#RecolteMateriaux").val(repartition.materiaux);
            $("#RecolteNourriture").val(repartition.nourriture);
        };
        $("#ChangeRessource").on("click", () => {
            if(monProfil.parametre["affectationRessource"].valeur != 3) return;
            monProfil.parametre["ratioRecolte"].valeur = ratio;
            monProfil.parametre["ratioRecolte"].sauvegarde();
        });
        // glissement à la souris par pas de 10 ; le clavier sur la poignée garde la précision
        $("#o_ratioRecolteCurseur").slider({
            min : 0, max : 100, step : 1, value : ratio,
            slide : (e, ui) => {
                if(ui.value % 10 && !(e.originalEvent && e.originalEvent.type === "keydown")) return false;
                majRatio(ui.value);
            },
            change : (e, ui) => {if(e.originalEvent) apercuRatio(ui.value);}
        });
        $("#o_ratioRecoltePart").on("spinstop change", (e) => {
            const v = Math.min(100, Math.max(0, parseInt($(e.currentTarget).val()) || 0));
            $("#o_ratioRecolteCurseur").slider("value", v);
            apercuRatio(v);
        });
        if(Utils.comptePlus)
            // sur « click » : le jeu peut recharger la page au changement, le paramètre doit être écrit avant
            $("input[name=choixOuvriere]").on("click", (e) => {
                const actif = e.currentTarget.id === "o_ratioRadio";
                monProfil.parametre["affectationRessource"].valeur = actif ? 3 : 0;
                monProfil.parametre["affectationRessource"].sauvegarde();
                $("#o_ratioRecolte").toggle(actif);
                if(actif) this.affecterOuvrieres(3, ratio, true);
            });
        else
            $("input[name=o_choixOuvriere]").change(() => {
                const valeurs = {nourriture : 2, materiaux : 1, ratio : 3};
                monProfil.parametre["affectationRessource"].valeur = valeurs[$("input[name=o_choixOuvriere]:checked").val()] || 0;
                monProfil.parametre["affectationRessource"].sauvegarde();
                $("#o_ratioRecolte").toggle(monProfil.parametre["affectationRessource"].valeur == 3);
                if(monProfil.parametre["affectationRessource"].valeur == 3) apercuRatio(ratio);
                return false;
            });
        if(affection) this.affecterOuvrieres(affection, ratio);
        return this;
    }
    /**
    * Affecte les ouvrières selon le mode et soumet le formulaire du jeu si quelque chose change.
    * Matériaux / Nourriture complètent seulement les ouvrières inutilisées ; Ratio impose la répartition.
    *
    * @private
    * @param {Integer} mode 1 matériaux, 2 nourriture, 3 ratio
    * @param {Integer} ratio part en nourriture (%) pour le mode 3
    * @param {Boolean} forcer soumettre même si la répartition ne change pas
    */
    affecterOuvrieres(mode, ratio, forcer = false)
    {
        const CLE_TENTATIVE = "outiiil_affectationTentee",
            materiaux = numeral($("#RecolteMateriaux").val()).value() || 0,
            nourriture = numeral($("#RecolteNourriture").val()).value() || 0,
            affectables = Math.min(Utils.ouvrieres, Utils.terrain);
        let nouveauMateriaux = materiaux, nouvelleNourriture = nourriture;
        if(mode == 3){
            const repartition = this.repartitionRatio(ratio);
            nouvelleNourriture = repartition.nourriture;
            nouveauMateriaux = repartition.materiaux;
        }else if(materiaux + nourriture < affectables){
            if(mode == 1) nouveauMateriaux = affectables - nourriture;
            else if(mode == 2) nouvelleNourriture = affectables - materiaux;
        }
        if(nouveauMateriaux == materiaux && nouvelleNourriture == nourriture && !forcer){
            sessionStorage.removeItem(CLE_TENTATIVE);
            return this;
        }
        // la soumission recharge la page : si le jeu n'a pas appliqué la valeur, on ne retente pas (sinon boucle)
        if(sessionStorage.getItem(CLE_TENTATIVE)){
            sessionStorage.removeItem(CLE_TENTATIVE);
            $.toast({...TOAST_WARNING, text : "L'affectation automatique des ouvrières n'a pas été appliquée par le jeu."});
            return this;
        }
        sessionStorage.setItem(CLE_TENTATIVE, "1");
        this._rechargement = true;
        $("#RecolteMateriaux").val(nouveauMateriaux);
        $("#RecolteNourriture").val(nouvelleNourriture);
        $("#ChangeRessource").click();
        return this;
    }
    /**
    * Ouvrières en nourriture et en matériaux pour une part `ratio` (%) en nourriture.
    *
    * @private
    */
    repartitionRatio(ratio)
    {
        const affectables = Math.min(Utils.ouvrieres, Utils.terrain), nourriture = Math.round(affectables * ratio / 100);
        return {nourriture, materiaux : affectables - nourriture};
    }
    /**
    * Formulaire de lancement pour les chasses. Les calculs sont ceux de l'onglet « Simuler » de la boîte Chasse
    * (SimulationChasse, simulateur de Calystene 2.00.38) : pour les mêmes valeurs, le même plan.
    *
    * @private
    * @method lanceur
    */
    lanceur()
    {
        const jsn = this._armee.unite[0],
            ratios = RATIO_CHASSE.map((r, i) => `<option value='${r}' class='${SimulationChasse.classeRatio(r)}'${r == 9 ? " selected" : ""}>${r.toFixed(1)} → Rep10% : ${(REPLIQUE_CHASSE[i] >= 0.20 ? (100 * REPLIQUE_CHASSE[i]).toFixed(2) + "%" : "< 20%")}</option>`).join("");
        $("#boite_tdc").after(`<br/><div id='o_prepaChasse' class='boite_amelioration simulateur centre'><h2>Lanceur de Chasses</h2>
            <table id='o_lanceurChasse' class='o_maxWidth o_marginT15' cellspacing=0>
            <tr class='ligne_paire'><td>Terrain à l'arrivée</td><td><input value='${Utils.terrain}' size='21' id='o_chasseTDCDep' title="Fixe la difficulté des chasses : à modifier si votre TdC doit bouger pendant la chasse (flood…)"/></td><td></td></tr>
            <tr><td>Nombre de chasse</td><td><input value='0' size='21' id='o_chasseNbr'/></td><td><input id='o_chasseNbrAuto' type='checkbox' checked='checked' name='optionAuto'/><label for='o_chasseNbrAuto'>Auto</label></td></tr>
            <tr class='ligne_paire'><td>Terrain par chasse</td><td><input value='0' size='21' id='o_chasseTDCRep'/></td><td><input id='o_chasseTDCRepAuto' type='checkbox' checked='checked' name='optionAuto'/><label for='o_chasseTDCRepAuto'>Auto</label></td></tr>
            <tr><td>Difficulté</td><td><select id='o_chasseDiff' title='Ratio (Attaque de votre Armée) / (Difficulté de chasse) : détermine les pertes et taux de réplique de votre chasse...'>${ratios}</select></td><td></td></tr>
            <tr class='ligne_paire'><td>Garder des JSN</td><td><input value='0' size='21' id='o_chasseJSN'/></td><td>max : ${numeral(jsn).format()}</td></tr>
            <tr><td>Intervalle entre les chasses</td><td><select id='o_chasseInt' title='Intervalle entre les chasses'><option value='2' selected>2 secondes</option><option value='30'>30 secondes</option><option value='60'>1 minute</option><option value='120'>2 minutes</option></select></td><td></td></tr>
            <tr class='ligne_paire'><td colspan='3'><em>Basé sur le simulateur de chasse de <a href='http://alliancead2.free.fr' class='violet' target='_blank' rel='noopener'>Calystene</a> (rév. 2.00.38), comme la boîte Chasse</em></td></tr>
            </table>
            <br/><div id='o_simuChasse'><table id='o_simulationChasse' cellspacing=0 class='o_maxWidth'></table></div>
            <button class='o_button o_marginT15 f_success' type='button' id='o_chasseEnvoyer'>Envoyer</button>
            <p class='o_marginT0'><em class='small'>Veuillez rester sur cette page le temps du lancement !</em></p>
            <table id='o_recapChasse' cellspacing=0>
            <tr class='ligne_paire'><td colspan='3' class='gras'>Récapitulatif</td></tr>
            <tr><td>Chasse(s)</td><td>:</td><td id='o_chasseTotal'></td><td></td></tr>
            <tr class='ligne_paire'><td>Temps requis</td><td>:</td><td id='o_chasseTemps'></td></tr>
            <tr><td>Retour</td><td>:</td><td id='o_chasseRetour'></td></tr>
            <tr class='ligne_paire'><td>Rentabilité</td><td>:</td><td id='o_chasseRentabilite'></td></tr>
            <tr><td>Difficulté</td><td>:</td><td id='o_chasseRefDiff'></td></tr>
            <tr class='ligne_paire'><td>Perte estimé</td><td>:</td><td id='o_chassePerte'></td></tr>
            </table></div>`);
        $("#o_chasseTDCDep").spinner({min : 0, numberFormat : "i"});
        $("#o_chasseJSN").spinner({min : 0, max : jsn, numberFormat : "i"});
        $("#o_chasseTDCRep").spinner({min : 1, numberFormat : "i", disabled : true});
        $("#o_chasseNbr").spinner({min : 1, max : this._nbChasse, numberFormat : "i", disabled : true});
        $("#o_chasseDiff, #o_chasseInt").outerWidth($("#o_chasseTDCDep").parent().width() + 4);
        $("#o_chasseDiff, #o_chasseInt").outerHeight($("#o_chasseTDCDep").parent().height());
        $("#o_chasseDiff").css("color", SimulationChasse.classeRatio(parseFloat($("#o_chasseDiff").val())));
        // Completion des valeurs
        this.preparerChasse();
        // Event
        $("#o_chasseTDCDep, #o_chasseNbr, #o_chasseTDCRep, #o_chasseJSN").on("input spin", (e, ui) => {
            let nombre = ui ? ui.value : $(e.currentTarget).spinner("value");
            $(e.currentTarget).spinner("value", nombre);
            this.preparerChasse();
        });
        $("#o_chasseNbrAuto, #o_chasseTDCRepAuto").click((e) => {
            const champ = e.currentTarget.id === "o_chasseNbrAuto" ? "#o_chasseNbr" : "#o_chasseTDCRep";
            if(!$(e.currentTarget).is(':checked'))
                $(champ).spinner("enable");
            else{
                $(champ).spinner("disable");
                this.preparerChasse();
            }
        });
        $("#o_chasseDiff").change((e) => {
            $(e.currentTarget).css("color", SimulationChasse.classeRatio(parseFloat(e.currentTarget.value)));
            this.preparerChasse();
        });
        // Lancement des chasses
        $("#o_chasseEnvoyer").click((e) => {
            const s = this._simu;
            if(!s || !s.chasses.some((c) => c.unites.some((n) => n > 0)))
                $.toast({...TOAST_ERROR, text : "Vous n'avez pas d'armée à envoyer."});
            else if(this._nbChasse <= 0)
                $.toast({...TOAST_ERROR, text : "Aucune chasse possible : toutes vos places sont prises."});
            else{
                if(!confirm(`Lancer ${s.nombre} chasse(s) de ${numeral(s.terrain).format()} cm² ?`)) return false;
                this.envoyerChasses(s, $("#o_chasseInt").val() * 1000);
            }
            return false;
        });
        return this;
    }
    /**
    * Paramètres du simulateur d'après le formulaire : armée du joueur (moins les JSN gardées), ses niveaux,
    * son terrain actuel pour la durée et celui saisi pour la difficulté.
    *
    * @private
    * @method parametresChasse
    * @return {Object} paramètres de SimulationChasse.simuler
    */
    parametresChasse()
    {
        const unites = this._armee.unite.slice(),
            auto = (id) => $(id).is(":checked");
        unites[0] = Math.max(0, unites[0] - ($("#o_chasseJSN").spinner("value") || 0));
        return {
            unites,
            armes : monProfil.niveauRecherche[RECH.ARMES],
            bouclier : monProfil.niveauRecherche[RECH.BOUCLIER],
            tdcLancement : Utils.terrain,
            tdcArrivee : $("#o_chasseTDCDep").spinner("value") || 0,
            ratio : parseFloat($("#o_chasseDiff").val()),
            nombreMax : this._nbChasse,
            nombreFixe : auto("#o_chasseNbrAuto") ? 0 : ($("#o_chasseNbr").spinner("value") || 0),
            terrainFixe : auto("#o_chasseTDCRepAuto") ? 0 : ($("#o_chasseTDCRep").spinner("value") || 0)
        };
    }
    /**
    * Calcule les chasses en fonction des valeurs souhaitées par le joueur.
    *
    * @private
    * @method preparerChasse
    */
    preparerChasse()
    {
        // pendant un lancement, la répartition affichée est celle qui part
        if(this._lancement) return;
        const p = this.parametresChasse();
        if(!p.tdcArrivee) return;
        const s = SimulationChasse.simuler(p);
        this._simu = {...s, p};
        if(!p.nombreFixe) $("#o_chasseNbr").spinner("value", s.nombre);
        if(!p.terrainFixe) $("#o_chasseTDCRep").spinner("value", s.terrain);
        this.majSimulation(p.unites, s.chasses);
        this.majRecapitulatif(s);
    }
    /**
    * Affiche la répartition des unités pour les chasses.
    *
    * @private
    * @method majSimulation
    * @param {Array} unites armée envoyée (colonnes affichées)
    * @param {Array} chasses chasses de la simulation
    */
    majSimulation(unites, chasses)
    {
        const colonnes = ["JSN", "SN", "NE", "JS", "S", "C", "CE", "A", "AE", "SE", "Tk", "TkE", "Tu", "TuE"];
        let simulation = `<tr class='gras'><td>Chasse</td>${colonnes.map((nom, j) => unites[j] ? `<td>${nom}</td>` : "").join("")}</tr>`;
        chasses.forEach((c, i) => {
            simulation += `<tr><td>${(i + 1)}</td>${c.unites.map((n, j) => unites[j] ? "<td class='small' nowrap>" + (n ? numeral(n).format() : "") + "</td>" : "").join("")}</tr>`;
        });
        $("#o_simulationChasse").html(simulation);
        $("#o_simulationChasse tr:even").addClass("ligne_paire");
    }
    /**
    * Affiche le compte rendu de la simulation.
    *
    * @private
    * @method majRecapitulatif
    * @param {Object} s résultat de SimulationChasse.simuler
    */
    majRecapitulatif(s)
    {
        $("#o_chasseTotal").html(s.nombre + " x " + numeral(s.terrain).format() + " = <span class='green'>" + numeral(s.nombre * s.terrain).format() + "</span> cm²");
        let temps = SimulationChasse.duree(Utils.terrain, s.terrain, monProfil.niveauRecherche[RECH.VITESSE_CHASSE]);
        $("#o_chasseTemps").text(Utils.intToTime(temps));
        $("#o_chasseRetour").text(Utils.roundMinute(temps).format("D MMM YYYY à HH[h]mm"));
        $("#o_chasseRentabilite").text(numeral(Math.round(s.nombre * s.terrain / temps * 86400)).format() + " cm² / jour");
        $("#o_chasseRefDiff").text(s.ratio.toFixed(1) + " ~ " + RATIO_CHASSE[s.indexRef].toFixed(1));
        $("#o_chassePerte").text(numeral(Math.round(s.pertes.AVG)).format() + " JSN (max : " + numeral(Math.round(s.pertes.MAX)).format() + ")");
    }
    /**
    * Envoie les chasses de la simulation (SimulationChasse.envoyerChasses : une à la fois, jeton relu à chaque envoi,
    * arrêt au premier refus), affiche le résultat de chacune puis recharge la page.
    *
    * @private
    * @method envoyerChasses
    * @param {Object} s simulation à lancer
    * @param {Integer} intervalle millisecondes entre deux chasses (au moins 2000)
    * @return {Promise}
    */
    envoyerChasses(s, intervalle)
    {
        this._lancement = true;
        $("#o_chasseEnvoyer").prop("disabled", true);
        const ligne = (indice, ok, texte) => {
            const classe = ok ? "green" : "red";
            $("#o_simulationChasse tr:eq(" + (indice + 1) + ")").html(`<td class='${classe}'>${indice + 1}</td><td colspan='14' class='${classe}'>${texte}</td>`);
        };
        return SimulationChasse.envoyerChasses(s.terrain, s.chasses.map((c) => c.unites), {intervalle, surChasse : ligne})
            .then((lancees) => setTimeout(() => location.reload(), lancees == s.nombre ? 0 : 3000));
    }
    /**
    * Ajoute les boutons "max", sauvegarde la chasse en cours.
    *
    * @private
    * @method plus
    */
    plus()
    {
        // Ajout des boutons pour l'affectation max
        $("#RecolteNourriture").after("<a title='Affecter un maximum d’ouvrière à la nourriture' class='button_max' onclick='javascript:maxNourriture();' href='#max'><img class='o_vAlign' width='23' height='23' src='images/bouton/fleche_haut.gif'/></a>");
        $("#RecolteMateriaux").after("<a title='Affecter un maximum d’ouvrière aux matériaux' class='button_max' onclick='javascript:maxMateriaux();' href='#max'><img class='o_vAlign' width='23' height='23' src='images/bouton/fleche_haut.gif'/></a>");
        // Affichage du retour des chasses
        let listeChasse = new Array();
        $("span[id^=chasse_]").each((i, elt) => {
            listeChasse.push({quantite : numeral($(elt).parent().text().split("conquérir")[1].split("cm²")[0]).value(), exp : moment().add($(elt).parent().next().text().split("reste(")[1].split(",")[0], 's')});
            $(elt).parent().next().after("<span class='small'> Retour le " + Utils.roundMinute(Utils.secondesRestantes($(elt).parent().next())).format("D MMM YYYY à HH[h]mm") + "</span>");
        });
        // Sauvegarde de la chasse en cours
        if(listeChasse.length) this._boiteComptePlus.enregistrer("chasse", listeChasse, "quantite");
    }
}
