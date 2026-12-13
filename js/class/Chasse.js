/*
 * class/Chasse.js
 * Rapport de chasse : analyse, pertes et XP gagnée.
 * Hraesvelg
 **********************************************************************/

/**
* Analyse d'un rapport de chasse (armée, pertes, XP) et bilan de plusieurs chasses.
*
* @class Chasse
* @constructor
*/
class Chasse
{
    constructor(rc)
    {
        this._rc = rc;
        this._armeeAv = new Armee();
        this._armeePe = new Armee();
        this._armeeAp = new Armee();
    }
    get armeeAv() { return this._armeeAv; }
    get armeePe() { return this._armeePe; }
    get armeeAp() { return this._armeeAp; }
    /**
    * Récupére l'armée, les pertes et l'xp d'un rapport de chasse.
    *
    * @private
    * @method analyse
    */
    analyse()
    {
        if(!this._rc.includes("Troupes en attaque : "))
            return false;
        try{
            this._armeeAv.parseArmee(this._rc.split("Troupes en attaque : ")[1].split(".")[0]);
            // pertes et XP lues comme dans un rapport de combat
            this._armeePe = Combat.retirerPertes(this._rc, this._armeeAv, "et en tue");
            this._armeeAp = Combat.ajouterXP(this._rc, this._armeePe);
            return true;
        }catch(erreur){
            console.warn("Outiiil : rapport de chasse non analysable", erreur);
            return false;
        }
    }
    /**
    * Ajoute les données des chasses pour faire un bilan.
    *
    * @private
    * @method ajoute
    * @param {Object} chasse
    */
    ajoute(chasse)
    {
        for(let i = 0 ; i < NB_UNITES ; i++){
            this._armeeAv.unite[i] += chasse.armeeAv.unite[i];
            this._armeePe.unite[i] += chasse.armeePe.unite[i];
            this._armeeAp.unite[i] += chasse.armeeAp.unite[i];
        }
        return this;
    }
    toHTMLMessagerie()
    {
        let tdp = monProfil.getTDP();
        return `<p class='retour'>Perte HOF : ${Utils.intToTime(this._armeeAv.getTemps(0) - this._armeePe.getTemps(0))} - Perte (TDP ${tdp}) : ${Utils.intToTime(this._armeeAv.getTemps(tdp) - this._armeePe.getTemps(tdp))}</p>
            ${Combat.htmlBilanArmee(this._armeeAv, this._armeeAp, monProfil.niveauRecherche[RECH.ARMES], monProfil.niveauRecherche[RECH.BOUCLIER])}`;
    }
    toHTMLBoite(bVisible)
    {
        let diffNbr = this._armeeAp.getSommeUnite() - this._armeeAv.getSommeUnite(), diffVie = this._armeeAp.getBaseVie() - this._armeeAv.getBaseVie(), diffAtt = this._armeeAp.getBaseAtt() - this._armeeAv.getBaseAtt(), diffDef = this._armeeAp.getBaseDef() - this._armeeAv.getBaseDef();
        let html = `<tr ${bVisible ? "" : "style='display:none'"}><td><img height='20' src='images/icone/fourmi.png'/></td><td>${numeral(this._armeeAv.getSommeUnite()).format()}</td><td><img height='20' src='images/icone/fourmi.png'/></td><td>${numeral(diffNbr).format("+0,0")} (${numeral(diffNbr / this._armeeAv.getSommeUnite()).format("+0.00%")})</td><td><img height='20' src='images/icone/fourmi.png'/></td><td>${numeral(this._armeeAp.getSommeUnite()).format()}</td></tr>
            <tr ${bVisible ? "" : "style='display:none'"}><td>${IMG_VIE}</td><td>${numeral(this._armeeAv.getBaseVie()).format()}</td><td>${IMG_VIE}</td><td>${numeral(diffVie).format("+0,0")} (${numeral(diffVie / this._armeeAv.getBaseVie()).format("+0.00%")})</td><td>${IMG_VIE}</td><td>${numeral(this._armeeAp.getBaseVie()).format()}</td></tr>
            <tr ${bVisible ? "" : "style='display:none'"}><td>${IMG_ATT}</td><td>${numeral(this._armeeAv.getBaseAtt()).format()}</td><td>${IMG_ATT}</td><td>${numeral(diffAtt).format("+0,0")} (${numeral(diffAtt / this._armeeAv.getBaseAtt()).format("+0.00%")})</td><td>${IMG_ATT}</td><td>${numeral(this._armeeAp.getBaseAtt()).format()}</td></tr>
            <tr ${bVisible ? "" : "style='display:none'"}><td>${IMG_DEF}</td><td>${numeral(this._armeeAv.getBaseDef()).format()}</td><td>${IMG_DEF}</td><td>${numeral(diffDef).format("+0,0")} (${numeral(diffDef / this._armeeAv.getBaseDef()).format("+0.00%")})</td><td>${IMG_DEF}</td><td>${numeral(this._armeeAp.getBaseDef()).format()}</td></tr>`;
        return html;
    }
}
