/*
 * boite/Ponte.js
 * Boîte Ponte : temps et coût de ponte des unités.
 * Hraesvelg
 **********************************************************************/

/**
* Classe pour creer et gérer un lanceur de ponte.
*
* @class BoitePonte
* @constructor
* @extends Boite
*/
class BoitePonte extends Boite
{
    constructor()
    {
        let tdp = monProfil.getTDP();
        // une ligne par unité qui se pond, le bouton de lancement seulement si elle est disponible
        const lignes = BoitePonte.UNITES.map(([unite, prerequis]) => `<tr><td>${NOM_RAC_UNITE[unite]}</td><td id='o_ponteTemps${unite}'>${BoitePonte.arrondiTemps(BoitePonte.dureeUnite(unite, tdp))}</td><td><input value='0' size='15' name='o_nombre${unite}'/></td>`
            + `<td><input name='o_jour${unite}' value='0' size='3'/></td><td><input name='o_heure${unite}' value='0' size='2'/></td><td><input name='o_minute${unite}' value='0' size='2'/></td><td><input name='o_seconde${unite}' value='0' size='2'/></td>`
            + `<td class='cursor'>${BoitePonte.estDisponible(prerequis) ? `<img id='o_lancer${unite}' height='20' src='images/icone/fourmi.png' alt='Lancer'>` : ""}</td></tr>`).join("");
        super("o_boitePonte", "Lanceur de Ponte", `<div id='o_ponteContent'><table class='o_maxWidth'>
                <tr class='gras'><td>Unité</td><td><img width='17' height='18' src='images/icone/icone_sablier.gif' alt='Durée :'/></td><td>Nombre</td><td>Jour</td><td>Heure</td><td>Minute</td><td>Seconde</td><td></td></tr>
                ${lignes}
                <tr><td colspan='8'>Temps de ponte : <input id='o_niveauTDP' value='${tdp}' size='3'/></td></tr>
            </table></div>`);
        /**
        * Vrai pendant l'envoi d'une ponte (une seule à la fois)
        */
        this._ponteEnCours = false;
    }
    /**
    * Vrai si le joueur a les niveaux demandés.
    *
    * @method estDisponible
    * @param {Object} prerequis {construction : {indice : niveau}, recherche : {indice : niveau}}
    */
    static estDisponible(prerequis = {})
    {
        return Object.entries(prerequis.construction || {}).every(([i, niveau]) => monProfil.niveauConstruction[i] >= niveau)
            && Object.entries(prerequis.recherche || {}).every(([i, niveau]) => monProfil.niveauRecherche[i] >= niveau);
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
            // Formatage des spinners
            $("input[name^='o_nombre'], input[name^='o_jour']").spinner({min : 0, numberFormat: "i"});
            $("input[name^='o_heure'], input[name^='o_minute'], input[name^='o_seconde']").spinner({min : 0, numberFormat: "d2"});
            $("#o_niveauTDP").spinner({min : 0, max : 150});
            this.event();
        }
        return this;
    }
    /**
    * Ajoute les evenements propres à la boite.
    *
    * @private
    * @method event
    */
    event()
    {
        super.event();
        // nombre saisi : mise à jour du temps
        Boite.saisieNombre("input[name^='o_nombre']", (e, nombre) => {
            const unite = parseInt($(e.currentTarget).attr("name").replace("o_nombre", ""));
            this.majTemps(unite, nombre * BoitePonte.dureeUnite(unite, ~~($("#o_niveauTDP").spinner("value"))));
        });
        // temps saisi : mise à jour du nombre ; 60 secondes font une minute, 60 minutes une heure, 24 heures un jour
        for(const [champ, maximum, suivant] of [["o_seconde", 60, "o_minute"], ["o_minute", 60, "o_heure"], ["o_heure", 24, "o_jour"], ["o_jour", 0, ""]])
            $(`input[name^='${champ}']`).on("input spin", (e, ui) => this.saisieTemps(e.currentTarget, champ, maximum, suivant, ui));
        // temps de ponte : durée unitaire et temps de chaque unité
        $("#o_niveauTDP").on("input spin", (e, ui) => {
            this.majTempsDePonte(ui ? ui.value : $(e.currentTarget).spinner("value"));
        });
        // Lancer les pontes
        $("img[id^=o_lancer]").click((e) => {
            const unite = ~~($(e.currentTarget).attr("id").replace("o_lancer", ""));
            this.lancerPonte(unite, $("input[name='o_nombre" + unite + "']").spinner("value"));
            return false;
        });
        return this;
    }
    /**
    * Durée de ponte d'une unité (en secondes) pour un niveau de temps de ponte.
    *
    * @method dureeUnite
    * @param {Integer} unite indice de TEMPS_UNITE
    * @param {Integer} tdp niveau de temps de ponte
    */
    static dureeUnite(unite, tdp)
    {
        return TEMPS_UNITE[unite] * Math.pow(0.9, tdp);
    }
    /**
    * Saisie d'un champ de temps d'une unité : report à l'unité supérieure si le maximum est atteint,
    * sinon mise à jour du nombre.
    *
    * @private
    * @method saisieTemps
    * @param {Element} champ élément saisi
    * @param {String} nom préfixe du champ (o_jour, o_heure, o_minute, o_seconde)
    * @param {Integer} maximum valeur qui fait passer à l'unité supérieure (0 : aucune)
    * @param {String} suivant préfixe du champ de l'unité supérieure
    * @param {Object} ui données du « spin » (le champ n'a pas encore sa nouvelle valeur)
    * @return {Boolean} false si le report a été fait (le « spin » est annulé)
    */
    saisieTemps(champ, nom, maximum, suivant, ui)
    {
        const unite = parseInt($(champ).attr("name").replace(nom, ""));
        const valeur = ui ? ui.value : $(champ).spinner("value");
        if(maximum && valeur >= maximum){
            $(champ).spinner("value", valeur - maximum);
            $(`input[name='${suivant}${unite}']`).spinner("stepUp");
            return false;
        }
        this.majNombre(unite, nom, valeur);
        if(nom === "o_jour") $(champ).spinner("value", valeur);
        return true;
    }
    /**
    * Nouveau niveau de temps de ponte : durée unitaire affichée et temps de chaque unité saisie.
    *
    * @private
    * @method majTempsDePonte
    * @param {Integer} tdp
    */
    majTempsDePonte(tdp)
    {
        $("input[name^='o_nombre']").each((i, elt) => {
            const unite = parseInt($(elt).attr("name").replace("o_nombre", "")), nombre = $(elt).spinner("value");
            $("#o_ponteTemps" + unite).text(BoitePonte.arrondiTemps(BoitePonte.dureeUnite(unite, tdp)));
            if(nombre) this.majTemps(unite, nombre * BoitePonte.dureeUnite(unite, tdp));
        });
        return this;
    }
    /**
    * Lance la ponte d'une unité : relit le jeton de la page de la reine, puis envoie le formulaire de ponte du jeu.
    * Une seule ponte à la fois : un clic pendant un envoi est ignoré.
    *
    * @method lancerPonte
    * @param {Integer} unite indice de l'unité (0 : ouvrière)
    * @param {Integer} nombre
    */
    async lancerPonte(unite, nombre)
    {
        if(!nombre || this._ponteEnCours) return;
        if(unite && !(BoitePonte.TYPE_JEU[unite] > 0)){
            $.toast({...TOAST_ERROR, text : "Cette unité ne se pond pas directement."});
            return;
        }
        this._ponteEnCours = true;
        try{
            await this._envoyerPonte(unite, nombre);
        }finally{
            this._ponteEnCours = false;
        }
    }
    /**
    * Jeton relu sur Reine.php puis envoi du formulaire ; affiche le résultat.
    *
    * @private
    * @method _envoyerPonte
    */
    async _envoyerPonte(unite, nombre)
    {
        let page, reponse;
        try{
            page = await $.ajax({url : location.origin + "/Reine.php"});
        }catch(e){
            $.toast({...TOAST_ERROR, text : "La page de la reine est inaccessible."});
            return;
        }
        const securite = Utils.jetonFormulaire(Utils.parseHtml(page));
        if(!securite){
            $.toast({...TOAST_ERROR, text : "Impossible de lancer la ponte : jeton de sécurité introuvable (session expirée ?)."});
            return;
        }
        const numero = unite ? BoitePonte.TYPE_JEU[unite] : "", [cle, valeur] = securite.split("=");
        const donnees = {destination : 3, unePonte : "oui", typeUnite : unite ? "unite" + numero : "ouvriere", ["input_cout_nombre" + numero] : nombre, nombre_de_ponte : nombre, [cle] : valeur};
        try{
            reponse = await $.post(location.origin + "/Reine.php", donnees);
        }catch(e){
            $.toast({...TOAST_ERROR, text : "La ponte n'a pas pu être lancée."});
            return;
        }
        const parsed = Utils.parseHtml(reponse);
        $("#boiteInfo").fadeOut("slow").html(parsed.find("#boiteInfo").html()).fadeIn("slow");
        if(Utils.comptePlus)
            $("#boiteComptePlus").fadeOut("slow").html(parsed.find("#boiteComptePlus").html()).fadeIn("slow");
        $.toast({...TOAST_SUCCESS, text : "La ponte a été correctement lancée."});
        $("input[name='o_nombre" + unite + "']").spinner("value", 0);
    }
    /**
    * Met à jour le nombre d'unité lorsqu'on à modifié le temps.
    *
    * @private
    * @method majNombre
    * @param {Integer} unite
    * @param {String} champ champ qui vient de changer (o_jour, o_heure, o_minute, o_seconde)
    * @param {Integer} valeur sa nouvelle valeur (lors d'un « spin », le champ ne l'a pas encore)
    */
    majNombre(unite, champ, valeur)
    {
        const lire = (nom) => nom == champ ? valeur : $("input[name='" + nom + unite + "']").spinner("value");
        let temps = lire("o_jour") * 86400 + lire("o_heure") * 3600 + lire("o_minute") * 60 + lire("o_seconde");
        $("input[name='o_nombre" + unite + "']").spinner("value", Math.round(temps / BoitePonte.dureeUnite(unite, ~~($("#o_niveauTDP").val()))));
        return this;
    }
    /**
    * Met à jour les spinner lorsqu'on a modifié la ponte pour une unité.
    *
    * @private
    * @method majTemps
    * @param {String} i
    * @param {Integer} temps
    */
    majTemps(i, temps)
    {
        // on compte les jours
        $("input[name='o_jour" + i + "']").spinner("value", (temps - temps % 86400) / 86400);
        temps %= 86400;
        // on compte les heures restantes
        $("input[name='o_heure" + i + "']").spinner("value", (temps - temps % 3600) / 3600);
        temps %= 3600;
        // on compte les minutes restantes
        $("input[name='o_minute" + i + "']").spinner("value", (temps - temps % 60) / 60);
        temps = Math.round(temps % 60);
        // il ne reste que les secondes
        $("input[name='o_seconde" + i + "']").spinner("value", temps);
        return this;
    }
    static arrondiTemps(temps)
    {
        if(temps < 0.05)
            return temps.toPrecision(3);
        if(temps < 1)
            return temps.toPrecision(2);
        if(temps < 10)
            return temps.toPrecision(3);
        return Math.round(temps);
    }
}
/**
* Unités du lanceur de ponte (indices de NOM_RAC_UNITE / TEMPS_UNITE) et niveaux nécessaires :
* {construction : {indice CONSTR : niveau}, recherche : {indice RECH : niveau}}.
*/
BoitePonte.UNITES = [
    [0],
    [1, {construction : {[CONSTR.SALLE_COMBAT] : 1}}],
    [2, {construction : {[CONSTR.SALLE_COMBAT] : 3}}],
    [3, {construction : {[CONSTR.CASERNE] : 4}}],
    [4, {construction : {[CONSTR.SALLE_COMBAT] : 7}}],
    [5, {construction : {[CONSTR.CASERNE] : 9}}],
    [6, {construction : {[CONSTR.SALLE_COMBAT] : 10}, recherche : {[RECH.GENETIQUE] : 5}}],
    [8, {construction : {[CONSTR.SALLE_COMBAT] : 11}, recherche : {[RECH.ACIDE] : 1}}],
    [9, {construction : {[CONSTR.CASERNE] : 13}, recherche : {[RECH.ACIDE] : 5}}],
    [10, {construction : {[CONSTR.CASERNE] : 17}}],
    [11, {construction : {[CONSTR.CASERNE] : 23}, recherche : {[RECH.GENETIQUE] : 15}}],
    [13, {construction : {[CONSTR.SALLE_COMBAT] : 25}, recherche : {[RECH.POISON] : 4}}],
    [14, {construction : {[CONSTR.CASERNE] : 28}, recherche : {[RECH.POISON] : 7}}]
];
/**
* Numéro de chaque unité dans le formulaire de ponte du jeu (typeUnite « uniteN », input_cout_nombreN),
* par indice de NOM_RAC_UNITE ; -1 : unité qui ne se pond pas directement (elle s'obtient par XP).
*/
BoitePonte.TYPE_JEU = ["", 1, 2, 3, 4, 5, 6, -1, 7, 8, 9, 10, -1, 11, 12];
