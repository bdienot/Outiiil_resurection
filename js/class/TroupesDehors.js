/*
 * class/TroupesDehors.js
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Registre des troupes parties en chasse ou en attaque, pour compter toute l'armée du joueur
* alors qu'Armee.php ne montre que la garnison.
*
* Hors Compte+, aucune page du jeu ne donne la composition des troupes parties : on la mémorise
* à l'envoi (formulaires du jeu, lanceur de chasses, flood), puis on lie chaque envoi à la ligne
* que le jeu affiche (Armee.php pour les attaques, Ressources.php pour les chasses) : un envoi récent
* prend l'id le plus élevé non encore lié. Seules comptent les entrées liées à une ligne que le jeu
* affiche encore : une entrée disparaît à son heure de retour (arrivée de l'attaque, fin de la chasse),
* dès que sa ligne n'est plus listée (annulation), et un envoi jamais retrouvé (refusé) est oublié.
* Une chasse ou une attaque lancée hors de ce navigateur n'est pas comptée.
*
* Entrée : {type : "chasse"|"attaque", id, unite (ordre d'Armee.unite), lancee, retour, vu}
*
* @class TroupesDehors
*/
const CLE_TROUPES_DEHORS = "outiiil_troupesDehors";
// pages du jeu déjà lues (sessionStorage), gardées DUREE_CACHE_TROUPES secondes
const CLE_PAGES_TROUPES = "outiiil_troupesDehorsPages";
const DUREE_CACHE_TROUPES = 180;
// délai (s) laissé à un envoi pour apparaître dans la liste du jeu
const DELAI_LIAISON_TROUPES = 5;
// au-delà (s), un envoi jamais lié est oublié
const DUREE_VIE_ENVOI = 3600;

class TroupesDehors
{
    /**
    * Charge le registre en purgeant les troupes rentrées et les envois trop anciens.
    */
    static charger()
    {
        let liste = Utils.lireStockage(CLE_TROUPES_DEHORS, []);
        if(!Array.isArray(liste)) liste = [];
        return liste.filter((t) => t.id ? t.retour > Date.now() : Date.now() - t.lancee < DUREE_VIE_ENVOI * 1000);
    }
    static sauvegarder(liste)
    {
        try{ Utils.ecrireStockage(CLE_TROUPES_DEHORS, liste); }catch(e){}
    }
    /**
    * Mémorise un envoi (pas encore lié à une ligne du jeu). Les pages gardées en cache sont
    * oubliées : elles ne listent pas encore cet envoi.
    *
    * @param {String} type "chasse" ou "attaque"
    * @param {Array} unite nombre par unité, ordre d'Armee.unite
    */
    static enregistrer(type, unite)
    {
        if(!Array.isArray(unite) || !unite.some((nb) => nb > 0)) return;
        const liste = TroupesDehors.charger();
        liste.push({type, id : null, unite : unite.map((nb) => parseInt(nb) || 0), lancee : Date.now(), retour : null, vu : null});
        TroupesDehors.sauvegarder(liste);
        try{ sessionStorage.removeItem(CLE_PAGES_TROUPES); }catch(e){}
    }
    static enregistrerChasse(unite)
    {
        TroupesDehors.enregistrer("chasse", unite);
    }
    static enregistrerAttaque(unite)
    {
        TroupesDehors.enregistrer("attaque", unite);
    }
    /**
    * Met le registre en phase avec les lignes du jeu d'un type (toutes celles en cours) :
    * liaison des envois aux ids les plus élevés, purge des entrées dont la ligne a disparu
    * et des envois jamais apparus.
    *
    * @param {String} type
    * @param {Array} lignes [{id, retour (ms)}]
    * @param {Number} instant moment (ms) où la page a été lue
    * @return {Array} registre à jour
    */
    static synchroniser(type, lignes, instant = Date.now())
    {
        lignes = [...lignes].sort((a, b) => a.id - b.id);
        let liste = TroupesDehors.charger();
        const duType = liste.filter((t) => t.type == type),
            idsLies = duType.filter((t) => t.id).map((t) => t.id),
            // seuls les envois partis avant la lecture de la page peuvent y figurer
            envois = duType.filter((t) => !t.id && t.lancee <= instant).sort((a, b) => a.lancee - b.lancee),
            candidates = lignes.filter((l) => !idsLies.includes(l.id)),
            nb = Math.min(envois.length, candidates.length);
        envois.slice(envois.length - nb).forEach((envoi, i) => {
            const ligne = candidates[candidates.length - nb + i];
            envoi.id = ligne.id;
            envoi.retour = ligne.retour;
            envoi.vu = instant;
        });
        liste = liste.filter((t) => {
            if(t.type != type) return true;
            if(!t.id) return t.lancee > instant - DELAI_LIAISON_TROUPES * 1000;
            const ligne = lignes.find((l) => l.id == t.id);
            if(ligne){
                t.retour = ligne.retour;
                t.vu = Math.max(t.vu || 0, instant);
                return true;
            }
            // une page lue avant la liaison ne peut pas témoigner de l'annulation
            return t.vu != null && t.vu > instant;
        });
        TroupesDehors.sauvegarder(liste);
        return liste;
    }
    static synchroniserChasses(lignes, instant = Date.now())
    {
        return TroupesDehors.synchroniser("chasse", lignes, instant);
    }
    static synchroniserAttaques(lignes, instant = Date.now())
    {
        return TroupesDehors.synchroniser("attaque", lignes.filter((l) => !l.renfort), instant);
    }
    /**
    * Nombre de chaque unité dehors (ordre d'Armee.unite), entrées liées seulement.
    *
    * @param {String} type "chasse", "attaque" ou null pour les deux
    * @return {Array}
    */
    static total(type = null)
    {
        return TroupesDehors.charger().filter((t) => t.id && (!type || t.type == type))
            .reduce((total, t) => total.map((nb, i) => nb + (t.unite[i] || 0)), new Array(NB_UNITES).fill(0));
    }
    /* ------------------------------------------------------------------ */
    /* ---- Lecture des pages du jeu ------------------------------------ */
    /* ------------------------------------------------------------------ */
    /**
    * Secondes du compte à rebours du jeu dans le script voisin : reste(secondes, "...").
    */
    static secondesScript(script)
    {
        const m = $(script).text().match(/reste\(\s*(\d+)/);
        return m ? parseInt(m[1]) : NaN;
    }
    /**
    * Chasses en cours listées par Ressources.php.
    *
    * @param {jQuery} racine document (ou fragment) de Ressources.php
    * @param {Number} instant moment (ms) de la lecture
    * @return {Array} [{id, retour}]
    */
    static extraireChasses(racine = $(document), instant = Date.now())
    {
        const lignes = [];
        racine.find("span[id^='chasse_']").each((i, elt) => {
            const secondes = TroupesDehors.secondesScript($(elt).parent().nextAll("script").first()),
                id = parseInt(elt.id.split("_")[1]);
            if(!isNaN(secondes) && !isNaN(id)) lignes.push({id, retour : instant + secondes * 1000});
        });
        return lignes;
    }
    /**
    * Attaques en cours (« Vous allez attaquer ») et renforts listés par une page du jeu (Armee.php, ennemie.php),
    * dans l'ordre de la page. Seul lecteur de ces lignes : extraireAttaques (registre) et PageArmee.suivreAttaques
    * (affichage du retour, boîte Compte+) s'en servent.
    *
    * @param {jQuery} racine document (ou fragment) de la page
    * @param {Number} instant moment (ms) de la lecture
    * @return {Array} [{elt (compteur du jeu), id, secondes, retour (ms), renfort, cible (texte, attaque seulement)}]
    */
    static lignesAttaques(racine = $(document), instant = Date.now())
    {
        const lignes = [];
        racine.find("span[id^='attaque_']").each((i, elt) => {
            const secondes = TroupesDehors.secondesScript($(elt).nextAll("script").first()),
                id = parseInt(elt.id.split("_")[1]),
                // attaque normale : la cible est un lien juste avant le compteur
                renfort = !$(elt).prev().find("a").addBack("a").length;
            if(!isNaN(secondes) && !isNaN(id)) lignes.push({elt, id, secondes, retour : instant + secondes * 1000, renfort, cible : renfort ? null : $(elt).prev().text()});
        });
        return lignes;
    }
    /**
    * Attaques en cours et renforts, sous la forme gardée dans le registre et le cache de session.
    *
    * @return {Array} [{id, retour, renfort}]
    */
    static extraireAttaques(racine = $(document), instant = Date.now())
    {
        return TroupesDehors.lignesAttaques(racine, instant).map(({id, retour, renfort}) => ({id, retour, renfort}));
    }
    /**
    * Indice d'Armee.unite d'un libellé d'unité du jeu (apostrophes ’ ou ').
    */
    static indiceUnite(libelle)
    {
        const normaliser = (t) => String(t).replace(/[’']/g, "'").trim().toLowerCase();
        return NOM_UNITE.findIndex((nom) => normaliser(nom) == normaliser(libelle)) - 1;
    }
    /**
    * Armée d'Armee.php (même lecture qu'Armee.chargeData), d'un seul lieu si demandé.
    *
    * @param {jQuery} racine document (ou fragment) d'Armee.php
    * @param {Integer} lieu 0 : tous ; sinon lieu du jeu (1 terrain de chasse, 2 dôme, 3 loge)
    * @return {Array} nombre par unité, ordre d'Armee.unite
    */
    static lireArmee(racine, lieu = 0)
    {
        const unite = new Array(NB_UNITES).fill(0);
        racine.find(`.simulateur tr[align='center']:lt(${NB_UNITES})`).each((i, tr) => {
            const indice = TroupesDehors.indiceUnite($(tr).find(".pas_sur_telephone").text());
            if(indice < 0) return;
            $(tr).find("td span").each((j, span) => {
                // id du jeu : (nombre,'uniteX',lieu)
                if(lieu && !String($(span).attr("id") || "").replace(/\s/g, "").endsWith("," + lieu + ")")) return;
                unite[indice] += parseInt($(span).text().replace(/[^0-9]/g, "")) || 0;
            });
        });
        return unite;
    }
    /**
    * Ouvrières parties avec les convois envoyés que liste commerce.php : le jeu ne les affiche
    * pas, on les déduit de la charge (une ouvrière par lot qu'elle peut porter).
    */
    static ouvrieresConvoi(racine)
    {
        const entier = (t) => parseInt(String(t).replace(/\D/g, "")) || 0,
            capacite = Couts.chargeOuvriere(parseInt(monProfil.niveauConstruction[CONSTR.ETABLE_PUCERONS]) || 0);
        return racine.find("strong").toArray()
            .map((elt) => $(elt).text().match(/Vous allez livrer\s*([\d\s]+?)\s*et\s*([\d\s]+?)\s*à/))
            .filter(Boolean)
            .reduce((total, m) => total + Math.ceil((entier(m[1]) + entier(m[2])) / capacite), 0);
    }
    /**
    * Unités saisies dans un formulaire du jeu (champs unite1 à unite14, cf. CHAMP_UNITE_ARMEE dans SimulationChasse.js).
    *
    * @param {jQuery} formulaire
    * @return {Array|null} ordre d'Armee.unite, null si le formulaire n'a pas ces champs
    */
    static uniteFormulaire(formulaire)
    {
        const unite = new Array(NB_UNITES).fill(0);
        let trouve = false;
        for(const champ in CHAMP_UNITE_ARMEE){
            const input = formulaire.find(`[name='unite${champ}']`);
            if(!input.length) continue;
            trouve = true;
            unite[CHAMP_UNITE_ARMEE[champ]] = Math.max(0, Math.floor(numeral(input.val()).value() || 0));
        }
        return trouve ? unite : null;
    }
    /**
    * Lit les pages du jeu nécessaires (une requête par page, l'une après l'autre), ou les
    * garde de la session si elles ont moins de DUREE_CACHE_TROUPES secondes.
    *
    * @param {Boolean} forcer relire toutes les pages
    * @return {Promise<Object>} {armee : {t, garnison, attaques}, ressources : {t, chasses}, commerce : {t, ouvrieres}}
    */
    static async lirePages(forcer = false)
    {
        let cache = {};
        try{ cache = JSON.parse(sessionStorage.getItem(CLE_PAGES_TROUPES)) || {}; }catch(e){}
        const frais = (cle) => !forcer && cache[cle] && Date.now() - cache[cle].t < DUREE_CACHE_TROUPES * 1000,
            lire = async (cle, url, extraire) => {
                if(frais(cle)) return;
                try{
                    const html = await $.ajax({url : location.origin + url}), t = Date.now();
                    cache[cle] = {t, ...extraire(Utils.parseHtml(html), t)};
                }catch(e){
                    delete cache[cle];
                }
            };
        await lire("armee", "/Armee.php", (page, t) => ({garnison : TroupesDehors.lireArmee(page), attaques : TroupesDehors.extraireAttaques(page, t)}));
        await lire("ressources", "/Ressources.php", (page, t) => ({chasses : TroupesDehors.extraireChasses(page, t)}));
        await lire("commerce", "/commerce.php", (page) => ({ouvrieres : TroupesDehors.ouvrieresConvoi(page)}));
        TroupesDehors.memoriserPages(cache);
        return cache;
    }
    static memoriserPages(cache)
    {
        try{ sessionStorage.setItem(CLE_PAGES_TROUPES, JSON.stringify(cache)); }catch(e){}
    }
    /**
    * Armée complète : garnison d'Armee.php, troupes dehors du registre, ouvrières en convoi.
    *
    * @return {Promise<Object|null>} {garnison, chasse, attaque, dehors, ouvrieresConvoi}
    */
    static async compter(forcer = false)
    {
        const pages = await TroupesDehors.lirePages(forcer);
        if(pages.armee) TroupesDehors.synchroniserAttaques(pages.armee.attaques, pages.armee.t);
        if(pages.ressources) TroupesDehors.synchroniserChasses(pages.ressources.chasses, pages.ressources.t);
        return {
            garnison : pages.armee ? pages.armee.garnison : null,
            chasse : TroupesDehors.total("chasse"),
            attaque : TroupesDehors.total("attaque"),
            dehors : TroupesDehors.total(),
            ouvrieresConvoi : pages.commerce ? pages.commerce.ouvrieres : null
        };
    }
    /* ------------------------------------------------------------------ */
    /* ---- Suivi sur les pages du jeu ---------------------------------- */
    /* ------------------------------------------------------------------ */
    /**
    * À appeler sur chaque page : synchronise le registre avec les listes affichées
    * (Armee.php, Ressources.php) et mémorise les envois faits avec les formulaires du jeu.
    */
    static surveiller()
    {
        const t = Date.now();
        let cache = null;
        try{ cache = JSON.parse(sessionStorage.getItem(CLE_PAGES_TROUPES)) || {}; }catch(e){ cache = {}; }
        if(location.pathname === "/Armee.php" && $(".simulateur tr[align='center']").length){
            const attaques = TroupesDehors.extraireAttaques($(document), t);
            TroupesDehors.synchroniserAttaques(attaques, t);
            cache.armee = {t, garnison : TroupesDehors.lireArmee($(document)), attaques};
            TroupesDehors.memoriserPages(cache);
        }
        if(location.pathname === "/Ressources.php" && $("#boite_tdc").length){
            const chasses = TroupesDehors.extraireChasses($(document), t);
            TroupesDehors.synchroniserChasses(chasses, t);
            cache.ressources = {t, chasses};
            TroupesDehors.memoriserPages(cache);
        }
        // formulaire d'attaque du jeu : les unités saisies partent telles quelles
        $(document).on("submit.o_troupesDehors", "#formulaireChoixArmee", (e) => {
            const unite = TroupesDehors.uniteFormulaire($(e.currentTarget));
            if(unite) TroupesDehors.enregistrerAttaque(unite);
        });
        // formulaire de chasse du jeu : avec les champs d'unités on les lit, sinon (hors Compte+) le jeu
        // envoie toute l'armée du terrain de chasse, relue juste avant l'envoi puis le formulaire est
        // renvoyé tel quel, quoi qu'il arrive à la lecture
        $("form[action='AcquerirTerrain.php']").each((i, form) => {
            let relue = false;
            $(form).on("submit.o_troupesDehors", (e) => {
                if(relue || !(numeral($(form).find("#AcquerirTerrain").val()).value() > 0)) return;
                const unite = TroupesDehors.uniteFormulaire($(form));
                if(unite){
                    TroupesDehors.enregistrerChasse(unite);
                    return;
                }
                if(typeof form.requestSubmit !== "function") return;
                e.preventDefault();
                relue = true;
                const bouton = e.originalEvent && e.originalEvent.submitter;
                Promise.resolve($.ajax({url : location.origin + "/Armee.php", timeout : 4000}))
                    .then((html) => TroupesDehors.enregistrerChasse(TroupesDehors.lireArmee(Utils.parseHtml(html), 1)))
                    .catch(() => {})
                    .finally(() => form.requestSubmit(bouton || undefined));
            });
        });
    }
}
