/*
 * class/MultiFlood.js
 * Plan d'un flood sur plusieurs cibles (jusqu'à 3) et suivi de sa préparation dans le jeu.
 * Calcul du plan adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 *
 * Les attaques ne sont pas envoyées par l'extension : chaque attaque est préparée sur la vraie
 * page d'attaque du jeu (ennemie.php?Attaquer=ID&lieu=1), armée pré-remplie, et c'est le joueur
 * qui valide le formulaire du jeu (voir PageAttaquer.suivreMultiFlood).
 **********************************************************************/

/**
* Calcul et suivi d'un multi-flood.
*
* @class MultiFlood
*/
class MultiFlood
{
    /**
    * Nombre maximal de cibles.
    */
    static get MAX_CIBLES()
    {
        return 3;
    }
    /**
    * Clé du plan en cours de préparation dans le localStorage.
    */
    static get CLE()
    {
        return "outiiil_multiFlood";
    }
    /**
    * Durée de validité (ms) d'un plan préparé.
    */
    static get DUREE_PLAN()
    {
        return 3600 * 1000;
    }
    /**
    * Réserve par défaut : les antisondes des préférences (terrain + dôme).
    *
    * @static
    * @method reserveParDefaut
    */
    static reserveParDefaut()
    {
        return (parseInt(monProfil.parametre["uniteAntisondeTerrain"].valeur) || 0) + (parseInt(monProfil.parametre["uniteAntisondeDome"].valeur) || 0);
    }
    /**
    * Nombre d'attaques (et de renforts) en cours, lu dans le texte d'une page du jeu qui les liste (Armee.php).
    *
    * @static
    * @method compterAttaquesEnCours
    */
    static compterAttaquesEnCours(texte)
    {
        return Utils.mouvementsEnCours("attaque", texte);
    }
    /**
    * Créneaux d'attaque libres : VA + 1 au total, moins les attaques en cours.
    *
    * @static
    * @method creneaux
    */
    static creneaux(va, enCours)
    {
        return Math.max(0, (parseInt(va) || 0) + 1 - (enCours || 0));
    }
    /**
    * Calcule le plan : cibles de la plus proche à la plus lointaine, chacune floodée de façon optimale
    * (Armee.optimiserFlood) avec ce qui reste d'unités et de créneaux, à partir de mon terrain après
    * les cibles précédentes. Les unités en trop restent à la maison, sauf si toutEnvoyer : elles partent
    * alors avec la dernière attaque. La répartition par type d'unité suit Armee.repartirUniteFlood.
    *
    * @static
    * @method planifier
    * @param {Object} donnees
    *   cibles : [{pseudo, id, terrain, terrainImpact (ou null), tempsParcours}]
    *   terrainMoi : mon terrain à l'arrivée des attaques
    *   terrainActuel : mon terrain actuel (portée vérifiée par le jeu au lancement)
    *   unites : armée complète (14 valeurs, ordre NOM_UNITE)
    *   reserve : unités gardées à la maison
    *   creneaux : créneaux d'attaque libres
    *   toutEnvoyer : le surplus part avec la dernière attaque
    * @return {Object} {resultats : [{cible, terrainCible, attaques[], tdcAttDebut, tdcAttFin, tdcCibleFin, tropHaute, tropBasse}], disponible, reste}
    */
    static planifier(donnees)
    {
        let cibles = [...donnees.cibles].sort((a, b) => a.tempsParcours - b.tempsParcours),
            armee = new Armee(), resultats = [],
            total = donnees.unites.reduce((s, n) => s + (n > 0 ? n : 0), 0),
            disponible = Math.max(0, total - (donnees.reserve || 0)),
            unites = disponible, creneaux = donnees.creneaux, terrainMoi = donnees.terrainMoi;
        armee.unite = donnees.unites.slice();
        cibles.forEach((cible) => {
            let terrainCible = cible.terrainImpact != null ? cible.terrainImpact : cible.terrain,
                r = {cible, terrainCible, attaques : [], tdcAttDebut : terrainMoi, tdcAttFin : terrainMoi, tdcCibleFin : terrainCible, tropHaute : false, tropBasse : false};
            resultats.push(r);
            // portée vérifiée par le jeu au lancement : terrain de la cible entre la moitié et le triple du mien
            if(cible.terrain > donnees.terrainActuel * 3){
                r.tropHaute = true;
                return;
            }
            if(cible.terrain < donnees.terrainActuel * 0.5){
                r.tropBasse = true;
                return;
            }
            if(unites <= 0 || creneaux <= 0) return;
            armee.floods = [];
            armee.optimiserFlood({tdcAtt : terrainMoi, tdcCible : terrainCible, unite : unites, reste : creneaux, attaques : []});
            let tdcAtt = terrainMoi, tdcCible = terrainCible;
            armee.floods.filter((p) => p > 0).forEach((p) => {
                r.attaques.push({troupes : p, prise : p, tdcAttAvant : tdcAtt, tdcCibleAvant : tdcCible, pct : tdcCible > 0 ? Math.round(p / tdcCible * 100) : 0});
                tdcAtt += p;
                tdcCible -= p;
                unites -= p;
                creneaux--;
            });
            r.tdcAttFin = tdcAtt;
            r.tdcCibleFin = tdcCible;
            terrainMoi = tdcAtt;
        });
        // le surplus voyage avec la dernière attaque, sans rien prendre de plus
        let attaques = resultats.reduce((liste, r) => liste.concat(r.attaques), []);
        if(donnees.toutEnvoyer && attaques.length && unites > 0){
            attaques[attaques.length - 1].troupes += unites;
            unites = 0;
        }
        // répartition des types d'unités, attaque par attaque dans l'ordre d'envoi
        armee.floods = attaques.map((a) => a.troupes);
        armee.repartirUniteFlood();
        attaques.forEach((a, i) => {a.unites = armee.repartition[i];});
        return {resultats, disponible, reste : unites};
    }
    /**
    * Plan à préparer dans le jeu, une entrée par attaque, dans l'ordre d'envoi.
    *
    * @static
    * @method creerPlan
    */
    static creerPlan(resultats, maintenant = Date.now())
    {
        let attaques = [];
        resultats.forEach((r) => {
            r.attaques.forEach((a, i) => {
                attaques.push({idCible : r.cible.id, pseudo : r.cible.pseudo, numeroCible : i + 1, troupes : a.troupes, unites : a.unites.slice(), statut : "a_faire"});
            });
        });
        return {creation : maintenant, courante : 0, envoi : null, attaques};
    }
    static enregistrerPlan(plan)
    {
        Utils.ecrireStockage(MultiFlood.CLE, plan);
    }
    static supprimerPlan()
    {
        localStorage.removeItem(MultiFlood.CLE);
    }
    /**
    * Plan en cours de préparation, ou null s'il n'y en a pas, s'il est illisible ou périmé.
    *
    * @static
    * @method lirePlan
    */
    static lirePlan(maintenant = Date.now())
    {
        const plan = Utils.lireStockage(MultiFlood.CLE);
        if(!plan || !Array.isArray(plan.attaques) || !plan.attaques.length || !(maintenant - plan.creation < MultiFlood.DUREE_PLAN)){
            if(plan) MultiFlood.supprimerPlan();
            return null;
        }
        return plan;
    }
    /**
    * Indice de la prochaine attaque à préparer : la courante si elle est encore à faire, sinon la première à faire.
    *
    * @static
    * @method prochaine
    * @return {Integer} -1 si tout est envoyé
    */
    static prochaine(plan)
    {
        if(plan.attaques[plan.courante] && plan.attaques[plan.courante].statut === "a_faire")
            return plan.courante;
        return plan.attaques.findIndex((a) => a.statut === "a_faire");
    }
    /**
    * Prend en compte le résultat de l'envoi du formulaire du jeu (page affichée après validation).
    *
    * @static
    * @method confirmerEnvoi
    * @param {Object} plan
    * @param {Boolean} envoyee le jeu a confirmé « Vos troupes sont en marche »
    */
    static confirmerEnvoi(plan, envoyee)
    {
        if(plan.envoi != null && plan.attaques[plan.envoi]){
            if(envoyee){
                plan.attaques[plan.envoi].statut = "envoyee";
                plan.courante = plan.envoi + 1;
            }
        }
        plan.envoi = null;
        plan.courante = MultiFlood.prochaine(plan);
        return plan;
    }
    /**
    * Unités du plan à placer dans les champs du formulaire du jeu, par nom d'unité.
    *
    * @static
    * @method unitesParNom
    */
    static unitesParNom(unites)
    {
        let res = {};
        unites.forEach((n, i) => {res[NOM_UNITE[i + 1]] = n;});
        return res;
    }
}
