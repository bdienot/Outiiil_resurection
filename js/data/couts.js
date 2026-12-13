/*
 * data/couts.js
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 *
 * Coûts, temps et effets des constructions et recherches, par niveau.
 * Seules les valeurs du niveau 1 sont stockées, les niveaux suivants s'en déduisent
 * par des rapports constants (relevés par Toolzzz sur toolzzz.fr/couts.php) :
 *  - temps : × 1,6 par niveau pour une construction, × 1,7 pour une recherche ;
 *  - coûts : × 2 par niveau (× 1,85 pour les matériaux de la Champignonnière) ;
 *  - Architecture (recherche 3) : temps des constructions × 0,9 par niveau ;
 *  - Salle d'analyse (construction 6) : temps des recherches × 0,9 par niveau.
 * Les indices suivent l'ordre des pages du jeu, comme CONSTRUCTION / RECHERCHE,
 * monProfil.niveauConstruction / niveauRecherche.
 **********************************************************************/

/**
* Constructions, ordre de construction.php.
* t : temps du niveau 1 (s), m : matériaux du niveau 1, max : niveau maximal,
* mR : rapport de coût propre (Champignonnière), prod : production du niveau 1 (Champignonnière).
*/
const COUTS_CONSTRUCTIONS = [
    {nom : "Champignonnière", t : 120, m : 90, max : 50, mR : 1.85, prod : 122},
    {nom : "Entrepôt de Nourriture", t : 180, m : 600, max : 50},
    {nom : "Entrepôt de Matériaux", t : 180, m : 600, max : 50},
    {nom : "Couveuse", t : 180, m : 600, max : 50},
    {nom : "Solarium", t : 1000, m : 2000, max : 50},
    {nom : "Laboratoire", t : 300, m : 1400, max : 50},
    {nom : "Salle d'analyse", t : 300, m : 1400, max : 50},
    {nom : "Salle de combat", t : 120, m : 300, max : 50},
    {nom : "Caserne", t : 200, m : 800, max : 50},
    {nom : "Dôme", t : 400, m : 3500, max : 50},
    {nom : "Loge Impériale", t : 500, m : 5000, max : 50},
    {nom : "Étable à pucerons", t : 500, m : 1500, max : 50},
    {nom : "Étable à cochenilles", t : 150, m : 10000, max : 36}
];
/**
* Recherches, ordre de laboratoire.php.
* t : temps du niveau 1 (s), o : ouvrières du niveau 1 (absent : aucune), p : nourriture, m : matériaux.
*/
const COUTS_RECHERCHES = [
    {nom : "Technique de ponte", t : 120, p : 120, m : 120, max : 50},
    {nom : "Bouclier Thoracique", t : 120, o : 80, p : 200, m : 300, max : 50},
    {nom : "Armes", t : 120, o : 80, p : 300, m : 200, max : 50},
    {nom : "Architecture", t : 200, p : 100, m : 200, max : 50},
    {nom : "Communication avec les animaux", t : 120, o : 80, p : 200, m : 500, max : 50},
    {nom : "Vitesse de chasse", t : 200, o : 50, p : 4000, m : 2500, max : 50},
    {nom : "Vitesse d'attaque", t : 200, p : 3000, m : 1000, max : 50},
    {nom : "Génétique", t : 180, o : 1000, p : 3000, m : 10000, max : 50},
    {nom : "Acide", t : 2800, o : 5000, p : 100000, m : 300000, max : 30},
    {nom : "Poison", t : 3200, o : 250000, p : 40000000, m : 15000000, max : 20}
];

/**
* Calculs de coûts et de temps par niveau.
*
* @class Couts
*/
class Couts
{
    /**
    * Temps (s) pour monter une construction au niveau donné.
    *
    * @param {Integer} indice construction
    * @param {Integer} niveau niveau visé (1 = première construction)
    * @param {Integer} architecture niveau d'Architecture
    */
    static tempsConstruction(indice, niveau, architecture = 0)
    {
        return Math.round(COUTS_CONSTRUCTIONS[indice].t * Math.pow(Couts.RATIO_TEMPS_CONSTRUCTION, niveau - 1) * Math.pow(Couts.RATIO_BONUS, Math.max(0, architecture)));
    }
    /**
    * Temps (s) pour monter une recherche au niveau donné.
    *
    * @param {Integer} salleAnalyse niveau de la Salle d'analyse
    */
    static tempsRecherche(indice, niveau, salleAnalyse = 0)
    {
        return Math.round(COUTS_RECHERCHES[indice].t * Math.pow(Couts.RATIO_TEMPS_RECHERCHE, niveau - 1) * Math.pow(Couts.RATIO_BONUS, Math.max(0, salleAnalyse)));
    }
    /**
    * Matériaux pour monter une construction ou une recherche au niveau donné.
    *
    * @param {Boolean} recherche
    */
    static materiaux(recherche, indice, niveau)
    {
        const item = recherche ? COUTS_RECHERCHES[indice] : COUTS_CONSTRUCTIONS[indice];
        return Math.round(item.m * Math.pow(item.mR || Couts.RATIO_COUT, niveau - 1));
    }
    /**
    * Nourriture pour monter une recherche au niveau donné (les constructions n'en coûtent pas).
    */
    static nourriture(indice, niveau)
    {
        return Math.round(COUTS_RECHERCHES[indice].p * Math.pow(Couts.RATIO_COUT, niveau - 1));
    }
    /**
    * Ouvrières pour monter une recherche au niveau donné (0 si elle n'en coûte pas).
    */
    static ouvrieres(indice, niveau)
    {
        const item = COUTS_RECHERCHES[indice];
        return item.o ? Math.round(item.o * Math.pow(Couts.RATIO_COUT, niveau - 1)) : 0;
    }
    /**
    * Capacité d'un entrepôt (nourriture ou matériaux) au niveau donné.
    */
    static capaciteEntrepot(niveau)
    {
        return 500 + 1200 * Math.pow(2, niveau);
    }
    /**
    * Coût du niveau suivant d'une évolution, numérotée comme EVOLUTION : 0 à 12 les constructions, 13 à 22 les recherches.
    *
    * @param {Integer} evolution indice dans EVOLUTION
    * @param {Array} niveauxConstruction niveaux actuels des constructions
    * @param {Array} niveauxRecherche niveaux actuels des recherches
    * @return {Array} [nourriture, matériaux] ; [0, 0] pour une évolution inconnue
    */
    static evolutionSuivante(evolution, niveauxConstruction, niveauxRecherche)
    {
        const nbConstructions = COUTS_CONSTRUCTIONS.length;
        if(evolution >= 0 && evolution < nbConstructions)
            return [0, Couts.materiaux(false, evolution, Number(niveauxConstruction[evolution]) + 1)];
        const indice = evolution - nbConstructions;
        if(indice >= 0 && indice < COUTS_RECHERCHES.length){
            const niveau = Number(niveauxRecherche[indice]) + 1;
            return [Couts.nourriture(indice, niveau), Couts.materiaux(true, indice, niveau)];
        }
        return [0, 0];
    }
    /**
    * Production de nourriture par jour de la Champignonnière au niveau donné.
    */
    static productionChampignonniere(niveau)
    {
        return niveau > 0 ? Math.round(COUTS_CONSTRUCTIONS[0].prod * Math.pow(Couts.RATIO_PROD_CHAMPIGNONNIERE, niveau - 1)) : 0;
    }
    /**
    * Ressources portées par une ouvrière en convoi selon le niveau d'Étable à pucerons : 10 + niveau / 2.
    * Seule implémentation de la formule (commerce, commandes, rentabilité de l'étable, troupes dehors).
    *
    * @param {Integer} niveau niveau d'étable ; par défaut celui du joueur (0 s'il est inconnu)
    */
    static chargeOuvriere(niveau = parseInt(monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS]) || 0)
    {
        return 10 + niveau / 2;
    }
    /**
    * Valeurs par niveau d'une construction ou d'une recherche, sur une plage de niveaux.
    *
    * @param {Boolean} recherche
    * @param {Integer} indice
    * @param {Integer} min premier niveau
    * @param {Integer} max dernier niveau (borné au niveau maximal)
    * @param {Integer} bonus niveau d'Architecture (construction) ou de Salle d'analyse (recherche)
    * @return {Object} {niveaux, temps, materiaux, nourriture, ouvrieres, effet : {nom, donnees} | null, total}
    */
    static serie(recherche, indice, min, max, bonus = 0)
    {
        const item = recherche ? COUTS_RECHERCHES[indice] : COUTS_CONSTRUCTIONS[indice],
            res = {niveaux : [], temps : [], materiaux : [], nourriture : [], ouvrieres : [], effet : null, total : {temps : 0, materiaux : 0, nourriture : 0, ouvrieres : 0}};
        if(!item) return res;
        const effets = {0 : "Production / jour", 1 : "Capacité", 2 : "Capacité", 11 : "Charge par ouvrière"};
        if(!recherche && effets[indice]) res.effet = {nom : effets[indice], donnees : []};
        for(let n = Math.max(1, min), fin = Math.min(max, item.max) ; n <= fin ; n++){
            res.niveaux.push(n);
            res.temps.push(recherche ? Couts.tempsRecherche(indice, n, bonus) : Couts.tempsConstruction(indice, n, bonus));
            res.materiaux.push(Couts.materiaux(recherche, indice, n));
            if(recherche){
                res.nourriture.push(Couts.nourriture(indice, n));
                if(item.o) res.ouvrieres.push(Couts.ouvrieres(indice, n));
            }
            if(res.effet)
                res.effet.donnees.push(indice == 0 ? Couts.productionChampignonniere(n) : (indice == 11 ? Couts.chargeOuvriere(n) : Couts.capaciteEntrepot(n)));
        }
        ["temps", "materiaux", "nourriture", "ouvrieres"].forEach((cle) => {res.total[cle] = res[cle].reduce((s, v) => s + v, 0);});
        return res;
    }
}
Couts.RATIO_TEMPS_CONSTRUCTION = 1.6;
Couts.RATIO_TEMPS_RECHERCHE = 1.7;
Couts.RATIO_COUT = 2;
Couts.RATIO_PROD_CHAMPIGNONNIERE = 1.7;
Couts.RATIO_BONUS = 0.9;
