/*
 * class/CarteAlliance.js
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi) :
 * filtres par grade et par joueur, chaîne entre plus proches voisins, export d'image.
 **********************************************************************/

/**
* Fonctions de calcul de la carte d'alliance (sans interface) : grades des membres,
* filtres mémorisés, chaîne d'envois entre plus proches voisins et export PNG du graphique.
*
* @class CarteAlliance
*/
class CarteAlliance
{
    /**
    * Temps de trajet de base (sans Vitesse d'attaque) entre deux fourmilières.
    *
    * @method tempsEntre
    * @param {Object} a {x, y} coordonnées du jeu
    * @param {Object} b {x, y}
    * @return {Integer} secondes
    */
    static tempsEntre(a, b)
    {
        return Trajet.temps(0, a.x, a.y, b.x, b.y);
    }
    /**
    * Matrice des temps de trajet entre les membres (calculée une seule fois par chaîne).
    *
    * @private
    * @method _matrice
    */
    static _matrice(membres)
    {
        const n = membres.length, matrice = new Array(n);
        for(let i = 0 ; i < n ; i++){
            matrice[i] = new Array(n);
            for(let j = 0 ; j < n ; j++)
                matrice[i][j] = i == j ? 0 : (j < i ? matrice[j][i] : CarteAlliance.tempsEntre(membres[i], membres[j]));
        }
        return matrice;
    }
    /**
    * Ordre de passage (indices) depuis un départ : plus proche voisin, puis amélioration 2-opt
    * (on inverse un morceau du parcours tant que ça raccourcit le total), sans retour au départ.
    *
    * @private
    * @method _ordreDepuis
    */
    static _ordreDepuis(n, matrice, depart)
    {
        const ordre = [depart], restants = [];
        for(let i = 0 ; i < n ; i++)
            if(i != depart) restants.push(i);
        while(restants.length){
            const dernier = ordre[ordre.length - 1];
            let meilleur = 0;
            for(let j = 1 ; j < restants.length ; j++)
                if(matrice[dernier][restants[j]] < matrice[dernier][restants[meilleur]]) meilleur = j;
            ordre.push(restants.splice(meilleur, 1)[0]);
        }
        // temps entre la position k et la suivante (rien en bout de chaîne)
        const suivant = (k) => k + 1 < n ? ordre[k + 1] : -1, t = (a, b) => a < 0 || b < 0 ? 0 : matrice[a][b];
        let ameliore = n > 3;
        while(ameliore){
            ameliore = false;
            for(let i = 1 ; i < n - 1 ; i++)
                for(let k = i + 1 ; k < n ; k++){
                    const avant = t(ordre[i - 1], ordre[i]) + t(ordre[k], suivant(k)), apres = t(ordre[i - 1], ordre[k]) + t(ordre[i], suivant(k));
                    if(apres < avant){
                        // inversion du morceau i..k
                        for(let a = i, b = k ; a < b ; a++, b--)
                            [ordre[a], ordre[b]] = [ordre[b], ordre[a]];
                        ameliore = true;
                    }
                }
        }
        return ordre;
    }
    /**
    * Temps de chaque étape d'un ordre de passage donné.
    *
    * @method chaineDepuisOrdre
    * @param {Array} ordre membres dans l'ordre de passage
    * @return {Object} {ordre, etapes, total, max}
    */
    static chaineDepuisOrdre(ordre)
    {
        const etapes = ordre.slice(1).map((m, k) => CarteAlliance.tempsEntre(ordre[k], m));
        return {
            ordre : ordre,
            etapes : etapes,
            total : etapes.reduce((s, v) => s + v, 0),
            max : etapes.length ? Math.max(...etapes) : 0
        };
    }
    /**
    * Chaîne depuis un départ imposé.
    *
    * @method calculerChaine
    * @param {Array} membres membres affichés ({pseudo, x, y})
    * @param {Object} depart membre de départ (élément de membres)
    */
    static calculerChaine(membres, depart, matrice = null)
    {
        const indice = membres.indexOf(depart);
        if(indice < 0) return null;
        matrice = matrice || CarteAlliance._matrice(membres);
        return CarteAlliance.chaineDepuisOrdre(CarteAlliance._ordreDepuis(membres.length, matrice, indice).map((i) => membres[i]));
    }
    /**
    * Départ libre : on essaie chaque membre comme départ et on garde la chaîne la plus courte,
    * orientée du bas vers le haut de la carte d'Outiiil (axe vertical = coordonnée x du jeu ;
    * la parcourir dans un sens ou dans l'autre prend le même temps).
    *
    * @method chaineLaPlusCourte
    */
    static chaineLaPlusCourte(membres)
    {
        if(!membres.length) return null;
        const matrice = CarteAlliance._matrice(membres);
        let meilleure = null;
        for(const depart of membres){
            const chaine = CarteAlliance.calculerChaine(membres, depart, matrice);
            if(!meilleure || chaine.total < meilleure.total) meilleure = chaine;
        }
        const ordre = meilleure.ordre;
        if(ordre[0].x > ordre[ordre.length - 1].x || (ordre[0].x == ordre[ordre.length - 1].x && ordre[0].y > ordre[ordre.length - 1].y)){
            ordre.reverse();
            meilleure.etapes.reverse();
        }
        return meilleure;
    }
    /**
    * Grade d'alliance lisible : le grade est du texte libre, on retire les remplisseurs invisibles.
    *
    * @method nettoyerGrade
    */
    static nettoyerGrade(grade)
    {
        return Utils.texteDe(grade == null ? "" : String(grade)).replace(/[ㅤ ​⠀]+/g, " ").replace(/\s+/g, " ").trim();
    }
    /**
    * Grades des membres, relevés par Outiiil sur la page des membres de l'alliance
    * (cache « outiiil_alliance » de la classe Alliance ; l'API officielle ne donne pas le grade).
    *
    * @method grades
    * @return {Object} pseudo (en minuscules) -> grade ; objet vide si aucun grade n'est connu.
    */
    static grades(membres = Alliance.chargerMembres())
    {
        const grades = {};
        let connu = false;
        for(const pseudo in membres || {}){
            const grade = CarteAlliance.nettoyerGrade(membres[pseudo] && membres[pseudo].rang);
            if(grade){
                grades[pseudo.toLowerCase()] = grade;
                connu = true;
            }
        }
        return connu ? grades : {};
    }
    /**
    * @method gradeDe
    */
    static gradeDe(grades, pseudo)
    {
        return grades[String(pseudo).toLowerCase()] || "Sans grade";
    }
    /**
    * Grades présents, les plus portés en tête (puis ordre alphabétique).
    *
    * @method listeGrades
    * @return {Array} [{grade, pseudos}]
    */
    static listeGrades(membres, grades)
    {
        const groupes = new Map();
        for(const membre of membres){
            const grade = CarteAlliance.gradeDe(grades, membre.pseudo);
            if(!groupes.has(grade)) groupes.set(grade, []);
            groupes.get(grade).push(membre.pseudo);
        }
        return [...groupes.entries()].map(([grade, pseudos]) => ({grade : grade, pseudos : pseudos}))
            .sort((a, b) => b.pseudos.length - a.pseudos.length || a.grade.localeCompare(b.grade));
    }
    /**
    * Membres affichés : on mémorise les joueurs *masqués*, un nouveau membre est donc visible par défaut.
    *
    * @method filtrer
    * @param {Array} membres
    * @param {Array|Set} masques pseudos masqués
    */
    static filtrer(membres, masques)
    {
        const ensemble = masques instanceof Set ? masques : new Set(masques || []);
        return membres.filter((m) => !ensemble.has(m.pseudo));
    }
    /**
    * État d'une case de groupe (grade) : cochée si tous ses membres sont affichés,
    * partielle si une partie seulement l'est.
    *
    * @method etatGroupe
    * @return {Object} {coche, partiel, visibles}
    */
    static etatGroupe(pseudos, masques)
    {
        const ensemble = masques instanceof Set ? masques : new Set(masques || []), visibles = pseudos.filter((p) => !ensemble.has(p)).length;
        return {coche : visibles == pseudos.length, partiel : visibles > 0 && visibles < pseudos.length, visibles : visibles};
    }
    /**
    * Clé de mémorisation (par serveur et par alliance).
    *
    * @private
    * @method _cle
    */
    static _cle(nom)
    {
        return `outiiil_${nom}_${Utils.serveur}_${Utils.alliance}`;
    }
    static _lire(nom)
    {
        try{
            return Utils.lireStockage(CarteAlliance._cle(nom), {});
        }catch(e){
            return {};
        }
    }
    static _ecrire(nom, valeur)
    {
        try{
            Utils.ecrireStockage(CarteAlliance._cle(nom), valeur);
        }catch(e){
            console.warn("Outiiil : enregistrement de la carte impossible.", e);
        }
    }
    /**
    * @method chargerMasques
    * @return {Set} pseudos masqués
    */
    static chargerMasques()
    {
        const filtres = CarteAlliance._lire("carteFiltres");
        return new Set(Array.isArray(filtres.joueurs) ? filtres.joueurs : []);
    }
    static sauverMasques(masques)
    {
        CarteAlliance._ecrire("carteFiltres", {joueurs : [...masques]});
    }
    /**
    * @method chargerOptionsChaine
    * @return {Object} {depart, tracer}
    */
    static chargerOptionsChaine()
    {
        const options = CarteAlliance._lire("carteChaine");
        return {depart : options.depart || "", tracer : !!options.tracer};
    }
    static sauverOptionsChaine(options)
    {
        CarteAlliance._ecrire("carteChaine", {depart : options.depart || "", tracer : !!options.tracer});
    }
    /**
    * Texte SVG autonome du graphique Highcharts (Highcharts de base n'a pas getSVG sans le module exporting).
    *
    * @method svgDuGraphique
    */
    static svgDuGraphique(chart)
    {
        const svg = chart.container.querySelector("svg").cloneNode(true);
        // boutons et infobulle ne doivent pas apparaître sur l'image
        svg.querySelectorAll(".highcharts-tooltip, .highcharts-reset-zoom, .highcharts-button").forEach((elt) => elt.remove());
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        svg.setAttribute("width", chart.chartWidth);
        svg.setAttribute("height", chart.chartHeight);
        // les clip-path peuvent pointer vers l'URL complète de la page : on les rend locaux
        return new XMLSerializer().serializeToString(svg).replace(/url\((["']?)[^)#"']*#/g, "url($1#");
    }
    /**
    * Dessine le graphique dans un canvas, avec un titre en tête.
    *
    * @method canvasDuGraphique
    * @return {Promise<HTMLCanvasElement>}
    */
    static canvasDuGraphique(chart, titre, fond = "#ffffff", couleurTexte = "#000000")
    {
        return new Promise((resolve, reject) => {
            const image = new Image(), entete = titre ? 26 : 0, largeur = chart.chartWidth, hauteur = chart.chartHeight;
            image.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = largeur;
                canvas.height = hauteur + entete;
                const ctx = canvas.getContext("2d");
                ctx.fillStyle = fond || "#ffffff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
                if(titre){
                    ctx.fillStyle = couleurTexte || "#000000";
                    ctx.font = "bold 14px sans-serif";
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillText(titre, largeur / 2, entete / 2 + 2);
                }
                ctx.drawImage(image, 0, entete, largeur, hauteur);
                resolve(canvas);
            };
            image.onerror = () => reject(new Error("Image SVG illisible"));
            image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(CarteAlliance.svgDuGraphique(chart));
        });
    }
    /**
    * @method blobDuGraphique
    * @return {Promise<Blob>} image PNG
    */
    static blobDuGraphique(chart, titre, fond, couleurTexte)
    {
        return CarteAlliance.canvasDuGraphique(chart, titre, fond, couleurTexte).then((canvas) => new Promise((resolve, reject) => {
            canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Génération PNG impossible")), "image/png");
        }));
    }
    /**
    * Télécharge l'image PNG du graphique.
    *
    * @method telechargerPng
    */
    static telechargerPng(chart, titre, nomFichier, fond, couleurTexte)
    {
        return CarteAlliance.blobDuGraphique(chart, titre, fond, couleurTexte).then((blob) => {
            const lien = document.createElement("a");
            lien.href = URL.createObjectURL(blob);
            lien.download = nomFichier;
            lien.style.display = "none";
            document.body.appendChild(lien);
            lien.click();
            document.body.removeChild(lien);
            setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
        });
    }
    /**
    * Copie l'image PNG du graphique dans le presse-papiers. À appeler directement dans le
    * gestionnaire du clic : la promesse est confiée à ClipboardItem pour garder l'activation utilisateur.
    *
    * @method copierPng
    */
    static copierPng(chart, titre, fond, couleurTexte)
    {
        if(!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === "undefined")
            return Promise.reject(new Error("Presse-papiers indisponible"));
        return navigator.clipboard.write([new ClipboardItem({"image/png" : CarteAlliance.blobDuGraphique(chart, titre, fond, couleurTexte)})]);
    }
}
