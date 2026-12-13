/*
 * class/SimulationChasse.js
 * Portage du simulateur de chasse de Calystene, révision 2.00.38 (http://alliancead2.free.fr).
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Champ « uniteN » des formulaires du jeu (chasse, attaque, déplacement d'unités) -> indice d'Armee.unite.
* Le jeu numérote ses unités dans son propre ordre, pas celui de NOM_UNITE : unite7 est l'Artilleuse (indice 7),
* unite14 la Concierge d'élite (indice 6)... Seule table de correspondance de l'extension.
*/
const CHAMP_UNITE_ARMEE = {1 : 0, 2 : 1, 3 : 2, 4 : 3, 5 : 4, 6 : 5, 7 : 7, 8 : 8, 9 : 9, 10 : 10, 11 : 12, 12 : 13, 13 : 11, 14 : 6};
/**
* Champs unite1 à unite14 d'un formulaire du jeu pour une armée.
*
* @param {Array} unites nombre par unité, ordre d'Armee.unite
* @return {Object} {unite1 : …, …, unite14 : …}
*/
function champsUnites(unites)
{
    const champs = {};
    for(const champ in CHAMP_UNITE_ARMEE)
        champs["unite" + champ] = unites[CHAMP_UNITE_ARMEE[champ]] || 0;
    return champs;
}
/**
* Nom du champ du jeu (« uniteN ») d'une unité.
*
* @param {Integer} indice indice d'Armee.unite
* @return {String|null}
*/
function champUnite(indice)
{
    const champ = Object.keys(CHAMP_UNITE_ARMEE).find((c) => CHAMP_UNITE_ARMEE[c] == indice);
    return champ ? "unite" + champ : null;
}
/**
* Champ du jeton anti-rejeu à joindre à un envoi, tel que le jeu l'a fourni.
*
* @param {String|Object} jeton "nom=valeur" (Utils.jetonFormulaire), ou {nom, valeur}
* @return {Object} {nom : valeur}
*/
function champJeton(jeton)
{
    if(jeton && typeof jeton === "object") return {[jeton.nom] : jeton.valeur};
    const texte = String(jeton), egal = texte.indexOf("=");
    return {[texte.slice(0, egal)] : texte.slice(egal + 1)};
}

/**
* Calculs de chasse, sans accès au DOM. Les armées sont des tableaux de 14 nombres dans l'ordre
* de NOM_UNITE sans les ouvrières (indice 0 = JSN), comme Armee.unite.
*
* @class SimulationChasse
*/
class SimulationChasse
{
    /**
    * JSN envoyées avec chaque chasse quand des unités XP partent : pertes max × ce facteur.
    */
    static get FACTEUR_SECURITE()
    {
        return 2.0;
    }
    /**
    * Unités qui prennent l'XP, dans l'ordre de la 2.00.38 (Tu, Tk, A, C, S, JS, SN), indices d'Armee.unite.
    */
    static get ORDRE_XP()
    {
        return [12, 10, 7, 5, 4, 3, 1];
    }
    /**
    * Ordre d'envoi de toutes les unités : celles qui prennent l'XP, puis les autres, les JSN en dernier.
    */
    static get ORDRE_UNITE()
    {
        return [...SimulationChasse.ORDRE_XP, 13, 11, 9, 8, 6, 2, 0];
    }
    /**
    * Couleur d'une difficulté (ratio) dans les listes de choix.
    */
    static classeRatio(ratio)
    {
        return ratio <= 4 ? "black" : ratio <= 6 ? "red" : ratio <= 7.5 ? "orange" : "green";
    }
    /**
    * Attaque de base (hors bonus) d'une armée.
    */
    static attaqueBase(unites)
    {
        return unites.reduce((acc, n, i) => acc + n * ATT_UNITE[i + 1], 0);
    }
    /**
    * Attaque avec le bonus Armes.
    */
    static attaqueArmee(unites, armes)
    {
        const base = SimulationChasse.attaqueBase(unites);
        return base + base * armes / 10;
    }
    /**
    * Difficulté d'une chasse de `terrain` cm² qui arrive sur un TdC de `tdc` cm².
    */
    static difficulte(tdc, terrain)
    {
        return (terrain + tdc * 0.01) * Math.pow(1.04, Math.round(Math.log(tdc / 50) / Math.log(Math.pow(10, 0.1)))) * 3;
    }
    /**
    * Difficulté totale de `nombre` chasses de `terrain` cm², chacune arrivant sur le TdC apporté par les précédentes.
    */
    static difficulteTotale(tdcArrivee, terrain, nombre)
    {
        let difficulte = 0;
        for(let i = 0 ; i < nombre ; i++)
            difficulte += SimulationChasse.difficulte(tdcArrivee + terrain * i, terrain);
        return difficulte;
    }
    /**
    * Indice du ratio de référence des estimations de pertes : le plus proche en dessous du ratio réel (le pire cas).
    */
    static indexRatioRef(ratio)
    {
        let index = 0;
        for(let i = 0 ; i < RATIO_CHASSE.length ; i++)
            if(RATIO_CHASSE[i] <= ratio + 0.0001) index = i;
        return index;
    }
    /**
    * Pertes estimées, en nombre de JSN tuées.
    */
    static pertes(indexRatio, difficulte, bouclier)
    {
        const facteur = difficulte / (10 + bouclier) * 10;
        return {
            MIN : PERTE_MIN_CHASSE[indexRatio] * facteur,
            AVG : PERTE_MOY_CHASSE[indexRatio] * facteur,
            MAX : PERTE_MAX_CHASSE[indexRatio] * facteur
        };
    }
    /**
    * Durée d'une chasse en secondes.
    */
    static duree(tdcLancement, terrain, vitesseChasse)
    {
        return Math.round((terrain + tdcLancement) * Math.pow(0.9, vitesseChasse));
    }
    /**
    * Terrain par chasse pour un retour dans `secondes` secondes (Calystene 2.00.33). Peut être < 1 : retour impossible.
    */
    static terrainPourRetour(secondes, tdcLancement, vitesseChasse)
    {
        return Math.floor(secondes / Math.pow(0.9, vitesseChasse) - tdcLancement);
    }
    /**
    * Nombre de chasses et terrain par chasse qui gardent le ratio au moins au niveau visé.
    * La recherche (héritée du simulateur Excel de 2009) part d'un quart du TdC de lancement.
    */
    static calculerChasses(ratio, attArmee, nombreMax, tdcArrivee, terrainMin, nombreFixe = 0, terrainFixe = 0)
    {
        const cible = ratio + 0.0001,
            ratioDe = (t, n) => attArmee / SimulationChasse.difficulteTotale(tdcArrivee, t, n);
        let terrain = terrainFixe > 0 ? terrainFixe : Math.max(1, terrainMin),
            nombre = nombreFixe > 0 ? nombreFixe : 1;
        if(!nombreFixe)
            while(ratioDe(terrain, nombre + 1) >= cible && nombre < nombreMax) nombre++;
        if(!terrainFixe){
            // trop difficile : on baisse le terrain, par puissances de dix décroissantes
            for(let j = 5000000000000 ; j > 4 ; j /= 10)
                while(terrain > j && terrain > 1 && ratioDe(terrain - j, nombre) < cible) terrain -= j;
            while(terrain > 1 && ratioDe(terrain - 1, nombre) < cible) terrain--;
            // trop facile : on l'augmente
            for(let j = 5000000000000 ; j > 4 ; j /= 10)
                while(ratioDe(terrain + j, nombre) >= cible) terrain += j;
            while(ratioDe(terrain + 1, nombre) >= cible) terrain++;
            // 2.00.38 : les petites chasses pouvaient finir 1 cm² au-dessus du ratio
            while(terrain > 1 && ratioDe(terrain, nombre) < cible) terrain--;
        }
        return {nombre, terrain};
    }
    /**
    * Répartit l'armée entre les chasses, de la dernière à la première : les JSN d'abord (deux fois les pertes max
    * quand des unités XP partent, sinon au prorata de la difficulté), puis les autres unités jusqu'à la part
    * d'attaque de la chasse. La première chasse prend tout ce qui reste.
    */
    static repartir(unites, tdcArrivee, terrain, nombre, indexRef, bouclier)
    {
        const dispo = unites.slice(),
            difficulte = SimulationChasse.difficulteTotale(tdcArrivee, terrain, nombre),
            base = SimulationChasse.attaqueBase(unites),
            chasses = new Array(nombre),
            ordre = SimulationChasse.ORDRE_UNITE;
        let restante = difficulte;
        for(let c = nombre - 1 ; c >= 0 ; c--){
            const envoi = new Array(NB_UNITES).fill(0),
                diff = SimulationChasse.difficulte(tdcArrivee + c * terrain, terrain),
                pertes = SimulationChasse.pertes(indexRef, diff, bouclier),
                xp = SimulationChasse.ORDRE_XP.some((u) => dispo[u] > 0);
            let att = difficulte ? diff * base / difficulte : 0;
            if(xp)
                envoi[0] = Math.round(pertes.MAX * SimulationChasse.FACTEUR_SECURITE);
            else{
                envoi[0] = Math.round(dispo[0] * diff / restante);
                restante -= diff;
            }
            if(!c || envoi[0] > dispo[0] || envoi[0] < 0) envoi[0] = dispo[0];
            dispo[0] -= envoi[0];
            att -= envoi[0] * ATT_UNITE[1];
            for(const u of ordre){
                if(dispo[u] <= 0 || att <= 0) continue;
                let n = dispo[u] * ATT_UNITE[u + 1] > att ? Math.round(att / ATT_UNITE[u + 1]) : dispo[u];
                // Écart volontaire avec la 2.00.38 (repris de Toolzzz), qui teste `envoi[u] + n` ici : pour le
                // complément de JSN, les JSN de sécurité seraient comptées deux fois et la chasse prendrait tout le stock.
                if(!c || n > dispo[u] || n < 0) n = dispo[u];
                envoi[u] += n;
                dispo[u] -= n;
                att -= n * ATT_UNITE[u + 1];
            }
            chasses[c] = {unites : envoi, difficulte : diff, pertes};
        }
        return chasses;
    }
    /**
    * Simulation complète : nombre et terrain des chasses, ratio, pertes, répartition.
    *
    * @param {Object} p unites, armes, bouclier, tdcLancement, tdcArrivee, ratio, nombreMax,
    *   et en option nombreFixe / terrainFixe (0 = calculé)
    */
    static simuler(p)
    {
        const tdcArrivee = Math.max(1, p.tdcArrivee),
            tdcLancement = Math.max(1, p.tdcLancement),
            attArmee = SimulationChasse.attaqueArmee(p.unites, p.armes),
            {nombre, terrain} = SimulationChasse.calculerChasses(p.ratio, attArmee, p.nombreMax, tdcArrivee, Math.round(tdcLancement / 4), p.nombreFixe || 0, p.terrainFixe || 0),
            difficulte = SimulationChasse.difficulteTotale(tdcArrivee, terrain, nombre),
            ratio = attArmee / difficulte,
            indexRef = SimulationChasse.indexRatioRef(ratio),
            chasses = SimulationChasse.repartir(p.unites, tdcArrivee, terrain, nombre, indexRef, p.bouclier).map((c) => {
                const att = SimulationChasse.attaqueArmee(c.unites, p.armes);
                return {...c, att, ratio : att / c.difficulte};
            });
        return {nombre, terrain, attArmee, difficulte, ratio, indexRef, pertes : SimulationChasse.pertes(indexRef, difficulte, p.bouclier), chasses};
    }
    /**
    * Ce que donnerait chaque ratio de la liste en laissant le simulateur choisir le nombre et le terrain.
    */
    static apercusRatios(p)
    {
        const tdcArrivee = Math.max(1, p.tdcArrivee),
            attArmee = SimulationChasse.attaqueArmee(p.unites, p.armes),
            terrainMin = Math.round(Math.max(1, p.tdcLancement) / 4);
        return RATIO_CHASSE.map((r, i) => {
            if(!attArmee) return null;
            const {nombre, terrain} = SimulationChasse.calculerChasses(r, attArmee, p.nombreMax, tdcArrivee, terrainMin);
            return {nombre, terrain, pertes : SimulationChasse.pertes(i, SimulationChasse.difficulteTotale(tdcArrivee, terrain, nombre), p.bouclier)};
        });
    }
    /**
    * Chasses réglées sur les pertes acceptées plutôt que sur un ratio : pour chaque nombre de chasses jusqu'à
    * `nombreMax`, le plus grand terrain par chasse dont les pertes estimées (moyennes ou max) restent sous le seuil.
    * Le ratio doit rester d'au moins 1 : en dessous, les tables de pertes ne disent rien.
    *
    * @param {Object} p unites, armes, bouclier, vitesse, tdcLancement, tdcArrivee, nombreMax, pertesMax, critere ("AVG" ou "MAX")
    * @return {Array} une option par nombre de chasses possible
    */
    static parPertes(p)
    {
        const tdcArrivee = Math.max(1, p.tdcArrivee),
            attArmee = SimulationChasse.attaqueArmee(p.unites, p.armes),
            evaluer = (terrain, nombre) => {
                const difficulte = SimulationChasse.difficulteTotale(tdcArrivee, terrain, nombre),
                    ratio = attArmee / difficulte,
                    indexRef = SimulationChasse.indexRatioRef(ratio);
                return {difficulte, ratio, indexRef, pertes : SimulationChasse.pertes(indexRef, difficulte, p.bouclier)};
            },
            // les pertes croissent avec le terrain : recherche dichotomique
            tient = (terrain, nombre) => {
                const e = evaluer(terrain, nombre);
                return e.ratio >= RATIO_CHASSE[0] && e.pertes[p.critere] <= p.pertesMax;
            },
            options = [];
        if(!attArmee) return options;
        for(let nombre = 1 ; nombre <= p.nombreMax && tient(1, nombre) ; nombre++){
            let bas = 1, haut = 2;
            while(tient(haut, nombre)){
                bas = haut;
                haut *= 2;
            }
            while(haut - bas > 1){
                const milieu = Math.floor((bas + haut) / 2);
                if(tient(milieu, nombre)) bas = milieu;
                else haut = milieu;
            }
            const duree = SimulationChasse.duree(Math.max(1, p.tdcLancement), bas, p.vitesse);
            options.push({nombre, terrain : bas, duree, rentabilite : nombre * bas / duree * 86400, ...evaluer(bas, nombre)});
        }
        return options;
    }
    /**
    * Nombre de chasses que proposerait le lanceur (quart du TdC minimum par chasse) au ratio de référence donné :
    * sert à marquer la ligne « lanceur » de l'onglet « Par pertes ».
    */
    static nombreLanceur(ratio, p)
    {
        return SimulationChasse.calculerChasses(ratio, SimulationChasse.attaqueArmee(p.unites, p.armes), p.nombreMax, Math.max(1, p.tdcArrivee), Math.round(Math.max(1, p.tdcLancement) / 4)).nombre;
    }
    /**
    * Pertes si le TdC vaut `nouveauTdc` au lieu du `tdcArrivee` prévu quand les chasses arrivent. Les armées restent
    * celles de la répartition : chaque chasse a son propre nouveau ratio (son attaque était calibrée sur le ratio de
    * référence au TdC prévu).
    */
    static pertesAutreTdc(attArmee, tdcArrivee, nouveauTdc, terrain, nombre, indexRef, bouclier)
    {
        const somme = {MIN : 0, AVG : 0, MAX : 0},
            prevu = Math.max(1, tdcArrivee),
            nouveau = Math.max(1, nouveauTdc);
        for(let c = 0 ; c < nombre ; c++){
            const nouvelleDiff = SimulationChasse.difficulte(nouveau + terrain * c, terrain),
                ancienneDiff = SimulationChasse.difficulte(prevu + terrain * c, terrain),
                pertes = SimulationChasse.pertes(SimulationChasse.indexRatioRef(ancienneDiff * RATIO_CHASSE[indexRef] / nouvelleDiff), nouvelleDiff, bouclier);
            somme.MIN += pertes.MIN;
            somme.AVG += pertes.AVG;
            somme.MAX += pertes.MAX;
        }
        const ratio = attArmee / SimulationChasse.difficulteTotale(nouveau, terrain, nombre);
        return {...somme, ratio, indexRef : SimulationChasse.indexRatioRef(ratio)};
    }
    /**
    * Champs du formulaire d'AcquerirTerrain.php pour une chasse.
    *
    * @param {Integer} terrain
    * @param {Array} unites nombre par unité, ordre d'Armee.unite
    * @param {String|Object} jeton tel que lu dans la page du jeu : "nom=valeur" (Utils.jetonFormulaire) ou {nom, valeur}
    * @return {Object}
    */
    static donneesChasse(terrain, unites, jeton)
    {
        return {...champJeton(jeton), ChoixArmee : "1", AcquerirTerrain : terrain, ...champsUnites(unites)};
    }
    /**
    * Lance des chasses de `terrain` cm², une à la fois, au moins 2 secondes entre deux. Le jeton de chaque envoi est
    * celui de la réponse précédente, tel que le jeu le fournit ; à défaut, la page d'AcquerirTerrain.php est relue.
    * Arrêt à la première chasse refusée ou à la première erreur. Chaque chasse lancée est notée dans TroupesDehors.
    * La confirmation du joueur est à demander avant.
    *
    * @param {Integer} terrain
    * @param {Array} repartitions unités de chaque chasse, ordre d'Armee.unite
    * @param {Object} options intervalle (ms), surChasse(indice, ok, message) appelé après chaque tentative
    * @return {Promise<Integer>} nombre de chasses lancées
    */
    static async envoyerChasses(terrain, repartitions, options = {})
    {
        const url = location.origin + "/AcquerirTerrain.php",
            intervalle = Math.max(2000, options.intervalle || 0),
            surChasse = options.surChasse || (() => {}),
            jetonDe = (html) => html ? Utils.jetonFormulaire(Utils.parseHtml(html)) : null;
        let lancees = 0, page = null;
        try{
            for(let i = 0 ; i < repartitions.length ; i++){
                if(i) await new Promise((resolve) => setTimeout(resolve, intervalle));
                let jeton = jetonDe(page);
                // pas de jeton dans la réponse précédente : on relit le formulaire du jeu
                if(!jeton){
                    page = await $.ajax({url, timeout : 15000});
                    jeton = jetonDe(page);
                }
                if(!jeton){
                    surChasse(i, false, "Impossible de relire le formulaire de chasse : envoi arrêté.");
                    break;
                }
                page = await $.ajax({url, method : "POST", data : SimulationChasse.donneesChasse(terrain, repartitions[i], jeton), timeout : 15000});
                if(String(page).indexOf("La chasse est lancée.") < 0){
                    surChasse(i, false, "La chasse n'a pas pu être lancée : envoi arrêté.");
                    break;
                }
                if(typeof TroupesDehors !== "undefined") TroupesDehors.enregistrerChasse(repartitions[i]);
                lancees++;
                surChasse(i, true, "La chasse est lancée.");
            }
        }catch(e){
            surChasse(lancees, false, "Erreur réseau : envoi arrêté.");
        }
        return lancees;
    }
}
