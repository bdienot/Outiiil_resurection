/*
 * boite/Rapport.js
 * Boîte d'affichage d'un rapport de combat analysé.
 * Hraesvelg
 **********************************************************************/

/**
* Classe permettant d'afficher un RC.
*
* @class BoiteRapport
* @constructor
* @extends Boite
*/
class BoiteRapport extends Boite
{
    constructor(id, contenu)
    {
        super("o_boiteRapport" + id, "Rapport de combat", "<div class='o_contentRapport'>" + contenu + "</div>");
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
            this.event();
        }
        return this;
    }

}
