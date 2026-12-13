/*
 * boite/CombatMultiFlood.js
 * Onglet Multi-flood de la boîte Combat : cibles, armée disponible, plan de flood et préparation des attaques dans le jeu.
 * Extrait de boite/Combat.js (Hraesvelg) ; multi-flood adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Onglet Multi-flood : flood optimisé sur 3 cibles au plus, calculé avec l'armée disponible
* (armée moins la réserve) et les créneaux d'attaque libres (VA + 1 moins les attaques en cours).
* Les attaques ne sont pas envoyées par l'extension : chacune est ouverte sur la page d'attaque
* du jeu avec l'armée pré-remplie, et c'est le joueur qui valide le formulaire du jeu.
*
* @class OngletMultiFlood
* @constructor
* @param {jQuery} panneau panneau de l'onglet
*/
class OngletMultiFlood
{
    constructor(panneau)
    {
        this._panneau = panneau;
        /**
        * Cibles : {pseudo, id, terrain, terrainImpact, x, y, tempsParcours}
        */
        this._cibles = [];
        /**
        * Mon terrain à l'arrivée des attaques si saisi (null = actuel)
        */
        this._terrainMoi = null;
        this._reserve = MultiFlood.reserveParDefaut();
        /**
        * Armée complète et nombre d'attaques en cours, lus sur Armee.php (null tant que l'armée n'est pas lue)
        */
        this._unites = null;
        this._enCours = 0;
        /**
        * Dernier calcul : résultats par cible et plan correspondant
        */
        this._resultats = [];
        this._plan = null;
    }
    /**
    * Construit l'onglet dans son panneau et lance la lecture de l'armée.
    *
    * @method afficher
    */
    afficher()
    {
        this._panneau.append(`<div id="o_multiFlood" class="centre">
            <div id="o_mfPlanEnCours"></div>
            <p>Cible <input type="text" id="o_mfPseudo" placeholder="Pseudo"/> <button id="o_mfAjouter" class="o_button">Ajouter</button> <span id="o_mfStatut" class="reduce"></span></p>
            <div id="o_mfFormulaire"></div>
            <p><label title="Les unités qui ne servent pas à prendre du terrain partent avec la dernière attaque, la plus longue : toute l'armée est à l'abri pendant le flood."><input type="checkbox" id="o_mfToutEnvoyer"/> Envoyer toute l'armée (le surplus part avec la dernière attaque)</label></p>
            <div id="o_mfResultats"></div>
            <p id="o_mfRecap" class="o_marginT15"></p>
            <button id="o_mfPreparer" class="o_button f_success" disabled>Préparer ces attaques dans le jeu</button>
            <p class="reduce"><em>Chaque attaque s'ouvre sur la page d'attaque du jeu avec l'armée pré-remplie : vérifiez-la puis validez avec le bouton du jeu. Outiiil n'envoie aucune attaque à votre place.</em></p>
        </div>`);
        this.afficherFormulaire().afficherPlanEnCours().evenements().charger();
        return this;
    }
    /**
    * (Re)lit l'armée et les attaques en cours sur la page Armée du joueur, puis recalcule.
    *
    * @method charger
    */
    charger()
    {
        let armee = new Armee();
        this._unites = null;
        this.afficherFormulaire().simuler();
        armee.getArmee().then((html) => {
            armee.chargeData(html);
            this._unites = armee.unite.slice();
            this._enCours = MultiFlood.compterAttaquesEnCours(Utils.parseHtml(html).find("#centre").text());
            this.afficherFormulaire().simuler();
        }, () => {
            $.toast({...TOAST_ERROR, text : "Impossible de lire votre armée."});
        });
        return this;
    }
    /**
    * Evénements de l'onglet (délégation : le formulaire et le plan sont reconstruits à chaque calcul).
    *
    * @method evenements
    */
    evenements()
    {
        return this._evenementsCibles()._evenementsFormulaire()._evenementsPlan();
    }
    /**
    * Ajout (autocomplétion, Entrée, bouton) et retrait des cibles.
    *
    * @private
    * @method _evenementsCibles
    */
    _evenementsCibles()
    {
        BoiteCombat.autocompleteJoueur("#o_mfPseudo", {
            select : (e, ui) => {
                this.ajouterCible(ui.item.value);
                $("#o_mfPseudo").val("");
                return false;
            }
        }).on("keydown", (e) => {
            if(e.key === "Enter"){
                this.ajouterCible($("#o_mfPseudo").val());
                return false;
            }
        });
        $("#o_mfAjouter").click(() => {
            this.ajouterCible($("#o_mfPseudo").val());
            return false;
        });
        $("#o_mfToutEnvoyer").change(() => {this.simuler();});
        $("#o_multiFlood").on("click", ".o_mfRetirer", (e) => {
            let pseudo = $(e.currentTarget).attr("data-pseudo");
            this._cibles = this._cibles.filter((c) => c.pseudo != pseudo);
            this.afficherFormulaire().simuler();
            return false;
        });
        return this;
    }
    /**
    * Champs du tableau : terrains, réserve et relecture de l'armée.
    *
    * @private
    * @method _evenementsFormulaire
    */
    _evenementsFormulaire()
    {
        $("#o_multiFlood").on("change", ".o_mfTerrainCible", (e) => {
            let cible = this._cibles.find((c) => c.pseudo == $(e.currentTarget).attr("data-pseudo")), valeur = numeral($(e.currentTarget).val()).value();
            if(cible) cible.terrainImpact = valeur > 0 && valeur != cible.terrain ? valeur : null;
            this.simuler();
        });
        $("#o_multiFlood").on("change", "#o_mfTerrainMoi", (e) => {
            let valeur = numeral($(e.currentTarget).val()).value();
            this._terrainMoi = valeur > 0 && valeur != Utils.terrain ? valeur : null;
            this.simuler();
        });
        $("#o_multiFlood").on("change", "#o_mfReserve", (e) => {
            this._reserve = Math.max(0, numeral($(e.currentTarget).val()).value() || 0);
            this.afficherFormulaire().simuler();
        });
        $("#o_multiFlood").on("click", "#o_mfActualiser", () => {
            this.charger();
            return false;
        });
        return this;
    }
    /**
    * Ouverture des attaques du plan dans le jeu, reprise ou abandon d'un plan en cours.
    *
    * @private
    * @method _evenementsPlan
    */
    _evenementsPlan()
    {
        // ouverture d'une attaque du plan sur la page d'attaque du jeu
        $("#o_multiFlood").on("click", ".o_mfOuvrir", (e) => {
            this.ouvrir(parseInt($(e.currentTarget).attr("data-index")));
            return false;
        });
        $("#o_mfPreparer").click(() => {
            if(!this._plan || !this._plan.attaques.length) return false;
            let n = this._plan.attaques.length;
            if(confirm(`Préparer ${n} attaque${n > 1 ? "s" : ""} ?\n\nChaque attaque s'ouvrira sur la page d'attaque du jeu avec l'armée pré-remplie : vous la validerez vous-même avec le bouton du jeu, puis Outiiil vous proposera la suivante.`))
                this.ouvrir(0);
            return false;
        });
        // plan déjà en cours de préparation
        $("#o_multiFlood").on("click", "#o_mfReprendre", () => {
            let plan = MultiFlood.lirePlan();
            if(plan){
                let i = MultiFlood.prochaine(plan);
                if(i >= 0) Utils.naviguer(`ennemie.php?Attaquer=${plan.attaques[i].idCible}&lieu=1`);
            }
            this.afficherPlanEnCours();
            return false;
        });
        $("#o_multiFlood").on("click", "#o_mfAbandonner", () => {
            MultiFlood.supprimerPlan();
            this.afficherPlanEnCours();
            return false;
        });
        return this;
    }
    /**
    * Enregistre le plan affiché et ouvre la page d'attaque du jeu pour l'attaque demandée.
    *
    * @method ouvrir
    * @param {Integer} indice
    */
    ouvrir(indice)
    {
        if(!this._plan || !this._plan.attaques[indice]) return this;
        let plan = MultiFlood.creerPlan(this._resultats);
        plan.courante = indice;
        MultiFlood.enregistrerPlan(plan);
        Utils.naviguer(`ennemie.php?Attaquer=${plan.attaques[indice].idCible}&lieu=1`);
        return this;
    }
    /**
    * Rappel d'un multi-flood en cours de préparation dans le jeu.
    *
    * @method afficherPlanEnCours
    */
    afficherPlanEnCours()
    {
        let plan = MultiFlood.lirePlan();
        if(!plan){
            $("#o_mfPlanEnCours").empty();
            return this;
        }
        let envoyees = plan.attaques.filter((a) => a.statut === "envoyee").length;
        $("#o_mfPlanEnCours").html(`<p class="reduce">Un multi-flood est en cours de préparation (${envoyees}/${plan.attaques.length} attaque${plan.attaques.length > 1 ? "s" : ""} validée${envoyees > 1 ? "s" : ""}). <a href="#" id="o_mfReprendre">Reprendre</a> - <a href="#" id="o_mfAbandonner">Abandonner</a></p>`);
        return this;
    }
    /**
    * Ajoute une cible : pseudo, id, terrain et position viennent de l'export de l'API Fourmizzz.
    *
    * @method ajouterCible
    * @param {String} pseudo
    */
    ajouterCible(pseudo)
    {
        pseudo = String(pseudo || "").trim();
        if(!pseudo) return this;
        if(this._cibles.length >= MultiFlood.MAX_CIBLES){
            $.toast({...TOAST_WARNING, text : `${MultiFlood.MAX_CIBLES} cibles au maximum.`});
            return this;
        }
        $("#o_mfStatut").text("Chargement des données de l'API Fourmizzz…");
        $("#o_mfAjouter").prop("disabled", true);
        ApiFourmizzz.joueur(pseudo).then((joueur) => {
            $("#o_mfStatut").text("");
            $("#o_mfAjouter").prop("disabled", false);
            if(!joueur || !(parseInt(joueur.id) > 0)){
                $.toast({...TOAST_WARNING, text : `Le joueur ${Utils.echapper(pseudo)} est introuvable.`});
                return;
            }
            if(joueur.pseudo == monProfil.pseudo){
                $.toast({...TOAST_WARNING, text : "Vous ne pouvez pas vous attaquer vous-même."});
                return;
            }
            if(this._cibles.some((c) => c.id == joueur.id)){
                $.toast({...TOAST_WARNING, text : `${Utils.echapper(joueur.pseudo)} est déjà dans la liste.`});
                return;
            }
            if(this._cibles.length >= MultiFlood.MAX_CIBLES) return;
            this._cibles.push({pseudo : joueur.pseudo, id : parseInt(joueur.id), terrain : parseInt(joueur.field) || 0, terrainImpact : null, x : joueur.x, y : joueur.y, tempsParcours : monProfil.getTempsParcours2(joueur)});
            $("#o_mfPseudo").val("");
            this.afficherFormulaire().simuler();
        }, (erreur) => {
            console.warn(erreur);
            $("#o_mfStatut").text("");
            $("#o_mfAjouter").prop("disabled", false);
            $.toast({...TOAST_ERROR, text : "Impossible de récupérer les données de l'API Fourmizzz."});
        });
        return this;
    }
    /**
    * Créneaux d'attaque libres : VA + 1 moins les attaques en cours.
    *
    * @private
    * @method _creneaux
    */
    _creneaux()
    {
        return MultiFlood.creneaux(monProfil.niveauRecherche[RECH.VITESSE_ATTAQUE], this._enCours);
    }
    /**
    * Tableau des terrains : le mien et celui de chaque cible (modifiables), temps de trajet, armée et créneaux.
    *
    * @method afficherFormulaire
    */
    afficherFormulaire()
    {
        let cibles = [...this._cibles].sort((a, b) => a.tempsParcours - b.tempsParcours), vide = `<td>-</td>`,
            colonnes = (rendu) => [0, 1, 2].map((i) => i < cibles.length ? rendu(cibles[i]) : vide).join(""),
            total = this._unites ? this._unites.reduce((s, n) => s + n, 0) : null,
            creneaux = this._creneaux();
        $("#o_mfFormulaire").html(`<table id="o_mfForm" class="o_maxWidth centre" cellspacing="0">
            <tr class="gras"><td>Vous</td><td></td><td colspan="3">Cibles (de la plus proche à la plus lointaine)</td></tr>
            <tr><td>${Utils.echapper(monProfil.pseudo)}</td><td class="right">Pseudo</td>${colonnes((c) => `<td>${Utils.echapper(c.pseudo)} <a href="#" class="o_mfRetirer" data-pseudo="${Utils.echapper(c.pseudo)}" title="Retirer">✕</a></td>`)}</tr>
            <tr><td><input type="text" id="o_mfTerrainMoi" size="10" value="${this._terrainMoi != null ? this._terrainMoi : Utils.terrain}" title="Votre terrain quand vos attaques arriveront (actuel : ${numeral(Utils.terrain).format()} cm²)"/></td><td class="right">Terrain</td>${colonnes((c) => `<td><input type="text" class="o_mfTerrainCible" size="10" data-pseudo="${Utils.echapper(c.pseudo)}" value="${c.terrainImpact != null ? c.terrainImpact : c.terrain}" title="Terrain de la cible quand vos attaques arriveront (API : ${numeral(c.terrain).format()} cm², mis à jour toutes les heures). A baisser si un allié la floode avant vous."/></td>`)}</tr>
            <tr><td></td><td class="right">Trajet</td>${colonnes((c) => `<td>${Utils.intToTime(c.tempsParcours)}</td>`)}</tr>
            </table>
            <p class="reduce">Armée : ${total == null ? "chargement…" : numeral(total).format()} - Réserve <input type="text" id="o_mfReserve" size="8" value="${this._reserve}" title="Unités gardées à la maison (par défaut : vos antisondes terrain + dôme des préférences)"/> = <span class="gras">${total == null ? "…" : numeral(Math.max(0, total - this._reserve)).format()}</span> unités disponibles
            <br/>${creneaux} créneau${creneaux > 1 ? "x" : ""} d'attaque libre${creneaux > 1 ? "s" : ""} sur ${monProfil.niveauRecherche[RECH.VITESSE_ATTAQUE] + 1} <a href="#" id="o_mfActualiser" title="Relire votre armée et vos attaques en cours">(actualiser)</a></p>`);
        return this;
    }
    /**
    * Calcule et affiche le plan.
    *
    * @method simuler
    */
    simuler()
    {
        if(!this._unites){
            this._resultats = [];
            this._plan = null;
            $("#o_mfResultats").empty();
            $("#o_mfRecap").html("<em>Chargement de votre armée…</em>");
            $("#o_mfPreparer").prop("disabled", true);
            return this;
        }
        let calcul = MultiFlood.planifier({
            cibles : this._cibles,
            terrainMoi : this._terrainMoi != null ? this._terrainMoi : Utils.terrain,
            terrainActuel : Utils.terrain,
            unites : this._unites,
            reserve : this._reserve,
            creneaux : this._creneaux(),
            toutEnvoyer : $("#o_mfToutEnvoyer").is(":checked")
        });
        this._resultats = calcul.resultats;
        this._plan = MultiFlood.creerPlan(calcul.resultats);
        this.afficherResultats(calcul);
        return this;
    }
    /**
    * Un tableau par cible (attaques, troupes, terrains, prise) puis le récapitulatif.
    *
    * @method afficherResultats
    * @param {Object} calcul résultat de MultiFlood.planifier
    */
    afficherResultats(calcul)
    {
        $("#o_mfResultats").html(this._htmlResultats(calcul.resultats));
        let attaques = calcul.resultats.reduce((l, r) => l.concat(r.attaques), []);
        $("#o_mfPreparer").prop("disabled", !attaques.length);
        $("#o_mfRecap").html(this._recapitulatif(calcul, attaques));
        return this;
    }
    /**
    * Tableaux des résultats par cible, zébrés de façon continue d'un tableau à l'autre.
    *
    * @private
    * @method _htmlResultats
    * @param {Array} resultats
    */
    _htmlResultats(resultats)
    {
        let html = "", indice = 0, rangLigne = 0;
        const composition = (unites) => unites.map((n, i) => n ? numeral(n).format() + " " + NOM_UNITE[i + 1] : "").filter((t) => t).join(", ");
        // zébrage continu d'un tableau à l'autre : une ligne sur deux en comptant toutes les lignes des tableaux
        const tr = (classe = "") => {
            const classes = [classe, rangLigne++ % 2 ? "" : "o_zebre"].filter((c) => c).join(" ");
            return classes ? `<tr class="${classes}">` : "<tr>";
        };
        resultats.forEach((r) => {
            let pseudo = Utils.echapper(r.cible.pseudo);
            html += `<table class="o_mfResultatCible o_maxWidth o_marginT15 centre" cellspacing="0">
                <thead><tr class="gras"><td>${pseudo} <span class="reduce">(${Utils.intToTime(r.cible.tempsParcours)})</span></td><td class="right">Troupes</td><td class="right">Mon terrain</td><td class="right">Terrain de ${pseudo}</td><td class="right">Prise</td><td></td></tr></thead><tbody>`;
            if(r.tropHaute)
                html += `${tr()}<td colspan="6" class="red"><em>Le terrain de la cible est trop haut (plus du triple du vôtre).</em></td></tr>`;
            else if(r.tropBasse)
                html += `${tr()}<td colspan="6" class="red"><em>Le terrain de la cible est trop bas (moins de la moitié du vôtre).</em></td></tr>`;
            else if(!r.attaques.length)
                html += `${tr()}<td colspan="6"><em>Plus d'unités ou de créneaux d'attaque disponibles.</em></td></tr>`;
            else{
                r.attaques.forEach((a, i) => {
                    html += `${tr()}<td class="left">Attaque ${i + 1} <span class="reduce">(${a.pct}%)</span></td><td class="right" title="${Utils.echapper(composition(a.unites))}">${numeral(a.troupes).format()}</td><td class="right">${numeral(a.tdcAttAvant).format()}</td><td class="right">${numeral(a.tdcCibleAvant).format()}</td><td class="right">${numeral(a.prise).format()}</td><td><a href="#" class="o_mfOuvrir" data-index="${indice++}" title="Ouvrir la page d'attaque du jeu avec cette armée pré-remplie">Ouvrir</a></td></tr>`;
                });
                html += `${tr("gras")}<td class="left">Résultat</td><td></td><td class="right">${numeral(r.tdcAttFin).format()}</td><td class="right">${numeral(r.tdcCibleFin).format()}</td><td class="right green">+${numeral(r.attaques.reduce((s, a) => s + a.prise, 0)).format()}</td><td></td></tr>`;
            }
            html += `</tbody></table>`;
        });
        return html;
    }
    /**
    * Phrase de récapitulatif du plan, ou raison pour laquelle aucune attaque n'est possible.
    *
    * @private
    * @method _recapitulatif
    * @param {Object} calcul résultat de MultiFlood.planifier
    * @param {Array} attaques toutes les attaques du plan
    */
    _recapitulatif(calcul, attaques)
    {
        let nbCibles = calcul.resultats.filter((r) => r.attaques.length).length,
            troupes = attaques.reduce((s, a) => s + a.troupes, 0), prise = attaques.reduce((s, a) => s + a.prise, 0);
        if(attaques.length)
            return `Ce flood demande <span class="gras">${attaques.length} attaque${attaques.length > 1 ? "s" : ""}</span> sur ${nbCibles} cible${nbCibles > 1 ? "s" : ""} et <span class="gras">${numeral(troupes).format()}</span> de vos ${numeral(calcul.disponible).format()} unités disponibles pour <span class="gras green">+${numeral(prise).format()} cm²</span>.`;
        if(!calcul.resultats.length)
            return "<em>Ajoutez une à trois cibles.</em>";
        if(calcul.resultats.every((r) => r.tropHaute || r.tropBasse))
            return "<em>Aucune attaque possible : toutes les cibles sont hors de portée.</em>";
        if(!calcul.disponible)
            return "<em>Aucune unité disponible (armée vide ou entièrement en réserve).</em>";
        if(!this._creneaux())
            return "<em>Aucun créneau d'attaque libre.</em>";
        return "";
    }
}
