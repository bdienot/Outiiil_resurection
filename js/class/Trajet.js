/*
 * class/Trajet.js
 * Calculs de temps de trajet de l'onglet « Temps de trajet » de la boîte d'attaque :
 * heure de retour en loge d'un ennemi, heure de lancement pour le toucher à son retour,
 * estimation de sa vitesse d'attaque d'après deux attaques consécutives.
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Fonctions de calcul de trajets (sans accès au DOM ni au réseau).
*
* @class Trajet
*/
class Trajet
{
    /**
    * Distance entre deux positions de la carte.
    *
    * @static
    * @method distance
    */
    static distance(x1, y1, x2, y2)
    {
        return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
    }
    /**
    * Part du temps de trajet maximal (637 200 s sans vitesse d'attaque) parcourue sur une distance :
    * formule du jeu, 1 - e^(-distance / 350).
    *
    * @static
    * @method facteurDistance
    */
    static facteurDistance(distance)
    {
        return 1 - Math.exp(-distance / 350);
    }
    /**
    * Temps de trajet (s) pour une distance et une vitesse d'attaque : 0,9^VA × 637 200 × (1 - e^(-d / 350)).
    * Seule implémentation de la formule du jeu (Joueur.getTempsParcours, carte d'alliance, page ennemie.php).
    *
    * @static
    * @method tempsDistance
    */
    static tempsDistance(va, distance)
    {
        return Math.ceil(Math.pow(0.9, va) * 637200 * Trajet.facteurDistance(distance));
    }
    /**
    * Temps de trajet (s) entre deux positions pour une vitesse d'attaque.
    *
    * @static
    * @method temps
    */
    static temps(va, x1, y1, x2, y2)
    {
        return Trajet.tempsDistance(va, Trajet.distance(x1, y1, x2, y2));
    }
    /**
    * Heures de retour en loge de l'ennemi et de lancement pour le toucher à son retour.
    *
    * @static
    * @method capture
    * @param {Object} dernierMvt moment du dernier mouvement de l'ennemi (ou null)
    * @param {Integer} tempsTrajet temps de trajet ennemi -> cible (s)
    * @param {Integer} delaiCapture délai voulu après son retour en loge (s)
    * @param {Integer|null} tempsMoiVersEnnemi mon temps de trajet vers l'ennemi (s), null si l'ennemi est moi
    * @param {Object} maintenant moment courant
    * @return {Object} {retour : moment|null, lancer : moment|null, faisable : Boolean|null}
    */
    static capture(dernierMvt, tempsTrajet, delaiCapture, tempsMoiVersEnnemi, maintenant)
    {
        if(!dernierMvt || !dernierMvt.isValid())
            return {retour : null, lancer : null, faisable : null};
        let retour = dernierMvt.clone().add(tempsTrajet, 's');
        if(tempsMoiVersEnnemi == null)
            return {retour, lancer : null, faisable : null};
        let lancer = retour.clone().add(delaiCapture, 's').subtract(tempsMoiVersEnnemi, 's');
        return {retour, lancer, faisable : lancer.isAfter(maintenant)};
    }
    /**
    * Estime la vitesse d'attaque d'un joueur d'après deux attaques consécutives.
    * Hypothèse : entre ses deux touches il a fait cible 1 -> loge puis loge -> cible 2 sans pause
    * (hors temps en loge), soit T2 - T1 = t(va, d1) + tempsLoge + t(va, d2).
    *
    * @static
    * @method estimerVitesseAttaque
    * @param {Object} ennemi {x, y}
    * @param {Object} cible1 {x, y}
    * @param {Object} cible2 {x, y}
    * @param {Object} heure1 moment de la 1re touche
    * @param {Object} heure2 moment de la 2e touche
    * @param {Integer} tempsLoge secondes passées en loge entre les deux
    * @return {Object} {va, arrondi} ou {erreur}
    */
    static estimerVitesseAttaque(ennemi, cible1, cible2, heure1, heure2, tempsLoge = 0)
    {
        if(!heure1 || !heure2 || !heure1.isValid() || !heure2.isValid())
            return {erreur : "Les heures de touche sont invalides (format JJ-MM-AAAA HH:mm)."};
        let ecart = heure2.diff(heure1, "seconds") - tempsLoge;
        if(ecart <= 0)
            return {erreur : "L'écart entre les 2 attaques doit être positif."};
        let facteur = Trajet.facteurDistance(Trajet.distance(ennemi.x, ennemi.y, cible1.x, cible1.y)) + Trajet.facteurDistance(Trajet.distance(ennemi.x, ennemi.y, cible2.x, cible2.y)),
            k = ecart / (637200 * facteur);
        if(!Number.isFinite(k) || k <= 0 || k > 1)
            return {erreur : "Estimation impossible : données incohérentes (vérifiez les pseudos et les heures)."};
        let va = Math.log(k) / Math.log(0.9);
        if(va < 0 || va > 50)
            return {erreur : `Vitesse d'attaque estimée hors plage [0..50] : ${va.toFixed(2)}.`};
        return {va, arrondi : Math.round(va)};
    }
}
