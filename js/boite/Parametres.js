/*
 * boite/Parametres.js
 * Boîte Préférences : réglages de l'extension.
 * Hraesvelg
 **********************************************************************/

/**
* Classe permettant de choisir ses préférences.
*
* @class BoiteParametre
* @constructor
* @extends Boite
*/
class BoiteParametre extends Boite
{
    constructor()
    {
        super("o_boiteParametre", "Paramètres", `<div id='o_tabsParametre' class='o_tabs'><ul><li><a href='#o_tabsParametre1'>Général</a></li><li><a href='#o_tabsParametre2'>Utilitaire</a></li><li><a href='#o_tabsParametre3'>Apparence</a></li><li><a href='#o_tabsParametre4'>Traceur</a></li></ul><div id='o_tabsParametre1'></div><div id='o_tabsParametre2'></div><div id='o_tabsParametre3'></div><div id='o_tabsParametre4'></div></div>`);
        this._paramStyle = ["couleurTitre", "couleur1", "couleur2", "couleur3", "couleurTexte", "dockPosition", "dockVisible", "boiteShow", "boiteHide"];
        this._paramUtilitaire = ["forumCommande", "forumMembre"];
        this._paramGeneral = ["affectationRessource", "methodeFlood", "uniteAntisondeTerrain", "uniteAntisondeDome", "uniteSonde", "syncForumHistorique", "ratioRecolte"];
        this._paramTraceur = ["etatTraceurJoueur", "nbPageTraceurJoueur", "etatTraceurAlliance"];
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
            Boite.creerOnglets("#o_tabsParametre");
            this.parametreStyle().parametreUtilitaire().parametreGeneral().parametreTraceur().event();
        }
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
        for(let param of this._paramStyle) monProfil.parametre[param].ajouterEvent();
        for(let param of this._paramUtilitaire) monProfil.parametre[param].ajouterEvent();
        for(let param of this._paramGeneral) monProfil.parametre[param].ajouterEvent();
        for(let param of this._paramTraceur) monProfil.parametre[param].ajouterEvent();
        // la position de la barre d'outils s'applique sans recharger la page
        $("#dockPosition").on("change input", () => Dock.appliquerPosition());
        return this;
    }
    parametreStyle()
    {
        let content = ``;
        for(let param of this._paramStyle) content += monProfil.parametre[param].getForm();
        $("#o_tabsParametre3").append(`<form>${content}</form>`);
        return this;
    }
    parametreUtilitaire()
    {
        let content = ``;
        for(let param of this._paramUtilitaire) content += monProfil.parametre[param].getForm();
        $("#o_tabsParametre2").append(`<p class='left reduce gras'>Saisissez les identifiants des sujets de votre utilitaire</p><form>${content}</form>`);
        return this;
    }
    /**
    * Champ de saisie d'un paramètre, par son nom.
    *
    * @method champ
    * @param {String} nom clé de monProfil.parametre
    */
    static champ(nom)
    {
        return monProfil.parametre[nom].getForm();
    }
    parametreGeneral()
    {
        const champ = BoiteParametre.champ;
        $("#o_tabsParametre1").append(`<form>
            <p class='left reduce gras'>L'affectation sera automatique lors de la consultation de la page ressource</p>
            ${champ("affectationRessource")}
            <p class='left small'><em>Ratio : les ouvrières suivent la part choisie, même après une chasse ou un flood.</em></p>
            ${champ("ratioRecolte")}
            <p class='left reduce gras'>La méthode sera sélectionnée par défaut dans le lanceur de flood</p>
            ${champ("methodeFlood")}
            <p class='left reduce gras'>Indiquez le nombre d'unité selon l'objectif</p>
            <p class='left small'><em>Le nombre est choisi aléatoirement entre 90% du max et le max.</em></p>
            ${champ("uniteAntisondeTerrain") + champ("uniteAntisondeDome") + champ("uniteSonde")}
            <p class='left reduce gras'>Historique TDC</p>
            <p class='left small'><em>Copie votre historique de combats et de chasses dans la section Outiiil_HistoTDC du forum d'alliance (lisible par les membres qui y ont accès).</em></p>
            ${champ("syncForumHistorique")}
        </form>`);
        return this;
    }
    parametreTraceur()
    {
        const champ = BoiteParametre.champ;
        $("#o_tabsParametre4").append(`<form>
            <p class='left small'><em>Le traceur compare les exports publics de l'API Fourmizzz, publiés chaque heure. Les données restent dans votre navigateur.</em></p>
            <p class='left reduce gras'>Paramètres pour le traçage des joueurs</p>
            <p class='left small'><em>Sont suivis les premiers joueurs au terrain et les membres de votre alliance.</em></p>
            ${champ("etatTraceurJoueur") + champ("nbPageTraceurJoueur")}
            <p class='left reduce gras'>Paramètres pour le traçage des alliances</p>
            <p class='left small'><em>Sont suivies les 100 premières alliances, la vôtre et ses pactes et guerres.</em></p>
            ${champ("etatTraceurAlliance")}
        </form>`);
        return this;
    }
}
