/*
 * boite/Combat.js
 * Boîte Combat : analyse de rapport et de sonde, simulateur, et création des onglets Multi-flood et Temps de trajet.
 * Hraesvelg
 * Analyse de sonde : adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Classe permettant d'analyser et de simuler des attaques ; crée aussi les onglets Multi-flood
* (OngletMultiFlood) et Temps de trajet (OngletTrajet).
*
* @class BoiteCombat
* @constructor
* @extends Boite
*/
class BoiteCombat extends Boite
{
    constructor()
    {
        super("o_boiteCombat", "Outils d'Attaque", `<div id='o_tabsCombat' class='o_tabs'><ul><li><a href='#o_tabsCombat1'>Analyser</a></li><li><a href='#o_tabsCombat2'>Simuler</a></li><li><a href='#o_tabsCombat3'>Multi-flood</a></li><li><a href='#o_tabsCombat4'>Temps de trajet</a></li></ul><div id='o_tabsCombat1'></div><div id='o_tabsCombat2'></div><div id='o_tabsCombat3'></div><div id='o_tabsCombat4'></div></div>`);
        /**
        * Armée du joueur, lue sur Armee.php au premier placement (cf. _chargerArmee)
        */
        this._armee = null;
        this._chargementArmee = null;
        /**
        * Dernier combat simulé : armées avant et après, pour la bascule « Avant combat / Après combat »
        */
        this._dernierCombat = null;
        /**
        * Onglets Multi-flood et Temps de trajet, créés à l'affichage
        */
        this._multiFlood = null;
        this._trajet = null;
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
            Boite.creerOnglets("#o_tabsCombat");
            this.analyser().simuler();
            this._multiFlood = new OngletMultiFlood($("#o_tabsCombat3")).afficher();
            this._trajet = new OngletTrajet($("#o_tabsCombat4")).afficher();
            this.event();
        }
        return this;
    }
    /**
    * Formulaire pour analyser une rapport de combat.
    *
    * @private
    * @method analyser
    */
    analyser()
    {
        $("#o_tabsCombat1").append("<textarea id='o_rcCombat' class='o_maxWidth' placeholder='Rapport de combat ou de sonde...'></textarea><div class='o_marginT15 o_defileCombat'><table id='o_resultatCombat' class='o_maxWidth'></table></div><div id='o_calcSonde' class='o_marginT15' style='display:none;'></div>");
        return this.eventAnalyser();
    }
    eventAnalyser()
    {
        // event Analyse (l'avertissement n'est donné qu'une fois tant que le rapport reste illisible)
        let averti = false;
        $("#o_rcCombat").on("input", (e) => {
            let combat = new Combat({RC : e.currentTarget.value});
            if(combat.analyse()){
                averti = false;
                $("#o_resultatCombat").html(combat.toHTMLBoite());
                let sonde = combat.analyseSonde();
                if(sonde)
                    this.afficherCalcAttaque(sonde);
                else
                    $("#o_calcSonde").hide().empty().removeData("sonde");
            }else if(!e.currentTarget.value.trim())
                averti = false;
            else if(!averti){
                averti = true;
                $.toast({...TOAST_WARNING, text : "Le rapport de combat ne peut pas être analysé."});
            }
        });
        // formulaire de l'attaque envisagée sur la sonde (délégation : le panneau est reconstruit à chaque analyse)
        $("#o_calcSonde").on("input", "input", () => {this.actualiserCalcAttaque();});
        $("#o_calcSonde").on("click", "#o_calcPlacementArmee", () => {
            this._chargerArmee().then(() => this.placerArmeeCalc(), () => {});
            return false;
        });
        return this;
    }
    /**
    * Armée du joueur, lue une seule fois sur Armee.php (une seule lecture à la fois), comme
    * BoiteChasse._chargerEtatReel. En cas d'échec un message est affiché et la lecture sera retentée.
    *
    * @private
    * @method _chargerArmee
    * @return {Promise} l'armée
    */
    _chargerArmee()
    {
        if(this._armee) return Promise.resolve(this._armee);
        if(this._chargementArmee) return this._chargementArmee;
        const armee = new Armee();
        this._chargementArmee = Promise.resolve(armee.getArmee()).then((html) => {
            armee.chargeData(html);
            this._armee = armee;
            return armee;
        }).catch((e) => {
            $.toast({...TOAST_ERROR, text : "Impossible de lire votre armée."});
            throw e;
        }).finally(() => {this._chargementArmee = null;});
        return this._chargementArmee;
    }
    /**
    * Panneau « Analyse de la sonde » : récapitulatif (multiplicateur de vie, FdF nécessaire, réplique)
    * et formulaire de l'attaque envisagée avec les unités manquantes et la tenue de la JSN.
    * Reprend la zone B26-K54 du tableur XP v1.04 de Calystène (feuille « Auto sur sonde »).
    *
    * @private
    * @method afficherCalcAttaque
    * @param {Object} sonde résultat de Combat.analyseSonde()
    */
    afficherCalcAttaque(sonde)
    {
        let html = `<hr/>
            <div class="centre gras">Analyse de la sonde</div>
            <table id="o_calcSondeRecap" class="o_maxWidth o_marginT15" cellspacing="0"><tbody>
                <tr><td class="left">Multiplicateur de vie ennemi</td><td class="right">×${sonde.multiplicateur.toFixed(4)}</td><td class="left">Vie HB × 3</td><td class="right">${numeral(sonde.vieHBx3).format()}</td></tr>
                <tr><td class="left small">${sonde.lieuTxt ? "(" + Utils.echapper(sonde.lieuTxt) + ")" : ""}</td><td></td><td class="left">Vie AB (lieu de la sonde)</td><td class="right">${numeral(Math.round(sonde.vieAB)).format()}</td></tr>
                <tr class="gras"><td></td><td></td><td class="left">FdF AB nécessaire (réplique 10 %)</td><td class="right">${numeral(Math.round(sonde.fdfNecessaire)).format()}</td></tr>
                <tr><td class="left">Armes de l'ennemi</td><td class="right">${sonde.armesEnnemi}</td><td class="left">Défense AB</td><td class="right">${numeral(sonde.defenseAB).format()}</td></tr>
                <tr><td></td><td></td><td class="left">Réplique 10 %</td><td class="right">${numeral(Math.round(sonde.repliqueDef10)).format()}</td></tr>
            </tbody></table>
            <div class="o_marginT15 centre gras">Calcul de l'attaque à lancer</div>
            <div class="centre o_marginT15">Niveau Armes <input id="o_calcArmes" type="number" min="0" max="50" value="${monProfil.niveauRecherche[RECH.ARMES]}"/> &nbsp; Niveau Bouclier <input id="o_calcBouclier" type="number" min="0" max="50" value="${monProfil.niveauRecherche[RECH.BOUCLIER]}"/></div>
            <table id="o_calcAttaque" class="o_maxWidth o_marginT15" cellspacing="0">
                <thead><tr><th class="left">Unité</th><th class="right"><span id="o_calcPlacementArmee" class="cursor" title="Placer / retirer votre armée">${IMG_FLECHE} Nb à envoyer ${IMG_FLECHE}</span></th><th class="right">Att AB</th><th class="right">Nb à ajouter pour la FdF</th></tr></thead>
                <tbody>`;
        for(let i = 1 ; i <= NB_UNITES ; i++)
            html += `<tr><td class="left">${NOM_UNITE[i]}</td><td class="right"><input class="o_calcUnite right" data-idx="${i}" value="0" size="10"/></td><td class="right o_calcAtt" data-idx="${i}">0</td><td class="right o_calcAjout" data-idx="${i}">-</td></tr>`;
        html += `</tbody>
                <tfoot>
                    <tr class="gras"><td class="left">Totaux</td><td class="right" id="o_calcNbTotal">0</td><td class="right" id="o_calcAttTotal">0</td><td></td></tr>
                    <tr><td class="left" colspan="2">FdF AB nécessaire (réplique 10 %)</td><td class="right gras">${numeral(Math.round(sonde.fdfNecessaire)).format()}</td><td class="right" id="o_calcStatutAtt">-</td></tr>
                    <tr><td class="left" colspan="2">JSN nécessaires (réplique 10 %)</td><td class="right gras" id="o_calcJsnNec">0</td><td class="right" id="o_calcStatutJsn">-</td></tr>
                    <tr><td colspan="4" class="reduce"><em>Calculs basés sur le tableur XP v1.04 de Calystène (feuille « Auto sur sonde »).</em></td></tr>
                </tfoot>
            </table>`;
        $("#o_calcSonde").html(html).data("sonde", sonde).show();
        return this.actualiserCalcAttaque();
    }
    /**
    * Remplit « Nb à envoyer » avec votre armée, ou vide les champs s'ils la contiennent déjà.
    *
    * @private
    * @method placerArmeeCalc
    */
    placerArmeeCalc()
    {
        let saisie = [];
        for(let i = 1 ; i <= NB_UNITES ; i++)
            saisie.push(numeral($(`.o_calcUnite[data-idx='${i}']`).val()).value() || 0);
        let identique = this._armee.unite.every((n, i) => n === saisie[i]);
        for(let i = 1 ; i <= NB_UNITES ; i++)
            $(`.o_calcUnite[data-idx='${i}']`).val(identique ? 0 : this._armee.unite[i - 1]);
        return this.actualiserCalcAttaque();
    }
    /**
    * Recalcule l'attaque par unité, le total, les unités à ajouter et la tenue de la JSN.
    *
    * @private
    * @method actualiserCalcAttaque
    */
    actualiserCalcAttaque()
    {
        let sonde = $("#o_calcSonde").data("sonde");
        if(!sonde) return this;
        let unites = [];
        for(let i = 1 ; i <= NB_UNITES ; i++)
            unites.push(Math.max(0, numeral($(`.o_calcUnite[data-idx='${i}']`).val()).value() || 0));
        let calcul = Combat.calculerAttaqueSonde(sonde, unites, Math.max(0, numeral($("#o_calcArmes").val()).value() || 0), Math.max(0, numeral($("#o_calcBouclier").val()).value() || 0));
        for(let i = 1 ; i <= NB_UNITES ; i++){
            $(`.o_calcAtt[data-idx='${i}']`).text(numeral(Math.round(calcul.attaque[i - 1])).format());
            if(calcul.fdfOk)
                $(`.o_calcAjout[data-idx='${i}']`).html("<span class='green'>FdF suffisante</span>");
            else
                $(`.o_calcAjout[data-idx='${i}']`).text(numeral(calcul.ajout[i - 1]).format());
        }
        $("#o_calcNbTotal").text(numeral(calcul.totalNb).format());
        $("#o_calcAttTotal").text(numeral(Math.round(calcul.totalAtt)).format());
        $("#o_calcStatutAtt").html(calcul.fdfOk ? "<span class='green'>OK</span>" : "<span class='red'>Alerte !</span>");
        $("#o_calcJsnNec").text(numeral(calcul.jsnNecessaires).format());
        $("#o_calcStatutJsn").html(calcul.jsnOk ? "<span class='green'>OK</span>" : "<span class='red'>Alerte !</span>");
        return this;
    }
    simuler()
    {
        let html = `<table id="o_simulateur">
            <tr><td valign="top">
                <table id="o_simulateurArmee">
                <tr style="display:none"><td id="o_switchAvantApres" colspan="5" class="centre">Avant combat / Après combat</td></tr>
                <tr class="gras"><td><span id="o_placementAtt" class="cursor">${IMG_FLECHE} Attaquant ${IMG_FLECHE}</span> <span id="o_copierAtt">${IMG_COPY}</span></td><td colspan="3"><span id="o_switchArmee" class="cursor">${IMG_GAUCHE}  ${IMG_DROITE}</span></td><td><span id="o_copierDef">${IMG_COPY}</span> <span id="o_placementDef" class="cursor">${IMG_FLECHE} Défenseur ${IMG_FLECHE}</span></td></tr>
                ${NOM_UNITE.slice(1, 15).map((nom, i) => `<tr><td><input value='0' size='12' name='o_unite1_${i + 1}'/></td><td colspan="3">${nom}</td><td><input value='0' size='12' name='o_unite2_${i + 1}'/></td></tr>`).join("")}
                <tr><td id="o_vieAtt" class="right">0</td><td>${IMG_VIE}</td><td>Vie</td><td>${IMG_VIE}</td><td id="o_vieDef" class="right">0</td></tr>
                <tr><td id="o_degatAtt" class="right">0</td><td>${IMG_ATT}</td><td>Dégât</td><td>${IMG_DEF}</td><td id="o_degatDef" class="right">0</td></tr>
                </table>
            </td><td valign="top">
                <table id="o_simulateurNiveau">
                <tr class="gras entete"><td id="o_bonusAtt" class="cursor">${IMG_FLECHE} Attaquant ${IMG_FLECHE}</td><td colspan="2"></td><td id="o_bonusDef" class="cursor">${IMG_FLECHE} Défenseur ${IMG_FLECHE}</td></tr>
                <tr><td><input id="o_bouclier1" value='${monProfil.niveauRecherche[RECH.BOUCLIER]}' size='6' name='o_bouclier1'/></td><td colspan="2">Bouclier</td><td><input id="o_bouclier2" value='${monProfil.niveauRecherche[RECH.BOUCLIER]}' size='6' name='o_bouclier2'/></td></tr>
                <tr><td><input id="o_armes1" value='${monProfil.niveauRecherche[RECH.ARMES]}' size='6' name='o_armes1'/></td><td colspan="2">Armes</td><td><input id="o_armes2" value='${monProfil.niveauRecherche[RECH.ARMES]}' size='6' name='o_armes2'/></td></tr>
                <tr><td><input id="o_etable1" value='${monProfil.niveauConstruction[CONSTR.ETABLE_COCHENILLES]}' size='6' name='o_etable1'/></td><td colspan="2">Etable à cochenilles</td><td><input id="o_etable2" value='${monProfil.niveauConstruction[CONSTR.ETABLE_COCHENILLES]}' size='6' name='o_etable2'/></td></tr>
                <tr><td colspan="4" height="20"></td></tr>
                <tr class="gras entete centre"><td id="o_bonusLieu" colspan="4" class="cursor">${IMG_FLECHE} Lieu ${IMG_FLECHE}</td></tr>
                <tr><td></td><td class="right"><input id="o_terrain" type="radio" name="o_lieu" value="${LIEU.TERRAIN}" checked></td><td class="left">Terrain</td><td></td></tr>
                <tr><td></td><td class="right"><input id="o_dome" type="radio" value="${LIEU.DOME}" name="o_lieu"></td><td class="left">Dome</td><td><input id="o_domeNiveau" value='${monProfil.niveauConstruction[CONSTR.DOME]}' size='6' name='o_dome'/></td></tr>
                <tr><td></td><td class="right"><input id="o_loge" type="radio" value="${LIEU.LOGE}" name="o_lieu"></td><td class="left">Loge</td><td><input id="o_logeNiveau" value='${monProfil.niveauConstruction[CONSTR.LOGE]}' size='6' name='o_loge'/></td></tr>
                <tr><td colspan="4" height="20"></td></tr>
                <tr class="gras entete centre"><td colspan="5">Position</td></tr>
                <tr><td id="o_positionAtt" class="gras">Attaquant</td><td colspan="2"><div id="o_positionJoueur"></div></td><td id="o_positionDef">Défenseur</td></tr>
                <tr><td colspan="4" height="20"></td></tr>
                <tr><td colspan="4" class="centre"><button id="o_simuler" class="o_button">Simuler</button></td></tr>
                </table>
            </td></tr>
            </table>`;
        $("#o_tabsCombat2").append(html);
        // spinner
        $("#o_simulateurArmee input").spinner({min : 0, numberFormat : "i"});
        $("#o_bouclier1, #o_armes1, #o_bouclier2, #o_armes2, #o_etable1, #o_etable2").spinner({min : 0, max : 50, numberFormat: "d2"});
        $("#o_logeNiveau, #o_domeNiveau").spinner({min : 0, max : 50, numberFormat: "d2"});
        $("#o_positionJoueur").slider({
            min: 0,
            max : 1,
            change : (e, ui) => {
                if(ui.value){ // si != 0 alors on est defenseur
                    $("#o_positionAtt").removeClass("gras");
                    $("#o_positionDef").addClass("gras");
                }else{ // sinon on est attaquant
                    $("#o_positionDef").removeClass("gras");
                    $("#o_positionAtt").addClass("gras");
                }
            }
        });
        return this.eventSimulateur();
    }
    /**
    * Evénements du simulateur : armées, niveaux, simulation et bascule avant / après combat.
    *
    * @private
    * @method eventSimulateur
    */
    eventSimulateur()
    {
        this._evenementsArmees()._evenementsNiveaux();
        $("#o_simuler").click((e) => {
            this.lancerSimulation();
            return false;
        });
        $("#o_switchAvantApres").click(() => {this.basculerAvantApres();});
        return this;
    }
    /**
    * Saisie, placement, permutation et import des armées du simulateur.
    *
    * @private
    * @method _evenementsArmees
    */
    _evenementsArmees()
    {
        // la saisie est réécrite dans le champ avant le calcul : les statistiques relisent tous les champs
        Boite.saisieNombre("#o_simulateurArmee input", () => {this.actualiserStatistique();});
        $("#o_placementAtt, #o_placementDef").click((e) => {
            const camp = e.currentTarget.id === "o_placementAtt" ? 1 : 2;
            this._chargerArmee().then(() => this.placerArmee(camp).actualiserStatistique(), () => {});
            return false;
        });
        $("#o_switchArmee").click((e) => {
            this.permuterArmee().actualiserStatistique();
            return false;
        });
        $("#o_copierAtt").click((e) => {this.copierCollerArmee("ATT");});
        $("#o_copierDef").click((e) => {this.copierCollerArmee("DEF");});
        return this;
    }
    /**
    * Niveaux des joueurs et du lieu : saisie et bascule entre les niveaux du joueur et 0.
    *
    * @private
    * @method _evenementsNiveaux
    */
    _evenementsNiveaux()
    {
        // bonus joueurs et lieu : bascule entre les niveaux du joueur et 0
        const basculer = (ids, valeurs) => {
            Boite.basculerNiveaux(ids, valeurs);
            this.actualiserStatistique();
            return false;
        };
        const niveauxJoueur = () => [monProfil.niveauRecherche[RECH.ARMES], monProfil.niveauRecherche[RECH.BOUCLIER], monProfil.niveauConstruction[CONSTR.ETABLE_COCHENILLES]];
        $("#o_bonusAtt").click(() => basculer(["#o_armes1", "#o_bouclier1", "#o_etable1"], niveauxJoueur()));
        $("#o_bonusDef").click(() => basculer(["#o_armes2", "#o_bouclier2", "#o_etable2"], niveauxJoueur()));
        // niveaux : lors d'un « spin », le champ ne prend sa nouvelle valeur qu'après l'événement, d'où le calcul différé
        $("#o_bouclier1, #o_armes1, #o_bouclier2, #o_armes2, #o_domeNiveau, #o_logeNiveau").on("input spin", () => {setTimeout(() => this.actualiserStatistique(), 0);});
        // event bonus lieu
        $("#o_simulateurNiveau input[name='o_lieu']").change((e) => {this.actualiserStatistique();});
        $("#o_bonusLieu").click(() => basculer(["#o_domeNiveau", "#o_logeNiveau"], [monProfil.niveauConstruction[CONSTR.DOME], monProfil.niveauConstruction[CONSTR.LOGE]]));
        return this;
    }
    /**
    * Armées avant / après le dernier combat simulé : si le formulaire a l'armée après on remet l'armée avant, sinon l'armée après.
    *
    * @private
    * @method basculerAvantApres
    */
    basculerAvantApres()
    {
        const c = this._dernierCombat;
        if(!c) return this;
        const apres = [[1, c.armee1Ap], [2, c.armee2Ap]].every(([camp, armee]) => this._lireArmee(camp).every((n, i) => n == armee.unite[i]));
        return this._ecrireArmee(1, (apres ? c.armee1 : c.armee1Ap).unite)._ecrireArmee(2, (apres ? c.armee2 : c.armee2Ap).unite).actualiserStatistique();
    }
    lancerSimulation()
    {
        let attaquant = new Armee(), defenseur = new Armee();
        attaquant.unite = this._lireArmee(1);
        defenseur.unite = this._lireArmee(2);
        // preparation du combat
        let combat = new Combat({id : moment().valueOf(), lieu : $("input[name='o_lieu']:checked").val(), attaquant, defenseur, pointDeVue : $("#o_positionJoueur").slider("value")});
        // modification des niveaux des joueurs
        combat.attaquant.niveauRecherche[RECH.BOUCLIER] = $("#o_bouclier1").spinner("value");
        combat.attaquant.niveauRecherche[RECH.ARMES] = $("#o_armes1").spinner("value");
        combat.defenseur.niveauRecherche[RECH.BOUCLIER] = $("#o_bouclier2").spinner("value");
        combat.defenseur.niveauRecherche[RECH.ARMES] = $("#o_armes2").spinner("value");
        combat.defenseur.niveauConstruction[CONSTR.DOME] = $("#o_domeNiveau").spinner("value");
        combat.defenseur.niveauConstruction[CONSTR.LOGE] = $("#o_logeNiveau").spinner("value");
        // lancement du combat
        if(combat.armee1.getSommeUnite() && combat.armee2.getSommeUnite()){
            combat.simuler().genererRC();
            // affichage des armées retours dans le formulaire, et de la bascule avant / après combat
            this._dernierCombat = combat;
            this._ecrireArmee(1, combat.armee1Ap.unite)._ecrireArmee(2, combat.armee2Ap.unite).actualiserStatistique();
            $("#o_switchAvantApres").parent().show();
        }else
            $.toast({...TOAST_ERROR, text : "Le combat ne peut pas etre simulé : aucune unité."});
        return this;
    }
    /**
    * Champ du simulateur pour une unité d'un camp.
    *
    * @private
    * @method _champArmee
    * @param {Integer} camp 1 : attaquant, 2 : défenseur
    * @param {Integer} i indice de l'unité (0 à NB_UNITES - 1)
    */
    _champArmee(camp, i)
    {
        return $(`#o_simulateurArmee input[name='o_unite${camp}_${i + 1}']`);
    }
    /**
    * Armée saisie dans le simulateur pour un camp (valeurs des spinners, null si un champ est vide).
    *
    * @private
    * @method _lireArmee
    * @param {Integer} camp 1 : attaquant, 2 : défenseur
    * @return {Array} NB_UNITES nombres
    */
    _lireArmee(camp)
    {
        return Array.from({length : NB_UNITES}, (v, i) => this._champArmee(camp, i).spinner("value"));
    }
    /**
    * Remplit le simulateur avec une armée pour un camp.
    *
    * @private
    * @method _ecrireArmee
    * @param {Integer} camp 1 : attaquant, 2 : défenseur
    * @param {Array} unites
    */
    _ecrireArmee(camp, unites)
    {
        for(let i = 0 ; i < NB_UNITES ; i++)
            this._champArmee(camp, i).spinner("value", unites[i]);
        return this;
    }
    /**
    * Place l'armée du joueur dans un camp, ou vide les champs si elle y est déjà.
    *
    * @private
    * @method placerArmee
    * @param {Integer} camp 1 : attaquant, 2 : défenseur
    */
    placerArmee(camp)
    {
        const saisie = this._lireArmee(camp), dejaPlacee = this._armee.unite.every((nombre, i) => nombre == saisie[i]);
        return this._ecrireArmee(camp, dejaPlacee ? new Array(NB_UNITES).fill(0) : this._armee.unite);
    }
    permuterArmee()
    {
        // switch des armées
        const attaquant = this._lireArmee(1);
        this._ecrireArmee(1, this._lireArmee(2))._ecrireArmee(2, attaquant);
        // switch des bonus
        let tmpBonusArme = $("#o_armes1").spinner("value"), tmpBonusBouclier = $("#o_bouclier1").spinner("value");
        $("#o_armes1").spinner("value", $("#o_armes2").spinner("value"));
        $("#o_bouclier1").spinner("value", $("#o_bouclier2").spinner("value"));
        $("#o_armes2").spinner("value", tmpBonusArme);
        $("#o_bouclier2").spinner("value", tmpBonusBouclier);
        // switch de la position
        let tmpPosition = $("#o_positionJoueur").slider("option", "value");
        $("#o_positionJoueur").slider("option", "value", 1 - tmpPosition);
        return this;
    }
    /**
    * Vie et dégâts des deux armées du simulateur, d'après les valeurs des champs.
    *
    * @private
    * @method actualiserStatistique
    */
    actualiserStatistique()
    {
        let armesAtt = $("#o_armes1").spinner("value"), bouclierAtt = $("#o_bouclier1").spinner("value");
        let armesDef = $("#o_armes2").spinner("value"), bouclierDef = $("#o_bouclier2").spinner("value");
        let lieu = parseInt($("#o_simulateurNiveau input[name='o_lieu']:checked").val()), bonusLieu = 0;
        switch(lieu){
            case LIEU.DOME :
                bonusLieu = $("#o_domeNiveau").spinner("value");
                break;
            case LIEU.LOGE :
                bonusLieu = $("#o_logeNiveau").spinner("value");
                break;
            default :
                break;
        }
        let armee = new Armee();
        // données attaquant
        armee.unite = this._lireArmee(1);
        $("#o_vieAtt").text(numeral(armee.getTotalVie(bouclierAtt)).format());
        $("#o_degatAtt").text(numeral(armee.getTotalAtt(armesAtt)).format());
        // données defenseur
        armee.unite = this._lireArmee(2);
        $("#o_vieDef").text(numeral(armee.getTotalVie(bouclierDef, lieu, bonusLieu)).format());
        $("#o_degatDef").text(numeral(armee.getTotalDef(armesDef)).format());
        return this;
    }
    copierCollerArmee(position)
    {
        if($("#o_divccarmee").length){
            $("#o_divccarmee").show();
            $("#o_camp").val(position);
        }else{
            $("body").append(`<div class="voile" id="o_divccarmee">
                <div class="message_voile">
                    <input type="hidden" id="o_camp" value="${position}"/>Importer une Armée
                    <textarea id="o_textAreaArmee" name="textAreaArmee" rows="9" cols="50" class="o_maxWidth"></textarea>
                    <p>
                        <input id="o_annulerCopie" type="button" value="Annuler"/>
                        <input id="o_afficherAide" type="button" value="Aide"/>
                        <input id="o_importerArmee" type="button" value="Valider" />
                    </p>
                    <p id="o_aideCopierArmee" class="left small" style="display:none;">
                        Vous pouvez importer une armée de plusieurs façons :
                        <br/>- Ecrire directement une phrase : je veux 30 jsn et 27 artilleuses et encore 50 jeunes soldates naines.
                        <br/>- Copiez une armée de Fourmizzz (Rapport de combat, Page Armée, Armée en attaque...).
                        <br/>- Copiez un fichier Excel.
                        <br/><br/>Vous pouvez utiliser certaines abréviations :
                        <br/>- Pour les armées : jsn, sn, ne, js, s, c, ce, a, ae, se, ta ou tk, tae ou tke, tu, tue.
                        <br/>- Pour les nombres : k ou kilo, M ou mega, G ou giga, T ou tera.
                    </p>
                </div>
            </div>`);
            // event
            $("#o_annulerCopie").click((e) => {
                $("#o_divccarmee").hide();
                $("#o_textAreaArmee").val("");
                return false;
            });
            $("#o_afficherAide").click((e) => {
                $("#o_aideCopierArmee").is(":visible") ? $("#o_aideCopierArmee").hide() : $("#o_aideCopierArmee").show();
                return false;
            });
            $("#o_importerArmee").click((e) => {
                let armee = new Armee(), camp = $("#o_camp").val() === "ATT" ? 1 : 2;
                armee.parseArmee($("#o_textAreaArmee").val());
                this._ecrireArmee(camp, armee.unite);
                $("#o_divccarmee").hide();
                $("#o_textAreaArmee").val("");
                this.actualiserStatistique();
                return false;
            });
        }
    }
    /**
    * Autocomplétion d'un pseudo (3 lettres au moins), partagée par les onglets Multi-flood et Temps de trajet.
    *
    * @method autocompleteJoueur
    * @param {String} selecteur
    * @param {Object} options options de autocomplete() en plus
    */
    static autocompleteJoueur(selecteur, options = {})
    {
        return $(selecteur).autocomplete({
            source : (request, response) => {Joueur.rechercher(request.term).then((data) => {response(Utils.extraitRecherche(data, true, false));});},
            position : {my : "left top-5", at : "left bottom"},
            minLength : 3,
            ...options
        });
    }
}
