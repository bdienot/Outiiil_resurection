/*
 * page/Attaquer.js
 * Page ennemie.php (attaque) : attaques en cours, préparation et envoi du flood.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour les pages d'attaques.
*
* @class PageAttaquer
* @constructor
*/
class PageAttaquer
{
    constructor(boiteComptePlus)
    {
        /**
        * Accés à la boite compte+
        */
        this._boiteComptePlus = boiteComptePlus;
        this._nbAttaque = Utils.placesRestantes("attaque", $("#centre").text());
        this._cible = new Joueur({pseudo : $("input[name=pseudoCible]").val()});
        /**
        * Armee.
        */
        this._armee = null;
    }
    executer()
    {
        if($("#tabChoixArmee").length){
            // récupération de l'armée
            this._armee = new Armee({unite : this.extraitArmee()});
            this.majStatistique(this._armee);
            // ajoute event
            $("input[id^=unite]").on("input", (e) => {this.majStatistique();});
            // on recupére le profil du joueur pour les coordonnées
            this._cible.getProfil().then((data) => {
                this._cible.chargerProfil(data);
                // affichage des options avancées de lancement de l'armée
                this.ajouterOption();
                // ajoute des outils de floods
                this.formulaireFlood();
            });
        }
        if(!Utils.comptePlus) this.plus();
        // après la lecture de l'armée de la page : le pré-remplissage ne doit pas la fausser
        this.suivreMultiFlood();
        return this;
    }
    /**
    * Multi-flood préparé dans la boîte d'attaque : prend en compte l'attaque que le joueur vient de valider,
    * puis pré-remplit le formulaire du jeu avec la suivante (ou propose d'ouvrir la page de sa cible).
    * Rien n'est envoyé par l'extension : le joueur valide lui-même le formulaire du jeu.
    * Adapté du multi-flood de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
    *
    * @private
    * @method suivreMultiFlood
    */
    suivreMultiFlood()
    {
        let plan = MultiFlood.lirePlan();
        if(!plan) return this;
        const idPage = parseInt(new URLSearchParams(location.search).get("Attaquer")) || 0,
            bouton = $("input[name='ChoixArmee']").last(), formulaire = bouton.closest("form");
        // résultat de l'attaque validée juste avant (réponse du jeu affichée sur cette page)
        if(plan.envoi != null){
            const attaqueEnvoyee = plan.attaques[plan.envoi];
            MultiFlood.confirmerEnvoi(plan, !!attaqueEnvoyee && attaqueEnvoyee.idCible == idPage && ($("#centre").text() + " " + $("center").text()).includes("Vos troupes sont en marche"));
        }
        const indice = MultiFlood.prochaine(plan), total = plan.attaques.length, validees = plan.attaques.filter((a) => a.statut === "envoyee").length;
        if(indice < 0){
            MultiFlood.supprimerPlan();
            this.afficherBandeauMultiFlood(`Multi-flood terminé : ${total} attaque${total > 1 ? "s" : ""} validée${total > 1 ? "s" : ""}.`, false);
            return this;
        }
        plan.courante = indice;
        MultiFlood.enregistrerPlan(plan);
        const attaque = plan.attaques[indice], pseudo = Utils.echapper(attaque.pseudo),
            entete = `Multi-flood : attaque ${indice + 1}/${total} (n° ${attaque.numeroCible} sur ${pseudo}, ${numeral(attaque.troupes).format()} unités)${validees ? `, ${validees} déjà validée${validees > 1 ? "s" : ""}` : ""}.`;
        // autre cible, ou formulaire absent : lien vers la page d'attaque de la cible
        if(attaque.idCible != idPage || !formulaire.length || !$("input[id^='unite']").length){
            this.afficherBandeauMultiFlood(`${entete} <a href="#" id="o_mfSuivante" data-id="${parseInt(attaque.idCible)}">Ouvrir la page d'attaque de ${pseudo}</a>`);
            return this;
        }
        // pré-remplissage des champs du formulaire du jeu, par nom d'unité
        const voulu = MultiFlood.unitesParNom(attaque.unites), disponible = this._armee ? this._armee.unite : null, problemes = [], places = {};
        $("input[id^='unite']").each((i, elt) => {
            const nom = $(elt).parent().parent().find("td:first").text().trim(), nombre = voulu[nom] || 0, idx = NOM_UNITE.indexOf(nom) - 1;
            places[nom] = true;
            $(elt).val(nombre);
            if(nombre && disponible && idx >= 0 && disponible[idx] < nombre)
                problemes.push(`${numeral(nombre - disponible[idx]).format()} ${NOM_UNITE[idx + 1]} manquante(s)`);
        });
        for(const nom in voulu)
            if(voulu[nom] && !places[nom])
                problemes.push(`${numeral(voulu[nom]).format()} ${nom} sans champ sur la page`);
        if($("#lieu option[value='1']").length) $("#lieu").val("1");
        this.majStatistique();
        this.afficherBandeauMultiFlood(`${entete}<br/>L'armée est pré-remplie au terrain de chasse : vérifiez-la puis validez avec le bouton du jeu.${problemes.length ? `<br/><span class="red">Attention : ${Utils.echapper(problemes.join(", "))}. Votre armée a changé depuis le calcul du plan.</span>` : ""}`);
        // le joueur valide le formulaire du jeu : la page suivante dira si l'attaque est partie
        // (seulement si l'armée envoyée est bien celle du plan : pas une sonde lancée entre-temps)
        const surEnvoi = () => {
            const p = MultiFlood.lirePlan(), conforme = $("input[id^='unite']").toArray().every((elt) => (numeral($(elt).val()).value() || 0) == (voulu[$(elt).parent().parent().find("td:first").text().trim()] || 0));
            if(p){
                p.envoi = conforme ? indice : null;
                MultiFlood.enregistrerPlan(p);
            }
        };
        formulaire.on("submit.o_mf", surEnvoi);
        bouton.on("click.o_mf", surEnvoi);
        return this;
    }
    /**
    * Bandeau de suivi du multi-flood, au-dessus du formulaire d'attaque.
    *
    * @private
    * @method afficherBandeauMultiFlood
    */
    afficherBandeauMultiFlood(html, avecAbandon = true)
    {
        $("#o_mfBandeau").remove();
        const bandeau = $(`<div id="o_mfBandeau" class="centre ligne_paire">${html}${avecAbandon ? ` - <a href="#" id="o_mfAbandon">Abandonner le multi-flood</a>` : ""}</div>`),
            formulaire = $("input[name='ChoixArmee']").last().closest("form");
        if(formulaire.length)
            formulaire.before(bandeau);
        else
            $("#centre").prepend(bandeau);
        bandeau.on("click", "#o_mfSuivante", (e) => {
            Utils.naviguer(`ennemie.php?Attaquer=${parseInt($(e.currentTarget).attr("data-id"))}&lieu=1`);
            return false;
        });
        bandeau.on("click", "#o_mfAbandon", () => {
            MultiFlood.supprimerPlan();
            $("input[name='ChoixArmee']").off(".o_mf").closest("form").off(".o_mf");
            bandeau.remove();
            return false;
        });
        return this;
    }
    extraitArmee()
    {
        let unites = {};
        $("input[id^='unite']").each((i, elt) => {unites[$(elt).parent().parent().find("td:first").text()] = numeral($(elt).val()).value();});
        return unites;
    }
    /**
    * Affiche les données de l'armée selectionné.
    *
    * @private
    * @method majStatistique
    */
    majStatistique(armee = null)
    {
        let tmp = armee ? armee : new Armee({unite : this.extraitArmee()}), html = `<table id="o_tableStatArmee" cellspacing=0>
            <tr class="gras centre"><td></td><td>HB</td><td>AB</td></tr>
            <tr><td>${IMG_VIE}</td><td>${numeral(tmp.getBaseVie()).format()}</td><td>${numeral(tmp.getTotalVie(monProfil.niveauRecherche[RECH.BOUCLIER])).format()}</td></tr>
            <tr><td>${IMG_ATT}</td><td>${numeral(tmp.getBaseAtt()).format()}</td><td>${numeral(tmp.getTotalAtt(monProfil.niveauRecherche[RECH.ARMES])).format()}</td></tr>
            <tr><td>${IMG_DEF}</td><td>${numeral(tmp.getBaseDef()).format()}</td><td>${numeral(tmp.getTotalDef(monProfil.niveauRecherche[RECH.ARMES])).format()}</td></tr>
            <tr><td><img alt="Nombre" src="images/icone/fourmi.png" height="18"/></td><td colspan="2" class="centre">${numeral(tmp.getSommeUnite()).format()}</td></tr>
            </table>`;
        $("#formulaireChoixArmee fieldset:eq(1)").tooltip({
            position : {my : "left+10", at : "right center"},
            content : html,
            items : "fieldset",
            hide : {effect: "fade", duration: 10},
            tooltipClass : "ui-tooltip-right ui-tooltip-brown ui-tooltip-lightBrown"
        }).tooltip("open");
        $("#formulaireChoixArmee fieldset:eq(1)").off("mouseout.o_stat focusout.o_stat").on("mouseout.o_stat focusout.o_stat", (e) => {e.stopImmediatePropagation();});
    }
    ajouterOption()
    {
        // on deplace le bouton standarf à droite
        $("input[name='ChoixArmee']").unwrap().wrap("<div id='o_btnLancer' class='right'></div>");
        // Ajout du bouton pour la synchro simple
        // Ajout du temps de trajet
        const nbSonde = monProfil.parametre["uniteSonde"].valeur,
            titreSynchro = "Attend le temps nécessaire pour que l'attaque arrive sur une minute pleine (utile pour synchroniser plusieurs attaques avec des alliés).",
            titreSonde = `Envoie ${Utils.echapper(nbSonde)} unité(s) de la première espèce disponible (réglable dans Préférences → Général), synchronisée sur la minute pleine.`,
            titreSondeDirect = "Comme Sonder, mais envoie immédiatement, sans attendre la minute pleine.";
        $("#o_btnLancer").before(`<div id="o_btnSynchro"><button id='o_synchro' class="o_button f_info" title="${titreSynchro}">Synchroniser</button><button id='o_sonder' class="o_button f_error" title="${titreSonde}">Sonder</button><button id='o_sonderDirect' class="o_button f_error" title="${titreSondeDirect}">Sonder direct</button></div>`).after(`<p class="centre reduce ligne_paire">Votre armée rentrera le <span id="o_retourArmee" class="gras">${moment().add(monProfil.getTempsParcours2(this._cible), 's').format("D MMM à HH[h]mm[m]ss[s]")}</span> (RC : <span id="o_retourArmeeRC" class="gras">${Utils.roundMinute(monProfil.getTempsParcours2(this._cible)).format("D MMM à HH[h]mm")}</span>).</p>`);
        $("#o_synchro").click((e) => {
            e.preventDefault();
            $("#o_btnSynchro button").prop("disabled", true);
            this.lancerSynchro(monProfil.attenteSynchro(this._cible));
            return false;
        });
        // prépare le formulaire pour une sonde : première espèce disponible × paramètre « Sonde vers l'ennemi »
        const remplirSonde = () => {
            let premiereUnite = true;
            $("#lieu").val(3);
            for(let i = 1 ; i < 15 ; i++)
                if($("#unite" + i).length){
                    $("#unite" + i).val(premiereUnite ? monProfil.parametre["uniteSonde"].valeur : 0);
                    premiereUnite = false;
                }
        };
        // Sonde synchronisée sur la minute pleine
        $("#o_sonder").click((e) => {
            e.preventDefault();
            $("#o_btnSynchro button").prop("disabled", true);
            remplirSonde();
            this.lancerSynchro(monProfil.attenteSynchro(this._cible));
            return false;
        });
        // Sonde envoyée immédiatement
        $("#o_sonderDirect").click((e) => {
            e.preventDefault();
            $("#o_btnSynchro button").prop("disabled", true);
            remplirSonde();
            $("input[name='ChoixArmee']").click();
            return false;
        });
        $("#o_btnSynchro button").tooltip({tooltipClass : "warning-tooltip", position : {my : "center bottom-10", at : "center top"}, hide : {effect : "fade", duration : 10}});
        Utils.incrementTime(monProfil.getTempsParcours2(this._cible), "o_retourArmee", "o_retourArmeeRC");
    }
    lancerSynchro(attente)
    {
        // Affichage du compte à rebours
        $("#formulaireChoixArmee fieldset:eq(1)").append(`<p class="centre">Synchronisation en cours, veuillez attendre : <span id='o_decSyncA'></span>.</p>`);
        Utils.decreaseTime(attente, "o_decSyncA");
        setTimeout(() => {$("input[name='ChoixArmee']").click();}, attente * 1000);
    }
    /**
    * Formulaire de lancemenet de flood.
    *
    * @private
    * @method formulaireFlood
    */
    formulaireFlood()
    {
        let methode = monProfil.parametre["methodeFlood"].valeur;
        $(".simulateur:eq(0)").append(`<fieldset id='o_prepaFlood' class='centre'><legend><span class='titre'>Lanceur de Flood</span></legend>
            <table id='o_simulationFlood' class='o_maxWidth' cellspacing=0>
            <tr class='gras'><td>Etape</td><td>Troupes</td><td>Supp.*</td><td>Mon Terrain</td><td>${this._cible.pseudo} (${Utils.intToTime(monProfil.getTempsParcours2(this._cible))})</td></tr>
            <tr><td><select id='o_methodeFlood'>${METHODE_FLOOD.map((nom, i) => `<option value='${i}' ${methode == i ? "selected" : ""}>${nom}</option>`).join("")}</select></td><td colspan="2"></td><td><input value='${Utils.terrain}' size='12' id='o_floodTDCA'/></td><td><input value='${this._cible.terrain}' size='12' id='o_floodTDCB'/></td></tr>
            <tr><td>Antisonde (<span id="o_pourcentAttaque0">0</span>%)</td><td><input value='0' size='12' id='o_floodAntiSonde'/></td><td></td><td>${numeral(Utils.terrain).format()}</td><td>${numeral(this._cible.terrain).format()}</td></tr>
            <tr class="gras reduce"><td colspan="3"></td><td><span id="o_supprimeAttaque" class="souligne cursor" ${methode == 1 ? "style=display:none;" : ""}>Supprimer une attaque</span></td><td><span id="o_ajouteAttaque" class="souligne cursor" ${methode == 1 ? "style=display:none;" : ""}>Ajouter une attaque</span></td></tr>
            </table>
            <button id='o_lanceFlood' type='button' class='o_marginT15 o_button f_success'>Flooder</button>
            <p class="reduce left">* : place les unités restantes sur l'attaque selectionnée.</p>
            </fieldset>`);
        $("#o_floodTDCA, #o_floodTDCB, #o_floodAntiSonde, input[id^='o_attaque']").spinner({min : 0, numberFormat: "i"});
        $("#o_simulationFlood tr:even").addClass("ligne_paire");
        for(let i = 1 ; i < Math.min(4, this._nbAttaque) ; i++) this.ajouterAttaque();
        // Si la methode par defaut est par standard on prepare
        if(methode)
            this.preparerFlood($("#o_floodTDCA").spinner("value"), $("#o_floodTDCB").spinner("value"));
        // event
        $("#o_methodeFlood").change((e) => {
            this.preparerFlood($("#o_floodTDCA").spinner("value"), $("#o_floodTDCB").spinner("value"));
            if(e.currentTarget.value == "1") // en optimisee on peut ni ajouter ni supprimer d'attaques
                $("#o_ajouteAttaque, #o_supprimeAttaque").hide();
            else
                $("#o_ajouteAttaque, #o_supprimeAttaque").show();
        });
        // terrains et antisonde : la valeur saisie (ou celle du spinner) est reprise, puis la simulation refaite
        $("#o_floodTDCA, #o_floodTDCB, #o_floodAntiSonde").on("input spin", (e, ui) => {
            $(e.currentTarget).spinner("value", ui ? ui.value : $(e.currentTarget).spinner("value"));
            this.preparerFlood($("#o_floodTDCA").spinner("value"), $("#o_floodTDCB").spinner("value"));
        });
        $("#o_lanceFlood").click((e) => {
            this.lancerFlood();
            return false;
        });
        $("#o_ajouteAttaque").click((e) => {this.ajouterAttaque();});
        $("#o_supprimeAttaque").click((e) => {this.supprimerAttaque();});
    }
    /**
    * Vérifie la simulation, demande confirmation puis envoie les attaques une par une.
    */
    lancerFlood()
    {
        if(this._floodEnCours) return this;
        const floods = this._armee.floods || [], repartition = this._armee.repartition || [], jeton = Utils.jetonFormulaire(), erreurs = [];
        const nbAttaques = floods.filter((f) => f > 0).length, total = floods.reduce((somme, f) => somme + (f > 0 ? f : 0), 0);
        const disponible = (this._armee.unite || []).reduce((somme, n) => somme + (n > 0 ? n : 0), 0);
        if(!(parseInt(this._cible.id) > 0))
            erreurs.push("la cible est introuvable (API Fourmizzz indisponible ?)");
        if(!jeton)
            erreurs.push("le jeton du formulaire d'attaque est introuvable sur la page");
        if(!nbAttaques)
            erreurs.push("aucune attaque à lancer");
        if(floods.some((f) => !Number.isFinite(f) || f < 0) || floods.length != repartition.length || repartition.some((r) => r.some((n) => !Number.isInteger(n) || n < 0)))
            erreurs.push("la simulation contient des valeurs invalides");
        if(total > disponible)
            erreurs.push(`la simulation demande ${numeral(total).format()} unités pour ${numeral(disponible).format()} disponibles`);
        if(erreurs.length){
            $.toast({...TOAST_ERROR, text : "Flood impossible : " + erreurs.join(", ") + "."});
            return this;
        }
        if(!confirm(`Lancer ${nbAttaques} attaque(s) sur ${this._cible.pseudo}, soit ${numeral(total).format()} unités ?`))
            return this;
        this._floodEnCours = true;
        $("#o_lanceFlood").prop("disabled", true);
        // ligne de l'attaque dans le tableau : verte si elle est partie, rouge sinon
        const surAttaque = (indice, ok) => $("#o_simulationFlood tr:eq(" + (indice + 2) + ")").addClass(ok ? "green" : "red");
        this._armee.envoyerFlood(this._cible.id, jeton, {pseudoCible : $("input[name=pseudoCible]").val(), surAttaque}).then((erreur) => {
            if(!erreur) return location.reload();
            $.toast({...TOAST_ERROR, text : erreur});
            this._floodEnCours = false;
            $("#o_lanceFlood").prop("disabled", false);
        });
        return this;
    }
    /**
    * Lance une simulation si les données saisies sont correctes.
    *
    * @private
    * @method preparerFlood
    */
    preparerFlood(tdcAtt, tdcCible, bRecup = false)
    {
        // Si la cible est à porter
        if(tdcCible >= (tdcAtt * 0.5) && tdcCible <= (tdcAtt * 3)){
            let methode = $("#o_methodeFlood").val();
            // on recup les attaques manuellement
            let attaques = new Array();
            // on push au moins l'antisonde quelque soit le cas !
            attaques.push($("#o_floodAntiSonde").spinner("value"));
            if(bRecup || methode == "0"){
                for(let i = 1 ; i < this._nbAttaque ; i++)
                    if($("#o_attaque" + i).length)
                        attaques.push($("#o_attaque" + i).spinner("value"));
            }
            // si attaques n'est pas vide c'est qu'on parametre soit meme les floods
            // si la methode est uniforme ou degressive on utilise que le nbAttaque dans le tableau
            let indSupp = $("input[name='o_suppAttaque']:checked").length ? $("input[name='o_suppAttaque']:checked").attr("id").replace("o_suppAttaque", "") : -1 ;
            let simulation = this._armee.simulerFlood(tdcAtt, tdcCible, methode, attaques, $("#o_attaque1").spinner("value"), (methode == "2" || methode == "3") ? Math.min($("input[id^='o_attaque']").length, this._nbAttaque) : this._nbAttaque, indSupp);
            // mise a jour de l'antisonde
            let priseMax = 0, pourcent = 0;
            if(simulation[0]){
                priseMax = Armee.priseTerrain(simulation[0], tdcCible);
                pourcent = Math.round(priseMax * 100 / tdcCible);
                tdcAtt += priseMax;
                tdcCible -= priseMax;
                $("#o_pourcentAttaque" + 0).text(pourcent);
                $("#o_simulationFlood tr:eq(2) td:eq(3)").text(numeral(tdcAtt).format());
                $("#o_simulationFlood tr:eq(2) td:eq(4)").text(numeral(tdcCible).format());
            }
            // mise à jour des attaques
            for(let i = 1 ; i < simulation.length ; i++){
                if(!$("#o_attaque" + i).length) this.ajouterAttaque();
                $("#o_attaque" + i).spinner("value", simulation[i]);
                // Calcule des terrains
                if(tdcCible >= (tdcAtt * 0.5)){
                    priseMax = Armee.priseTerrain(simulation[i], tdcCible);
                    pourcent = Math.round(priseMax * 100 / tdcCible);
                    tdcAtt += priseMax;
                    tdcCible -= priseMax;
                }
                $("#o_pourcentAttaque" + i).text(pourcent);
                $("#o_simulationFlood tr:eq(" + (i + 2) + ") td:eq(3)").text(numeral(tdcAtt).format());
                $("#o_simulationFlood tr:eq(" + (i + 2) + ") td:eq(4)").text(numeral(tdcCible).format());
            }
            // supprime les attaques en trop si besoin
            for(let i = simulation.length ; i < $("#o_simulationFlood tr").length - 3 ; i++)
                this.supprimerAttaque();
        }
    }
    ajouterAttaque()
    {
        let nbAttaque = $("input[id^='o_attaque']").length + 1;
        // si le nombre d'attaque depasse la VA
        if(nbAttaque >= this._nbAttaque)
            $.toast({...TOAST_WARNING, text : "Votre vitesse d'attaque ne vous permet d'envoyer plus d'attaques"});
        else{
            $("#o_simulationFlood tr:last").before(`<tr class='ligne_paire'><td>Attaque ${nbAttaque} (<span id="o_pourcentAttaque${nbAttaque}">0</span>%)</td><td><input value='0' size='12' id='o_attaque${nbAttaque}'/></td><td><input type="checkbox" id="o_suppAttaque${nbAttaque}" name="o_suppAttaque"/></td><td>${numeral(Utils.terrain).format()}</td><td>${numeral(this._cible.terrain).format()}</td></tr>`);
            $("#o_attaque" + nbAttaque).spinner({min : 0, numberFormat : "i"});
            $("#o_simulationFlood tr").removeClass("ligne_paire");
            $("#o_simulationFlood tr:even").addClass("ligne_paire");
            // Event
            $("#o_attaque" + nbAttaque).on("input spin", (e, ui) => {
                this.preparerFlood($("#o_floodTDCA").spinner("value"), $("#o_floodTDCB").spinner("value"), true);
            });
            // une seule case peut être cochée (gestionnaire délégué : posé une fois pour toutes les lignes)
            $("#o_simulationFlood").off("change.o_supp").on("change.o_supp", "input[name='o_suppAttaque']", (e) => {
                $("input[name='o_suppAttaque']").not(e.currentTarget).prop("checked", false);
                this.preparerFlood($("#o_floodTDCA").spinner("value"), $("#o_floodTDCB").spinner("value"));
            });
            // si la methode est uniforme ou degressive on utilise autocomplete la valeur de l'attaque
            let methode = $("#o_methodeFlood").val();
            if(methode == "2" || methode == "3") this.preparerFlood($("#o_floodTDCA").spinner("value"), $("#o_floodTDCB").spinner("value"));
        }
    }
    supprimerAttaque()
    {
        // si le nombre d'attaque est de 0
        let nbAttaque = $("input[id^='o_attaque']").length + 1;
        if(nbAttaque == 1)
            $.toast({...TOAST_WARNING, text : "Vous ne pouvez plus supprimer d'attaque"});
        else{
            $("#o_attaque" + (nbAttaque - 1)).off();
            $("#o_simulationFlood tr:eq(" + (nbAttaque + 1) + ")").remove();
            $("#o_simulationFlood tr").removeClass("ligne_paire");
            $("#o_simulationFlood tr:even").addClass("ligne_paire");
        }
    }
    /**
    * Ajoute les fonctionnalités du compte+. Affiche les infos sur l'armée et les fléches dans le tableau des unités.
    *
    * @private
    * @method plus
    */
    plus()
    {
        // retour des attaques en cours, sauvegardées s'il y en a (même lecture que sur Armee.php)
        PageArmee.suivreAttaques(this._boiteComptePlus, false);
    }
}
