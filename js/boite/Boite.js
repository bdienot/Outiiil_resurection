/*
 * boite/Boite.js
 * Classe de base des boîtes (fenêtres) de l'outil : affichage, fermeture, thème et aides de saisie.
 * Hraesvelg
 **********************************************************************/

/**
 * Classe abstraite pour la creation de boite.
 * Les couleurs du thème sont des variables CSS (cf. appliquerTheme et css/outiiil.css).
 *
 * @class Boite
 * @constructor
 */
class Boite
{
    constructor(idBoite, titre, content = "")
    {
        /**
        * id de la boite.
        *
        * @private
        * @property titre
        * @type string
        */
        this._id = idBoite;
        /**
        * titre de la boite.
        *
        * @private
        * @property titre
        * @type string
        */
        this._titre = titre;
        /**
        * Contenue html de la boite.
        *
        * @private
        * @property content
        * @type string
        */
        this._content = content;
    }
    /**
    * Supprime la boite.
    *
    * @private
    * @method destructor
    */
    destructor()
    {
        $("#" + this._id).remove();
    }
    /**
    * Affiche la boite.
    *
    * @private
    * @method afficher
    */
    afficher()
    {
        let bCreate = false;
        Boite.appliquerTheme();
        if(!$("#" + this._id).length){
            $("body").append(`<div id='${this._id}' class='o_content'><span class='o_titre'>${this._titre}</span><div id="${this._id}Close" class='o_close'><b></b><b></b><b></b><b></b></div>${this._content}</div>`);
            $("#" + this._id)
                .css({top : (Math.random() * 100 + 50) + "px", left : (Math.random() * 250 + 100) + "px"})
                .draggable({handle: ".o_titre", stack : ".o_content"});
            bCreate = true;
        }
        $("#" + this._id).show(EFFET[monProfil.parametre["boiteShow"].valeur].toLowerCase());
        return bCreate;
    }
    /**
    * Cache la boite avec un effet de slide.
    *
    * @private
    * @method masquer
    */
    masquer()
    {
        $("#" + this._id).hide(EFFET[monProfil.parametre["boiteHide"].valeur].toLowerCase());
        return this;
    }
    /**
    * Pose les couleurs du thème (préférences « Apparence ») en variables CSS sur la racine du document :
    * les règles de css/outiiil.css (fond, bordure, titres, onglets, zébrage des tableaux…) les utilisent.
    * A rappeler quand une couleur change : l'aperçu est immédiat.
    *
    * @method appliquerTheme
    */
    static appliquerTheme()
    {
        for(const [variable, parametre] of Object.entries(Boite.VARIABLES_THEME)){
            const valeur = monProfil.parametre[parametre] ? monProfil.parametre[parametre].valeur : "";
            if(valeur) document.documentElement.style.setProperty(variable, valeur);
            else document.documentElement.style.removeProperty(variable);
        }
    }
    /**
    * Onglets jQuery UI d'une boite, sans le style « ui-widget » (police et couleurs du thème jQuery UI).
    *
    * @method creerOnglets
    * @param {String} selecteur
    * @param {Object} options options de tabs()
    */
    static creerOnglets(selecteur, options = {})
    {
        return $(selecteur).tabs(options).removeClass("ui-widget");
    }
    /**
    * Champs numériques à spinner : la saisie (ou le clic sur les flèches) est relue avec numeral, réécrite dans le
    * spinner, puis rappel(e, nombre) est appelé avec ce nombre (la valeur du champ est déjà à jour).
    *
    * @method saisieNombre
    * @param {String|jQuery} champs
    * @param {Function} rappel
    * @param {Number} parDefaut valeur si la saisie n'est pas un nombre (null : champ vide)
    */
    static saisieNombre(champs, rappel = null, parDefaut = null)
    {
        return $(champs).on("input spin", (e, ui) => {
            let nombre = numeral(ui ? ui.value : e.currentTarget.value).value();
            if(parDefaut !== null) nombre = nombre || parDefaut;
            $(e.currentTarget).spinner("value", nombre);
            if(rappel) rappel(e, nombre);
        });
    }
    /**
    * Bascule de niveaux à spinner entre ceux du joueur et 0 : si tous les champs ont déjà les niveaux du joueur
    * ils passent à 0, sinon ils les prennent tous.
    *
    * @method basculerNiveaux
    * @param {Array} ids sélecteurs des champs
    * @param {Array} valeurs niveaux du joueur, dans le même ordre
    */
    static basculerNiveaux(ids, valeurs)
    {
        const miens = ids.every((id, i) => $(id).spinner("value") == (valeurs[i] || 0));
        ids.forEach((id, i) => $(id).spinner("value", miens ? 0 : (valeurs[i] || 0)));
    }
    /**
    * Ajoute les evenements propres à la boite.
    *
    * @private
    * @method event
    */
    event()
    {
        $("#" + this._id + "Close").click((e) => {this.masquer();});
        return this;
    }
}
/**
* Variables CSS du thème et paramètre de couleur correspondant.
*/
Boite.VARIABLES_THEME = {"--o-couleur1" : "couleur1", "--o-couleur2" : "couleur2", "--o-couleur3" : "couleur3", "--o-titre" : "couleurTitre", "--o-texte" : "couleurTexte"};
