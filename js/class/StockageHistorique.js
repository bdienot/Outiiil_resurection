/*
 * class/StockageHistorique.js
 * Stockage de l'historique TDC dans le stockage de l'extension (chrome.storage.local, sans limite de taille).
 **********************************************************************/

/**
* L'historique TDC est conservé sans limite de durée ni de nombre d'entrées : il est rangé dans le stockage de
* l'extension (permission « unlimitedStorage ») et non dans le localStorage du site, limité à quelques Mo et
* partagé avec le jeu. Une clé par serveur (S1, S2…), comme l'était le localStorage (un par sous-domaine).
* Les entrées enregistrées sont déjà neutralisées et allégées par Historique (fin d'analyse) : elles sont relues telles quelles.
*
* @class StockageHistorique
*/
class StockageHistorique
{
    /**
    * Clé de l'historique du serveur courant dans chrome.storage.local.
    *
    * @private
    */
    static _cle()
    {
        return STOCKAGE.HISTORIQUE + "_" + Utils.serveur;
    }
    /**
    * Reprend, une seule fois par page, l'historique d'une version précédente trouvé dans le localStorage
    * (entrées neutralisées : elles ont pu venir du forum d'alliance, modifiable par d'autres membres),
    * puis libère la place qu'il occupait, ainsi que celle des clés de l'ancienne copie sur le forum.
    *
    * @private
    * @return {Promise}
    */
    static _migrer()
    {
        if(!StockageHistorique._migration){
            StockageHistorique._migration = (async () => {
                StockageHistorique.CLES_OBSOLETES.forEach((cle) => localStorage.removeItem(cle));
                const ancien = Utils.lireStockage(STOCKAGE.HISTORIQUE, null);
                if(!ancien) return;
                const {timestamp, serveur, ...entrees} = ancien;
                const cle = StockageHistorique._cle(), lu = await chrome.storage.local.get(cle);
                await chrome.storage.local.set({[cle] : {...Utils.neutraliser(entrees), ...(lu[cle] || {})}});
                localStorage.removeItem(STOCKAGE.HISTORIQUE);
            })();
        }
        return StockageHistorique._migration;
    }
    /**
    * Lit l'historique enregistré.
    *
    * @return {Promise<Object>} entrées (clé : id du sous-message)
    */
    static async lire()
    {
        await StockageHistorique._migrer();
        const cle = StockageHistorique._cle();
        return (await chrome.storage.local.get(cle))[cle] || {};
    }
    /**
    * Remplace l'historique enregistré.
    *
    * @param {Object} entrees entrées (clé : id du sous-message)
    * @return {Promise}
    */
    static async ecrire(entrees)
    {
        await StockageHistorique._migrer();
        await chrome.storage.local.set({[StockageHistorique._cle()] : entrees});
    }
}
/**
* Migration en cours ou faite (promesse partagée par les lectures et écritures de la page).
*/
StockageHistorique._migration = null;
/**
* Clés du localStorage laissées par l'ancienne copie de l'historique sur le forum d'alliance, retirées à la migration.
*/
StockageHistorique.CLES_OBSOLETES = ["outiiil_histoTDC_empreinte", "outiiil_histoTDC_echecCreation"];
