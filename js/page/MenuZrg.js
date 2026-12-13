/*
 * page/MenuZrg.js
 * Menu « ZRG » de la barre du jeu (à la place du menu Aide) : lien vers la synthèse de la fourmilière.
 **********************************************************************/

/**
* Remplace le menu Aide du jeu par le menu ZRG.
*
* @class MenuZrg
*/
class MenuZrg
{
    /**
    * Ajoute le bouton et son menu, ouvert au survol.
    *
    * @static
    * @method afficher
    */
    static afficher()
    {
        const icone = chrome.runtime.getURL("images/zrg.png");
        $("#boutonAide").empty().append(`<li><a id="boutonZRG" class="boutonSansColonne" href="${location.origin}/fourmiliere.php"><span style="background: url(${icone}) left center no-repeat; height: 26px; width: 24px; vertical-align: -7px; margin-right: 2px; display: inline-block; margin-top: 2px;"></span>ZRG</a></li>`);
        $("#menuAide").empty().append(`<li><a class="boutonMaFourmiliere" href="fourmiliere.php"><span></span>Synthese</a></li>
            <table id='vigipirate'>
                <tr class='o_vigiTete'><th>VIGIPIRATE</th><th align=right>TDC</th><th align=right>EVOLUTION</th><th align=right>SENS</th></tr>
            </table>`);
        // les fonctions du jeu (lancerOuvrirMenu…) sont invisibles depuis l'extension (monde isolé) :
        // on utilise leur équivalent dans Utils (mêmes classes menuActif / boutonActif)
        $("#boutonZRG, #menuAide")
            .on("mouseenter", () => Utils.lancerOuvrirMenu("Aide"))
            .on("mouseleave", () => Utils.lancerFermerMenu("Aide"));
    }
}
