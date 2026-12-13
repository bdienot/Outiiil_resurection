/*
 * boite/Traceur.js
 * Boîte Traceur : journal des évènements des joueurs et des alliances.
 * Hraesvelg
 **********************************************************************/

/**
* Classe permettant d'afficher les infos du traceur.
*
* @class BoiteTraceur
* @constructor
* @extends Boite
*/
class BoiteTraceur extends Boite
{
    constructor()
    {
        super("o_boiteTraceur", "Données du traceur " + Utils.serveur, `<div id='o_tabsTraceur' class='o_tabs'><ul><li><a href='#o_tabsTraceur1'>Joueur</a></li><li><a href='#o_tabsTraceur2'>Alliance</a></li></ul><div id='o_tabsTraceur1'></div><div id='o_tabsTraceur2'></div></div>`);
        this._traceurJoueur = new TraceurJoueur();
        this._traceurAlliance = new TraceurAlliance();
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
            let chargeAlliance = false;
            Boite.creerOnglets("#o_tabsTraceur", {
                activate : (e, ui) => {
                    if(!chargeAlliance && ui.newTab.index() == 1){
                        chargeAlliance = true;
                        this._traceurAlliance.afficher("#o_tabsTraceur2");
                    }
                },
            });
            this._traceurJoueur.afficher("#o_tabsTraceur1");
            this.event();
        }
        return this;
    }
}
