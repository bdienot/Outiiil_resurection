/*
 * boite/CombatTrajet.js
 * Onglet Temps de trajet de la boîte Combat : temps de trajet, heures de capture et estimation de la vitesse d'attaque.
 * Extrait de boite/Combat.js (Hraesvelg) ; heures de capture et estimation de vitesse d'attaque
 * adaptées de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Onglet Temps de trajet : calculatrice des temps de trajet d'un joueur vers des joueurs ou des alliances
* (avec heures de retour en loge et de lancement pour une capture) et estimation de la vitesse d'attaque d'un ennemi.
*
* @class OngletTrajet
* @constructor
* @param {jQuery} panneau panneau de l'onglet
*/
class OngletTrajet
{
    constructor(panneau)
    {
        this._panneau = panneau;
    }
    /**
    * Construit l'onglet dans son panneau.
    *
    * @method afficher
    */
    afficher()
    {
        this._panneau.append(`<table id="o_calculatriceCombat" class="centre">
            <thead><tr><th id="o_placementJ" class="cursor" colspan="2">${IMG_FLECHE} Joueur 1 ${IMG_FLECHE}</th><th></th><th>Joueur ou Alliance</th></tr></thead>
            <tr><td></td><td><input type="text" id="o_pseudoTemps" placeholder="Pseudo"/></td><td>-></td><td><input type="text" id="o_cibleJoueurTemps" placeholder="Pseudo1, Pseudo2..."/> <input type="text" id="o_cibleTagTemps" placeholder="tag1, tag2..."/></td></tr>
            <tr><td>Vitesse d'attaque</td><td><input type="number" id="o_vaTemps" value="0" min="0" max="50"/></td><td></td><td></td></tr>
            <tr><td>Dernier mouvement</td><td><input id="o_dernierMvt" placeholder="JJ-MM-AAAA HH:mm" title="Heure à laquelle le Joueur 1 a touché un de vos alliés pour la dernière fois (à peu près son heure de redépart)"/></td><td></td><td><button id="o_calculerTemps">Calculer</button></td></tr>
            <tr><td>Délai capture (min)</td><td><input type="number" id="o_delaiCapture" value="1" min="0" max="60" title="Combien de temps après son retour en loge vous voulez arriver"/></td><td></td><td></td></tr>
            <tr class="reduce"><td colspan="4"><em>Le temps maximal d'un trajet est de <span id="o_indicationTemps">${this.calculerLimiteTemps(0)}</span>.</em></td></tr>
            </table>
            <hr/>
            <table id="o_estimateurVa" class="centre">
            <thead><tr><th colspan="4">Estimer la vitesse d'attaque (2 attaques consécutives)</th></tr></thead>
            <tr><td>Ennemi</td><td><input type="text" id="o_estVaEnnemi" placeholder="Pseudo"/></td><td></td><td></td></tr>
            <tr><td>1re cible touchée</td><td><input type="text" id="o_estVaCible1" placeholder="Pseudo"/></td><td>à</td><td><input id="o_estVaHeure1" placeholder="JJ-MM-AAAA HH:mm"/></td></tr>
            <tr><td>2e cible touchée</td><td><input type="text" id="o_estVaCible2" placeholder="Pseudo"/></td><td>à</td><td><input id="o_estVaHeure2" placeholder="JJ-MM-AAAA HH:mm"/></td></tr>
            <tr><td>Temps en loge (s)</td><td><input type="number" id="o_estVaLoge" value="0" min="0" max="600" title="Optionnel : temps passé en loge entre les deux attaques (0 = relance immédiate)"/></td><td></td><td><button id="o_estVaEstimer">Estimer</button></td></tr>
            <tr id="o_estVaResultatRow" class="reduce" style="display:none"><td colspan="4"><span id="o_estVaResultatText"></span> <button id="o_estVaUtiliser" style="display:none">Utiliser cette va</button></td></tr>
            </table>`);
        return this.evenements();
    }
    /**
    * Evénements de l'onglet.
    *
    * @method evenements
    */
    evenements()
    {
        $("#o_placementJ").click(() => {this.basculerJoueur1();});
        this._autocompletions();
        $("#o_dernierMvt, #o_estVaHeure1, #o_estVaHeure2").datetimepicker({
            ...DATEPICKER_OPTION, dateFormat : "dd-mm-yy", timeFormat : "HH:mm", timeText : "Horaire", hourText : "Heure", minuteText : "Minute"
        });
        $("#o_vaTemps").on("input", (e) => {$("#o_indicationTemps").text(this.calculerLimiteTemps($(e.currentTarget).val()));});
        $("#o_calculerTemps").click(() => {
            this.lancerCalcul();
            return false;
        });
        // estimation de la vitesse d'attaque
        $("#o_estVaEstimer").click(() => {
            this.lancerEstimation();
            return false;
        });
        $("#o_estVaUtiliser").click(() => {
            this.utiliserVaEstimee();
            return false;
        });
        return this;
    }
    /**
    * Joueur 1 : place le joueur et sa vitesse d'attaque, ou vide les champs s'ils y sont déjà.
    *
    * @method basculerJoueur1
    */
    basculerJoueur1()
    {
        const dejaPlace = $("#o_pseudoTemps").val() == monProfil.pseudo, va = dejaPlace ? 0 : monProfil.niveauRecherche[RECH.VITESSE_ATTAQUE];
        $("#o_pseudoTemps").val(dejaPlace ? "" : monProfil.pseudo);
        $("#o_vaTemps").val(va);
        $("#o_indicationTemps").text(this.calculerLimiteTemps(va));
        return this;
    }
    /**
    * Autocomplétion des pseudos et des listes de cibles (joueurs, tags).
    *
    * @private
    * @method _autocompletions
    */
    _autocompletions()
    {
        BoiteCombat.autocompleteJoueur("#o_pseudoTemps, #o_estVaEnnemi, #o_estVaCible1, #o_estVaCible2");
        this._autocompleteListe("#o_cibleJoueurTemps", (data) => Utils.extraitRecherche(data, true, false), "value", 2);
        this._autocompleteListe("#o_cibleTagTemps", (data) => Utils.extraitRecherche(data, false), "tag", 0).data("ui-autocomplete")._renderItem = (ul, item) => {
            return $("<li>").append(`<a>${item.value_avec_html}</a>`).appendTo(ul);
        };
        return this;
    }
    /**
    * Autocomplétion d'une liste séparée par des virgules : seul le dernier terme est recherché et remplacé.
    *
    * @private
    * @method _autocompleteListe
    * @param {String} selecteur
    * @param {Function} extraire (data) -> propositions, à partir du résultat de Alliance.rechercher
    * @param {String} champ propriété de la proposition choisie à écrire (value ou tag)
    * @param {Integer} minLength
    */
    _autocompleteListe(selecteur, extraire, champ, minLength)
    {
        return $(selecteur).autocomplete({
            source : (request, response) => {Alliance.rechercher(request.term.split(/,\s*/g).pop()).then((data) => {response(extraire(data));});},
            position : {my : "left top-6", at : "left bottom"},
            minLength,
            focus : () => false,
            select : function(event, ui){
                let terms = this.value.split(/,\s*/g);
                terms.pop();
                terms.push(ui.item[champ], "");
                this.value = terms.join(", ");
                return false;
            }
        });
    }
    /**
    * Liste saisie « a, b, c » sans les termes vides.
    *
    * @private
    * @method _lireListe
    * @param {String} selecteur
    * @return {Array} termes
    */
    _lireListe(selecteur)
    {
        return $(selecteur).val().split(/,\s*/).map((t) => t.trim()).filter((t) => t);
    }
    /**
    * Bouton « Calculer » : lit le formulaire et lance le calcul des temps de trajet.
    *
    * @method lancerCalcul
    */
    lancerCalcul()
    {
        let ref = new Joueur({pseudo : $("#o_pseudoTemps").val().trim()});
        ref.niveauRecherche[RECH.VITESSE_ATTAQUE] = parseInt($("#o_vaTemps").val()) || 0;
        // si pas de referentiel on ne peut rien calculer
        if(!ref.pseudo){
            $.toast({...TOAST_ERROR, text : "Le joueur 1 n'est pas renseigné."});
            return this;
        }
        let joueurs = this._lireListe("#o_cibleJoueurTemps").map((pseudo) => new Joueur({pseudo})),
            alliances = this._lireListe("#o_cibleTagTemps").map((tag) => new Alliance({tag}));
        if(!joueurs.length && !alliances.length){
            $.toast({...TOAST_ERROR, text : "Vous n'avez pas renseigné de joueur ni d'alliance pour lancer le calcul."});
            return this;
        }
        let delai = parseInt($("#o_delaiCapture").val(), 10);
        if(isNaN(delai) || delai < 0) delai = 1;
        if(!$("#o_infosTemps").length) this.afficherTemps();
        this.calculerTemps(ref, joueurs, alliances, $("#o_dernierMvt").val(), delai * 60);
        return this;
    }
    /**
    * Bouton « Estimer » : lit le formulaire et lance l'estimation de la vitesse d'attaque.
    *
    * @method lancerEstimation
    */
    lancerEstimation()
    {
        let pseudos = [$("#o_estVaEnnemi").val().trim(), $("#o_estVaCible1").val().trim(), $("#o_estVaCible2").val().trim()],
            heure1 = $("#o_estVaHeure1").val(), heure2 = $("#o_estVaHeure2").val(), loge = parseInt($("#o_estVaLoge").val(), 10);
        if(isNaN(loge) || loge < 0) loge = 0;
        if(pseudos.some((p) => !p) || !heure1 || !heure2){
            $.toast({...TOAST_ERROR, text : "Le pseudo de l'ennemi, ceux des 2 cibles et leurs heures de touche sont requis."});
            return this;
        }
        return this.estimerVitesseAttaque(pseudos, heure1, heure2, loge);
    }
    /**
    * Bouton « Utiliser cette va » : reporte la vitesse estimée (et l'ennemi si le joueur 1 est vide) dans la calculatrice.
    *
    * @method utiliserVaEstimee
    */
    utiliserVaEstimee()
    {
        let va = $("#o_estVaUtiliser").data("va"), ennemi = $("#o_estVaUtiliser").data("ennemi");
        if(va === undefined) return this;
        $("#o_vaTemps").val(va);
        $("#o_indicationTemps").text(this.calculerLimiteTemps(va));
        if(ennemi && !$("#o_pseudoTemps").val()) $("#o_pseudoTemps").val(ennemi);
        return this;
    }
    calculerLimiteTemps(va)
    {
        return Utils.intToTime(Math.pow(0.9, va) * 637200);
    }
    /**
    * Estime la vitesse d'attaque d'un ennemi d'après deux attaques consécutives sur deux joueurs.
    * Les positions viennent de l'export de l'API Fourmizzz.
    *
    * @method estimerVitesseAttaque
    * @param {Array} pseudos [ennemi, cible 1, cible 2]
    */
    estimerVitesseAttaque(pseudos, heure1, heure2, loge)
    {
        $("#o_estVaEstimer").prop("disabled", true);
        $("#o_estVaUtiliser").hide();
        $("#o_estVaResultatText").text("Chargement des données de l'API Fourmizzz…");
        $("#o_estVaResultatRow").show();
        Promise.all(pseudos.map((p) => ApiFourmizzz.joueur(p))).then((joueurs) => {
            let manquant = pseudos.filter((p, i) => !joueurs[i]);
            if(manquant.length)
                return this.afficherResultatVa({erreur : `Joueur${manquant.length > 1 ? "s" : ""} introuvable${manquant.length > 1 ? "s" : ""} : ${manquant.join(", ")}.`});
            let resultat = Trajet.estimerVitesseAttaque(joueurs[0], joueurs[1], joueurs[2], moment(heure1, "DD-MM-YYYY HH:mm"), moment(heure2, "DD-MM-YYYY HH:mm"), loge);
            resultat.ennemi = joueurs[0].pseudo;
            this.afficherResultatVa(resultat);
        }, (erreur) => {
            console.warn(erreur);
            this.afficherResultatVa({erreur : "Impossible de récupérer les données de l'API Fourmizzz."});
        }).then(() => {$("#o_estVaEstimer").prop("disabled", false);});
        return this;
    }
    afficherResultatVa(resultat)
    {
        if(resultat.erreur){
            $("#o_estVaResultatText").html(`<span class="red">${Utils.echapper(resultat.erreur)}</span>`);
            $("#o_estVaUtiliser").hide();
        }else{
            $("#o_estVaResultatText").html(`Vitesse d'attaque estimée : <strong>${resultat.va.toFixed(2)}</strong> (arrondi : <strong>${resultat.arrondi}</strong>)`);
            $("#o_estVaUtiliser").data("va", resultat.arrondi).data("ennemi", resultat.ennemi || "").show();
        }
        $("#o_estVaResultatRow").show();
        return this;
    }
    /**
    * Temps de trajet du joueur 1 vers chaque cible. Si un dernier mouvement est saisi : heure de retour
    * en loge du joueur 1 s'il attaque cette cible, et (si le joueur 1 n'est pas vous) heure à laquelle
    * lancer depuis votre loge pour le toucher « délai » après son retour.
    * Coordonnées, profils et membres d'alliance viennent de l'export public de l'API.
    *
    * @method calculerTemps
    */
    async calculerTemps(ref, joueurs, alliances, dernierMvt = "", delaiCapture = 60)
    {
        try{
            const moi = ref.estJoueurCourant();
            const [profilRef, ...valeurs] = await Promise.all([moi ? null : ref.getProfil(), ...joueurs.map((j) => j.getProfil()), ...alliances.map((a) => a.getMembres())]);
            // charge les donnes du ref
            if(moi){
                ref.x = monProfil.x;
                ref.y = monProfil.y;
            }else if(!ref.chargerProfil(profilRef)){
                $.toast({...TOAST_ERROR, text : `Le joueur ${Utils.echapper(ref.pseudo)} est introuvable.`});
                return;
            }
            // viser soi-même n'a pas de sens : pas d'heure de lancement si le joueur 1 est vous
            const capture = {
                depart : dernierMvt ? moment(dernierMvt, "DD-MM-YYYY HH:mm") : null,
                delai : delaiCapture,
                tempsMoiVersRef : !moi && ref.x >= 0 && ref.y >= 0 ? monProfil.getTempsParcours2(ref) : null,
                maintenant : moment()
            };
            const rows = this._lignesTemps(ref, joueurs, valeurs.slice(0, joueurs.length), valeurs.slice(joueurs.length), capture);
            // affichage du tableau des distances
            $("#o_infosTemps").DataTable().clear().rows.add(rows).draw();
        }catch(erreur){
            console.warn(erreur);
            $.toast({...TOAST_ERROR, text : "Impossible de récupérer les données de l'API Fourmizzz."});
        }
    }
    /**
    * Lignes du tableau des temps : joueurs trouvés puis membres des alliances.
    *
    * @private
    * @method _lignesTemps
    * @param {Joueur} ref joueur 1, position chargée
    * @param {Array} joueurs cibles
    * @param {Array} profils profils des cibles (même ordre)
    * @param {Array} membres membres de chaque alliance (même ordre que les alliances)
    * @param {Object} capture {depart, delai, tempsMoiVersRef, maintenant}
    * @return {Array} éléments tr
    */
    _lignesTemps(ref, joueurs, profils, membres, capture)
    {
        const rows = [];
        // on calcule les temps de trajet vers les joueurs
        joueurs.forEach((joueur, i) => {
            if(!joueur.chargerProfil(profils[i]))
                $.toast({...TOAST_WARNING, text : `Le joueur ${Utils.echapper(joueur.pseudo)} est introuvable.`});
            else
                rows.push(this._ligneTemps(joueur.pseudo, joueur.terrain, ref.getTempsParcours2(joueur), capture));
        });
        // on calcule les temps de trajet vers les membres des alliances
        for(const liste of membres)
            for(const membre of (liste || []))
                rows.push(this._ligneTemps(membre.pseudo, membre.field, ref.getTempsParcours(membre.x, membre.y), capture));
        return rows;
    }
    /**
    * Une ligne du tableau des temps, colorée selon que la capture est encore faisable ou non.
    *
    * @private
    * @method _ligneTemps
    */
    _ligneTemps(pseudo, terrain, tempsP, {depart, delai, tempsMoiVersRef, maintenant})
    {
        const format = "D MMM à HH[h]mm[m]ss[s]";
        let capture = Trajet.capture(depart, tempsP, delai, tempsMoiVersRef, maintenant),
            classe = capture.faisable == null ? "" : (capture.faisable ? "o_capFaisable" : "o_capTropTard");
        return $(`<tr class="${classe}"><td>${Utils.echapper(pseudo)}</td><td>${numeral(terrain).format()}</td><td>${Utils.intToTime(tempsP)}</td><td>${capture.retour ? capture.retour.format(format) : ""}</td><td>${capture.lancer ? capture.lancer.format(format) : ""}</td></tr>`)[0];
    }
    afficherTemps()
    {
        $("#o_calculatriceCombat").after(`<br/><table id='o_infosTemps'><thead><tr><th>Pseudo</th><th>Terrain</th><th>Temps de trajet</th><th>Retour le</th><th>Lancer à</th></tr></thead></table>`);
        $("#o_infosTemps").DataTable({
            bInfo : false,
            bAutoWidth : false,
            dom : "Bfrtip",
            buttons : ["copyHtml5", "csvHtml5", "excelHtml5"],
            pageLength: 15,
            responsive : true,
            order : [[1, "desc"]],
            language : {
                zeroRecords : "Aucune information trouvée",
                infoEmpty : "Aucun enregistrement",
                infoFiltered : "(Filtré par _MAX_ enregistrements)",
                search : "Rechercher : ",
                paginate : {
                    previous : "Préc.",
                    next : "Suiv."
                }
            },
            columnDefs : [
                {type : "quantite-grade", targets : 1, visible: false},
                {type : "moment-D MMM YYYY", targets : [3, 4]},
                {type : "time-unformat", targets : 2},
            ],
            rowCallback : (row, data, index) => {
                // zébrage ; vert (encore jouable) et rouge (heure de lancement passée) : classes o_capFaisable et o_capTropTard de css/outiiil.css
                $(row).css("background-color", $(row).is(".o_capFaisable, .o_capTropTard") ? "" : (index % 2 == 0 ? "inherit" : "var(--o-couleur2)"));
            }
        });
        return this;
    }
}
