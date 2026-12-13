/*
 * page/Armee.js
 * Page Armee.php : statistiques de l'armée, antisonde et attaques en cours.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de fonction pour la page /Armee.php.
*
* @class PageArmee
* @constructor
*/
class PageArmee
{
    constructor(boiteComptePlus)
    {
        /**
        * Accés à la boite compte+
        */
        this._boiteComptePlus = boiteComptePlus;
        /**
        * Armée sur le terrain.
        *
        * @private
        * @property armeeTdc
        * @type Class
        */
        this._armeeTdc = null;
        /**
        * Armée en dome.
        *
        * @private
        * @property armeeDome
        * @type Class
        */
        this._armeeDome = null;
        /**
        * Armée en loge.
        *
        * @private
        * @property armeeLoge
        * @type Class
        */
        this._armeeLoge = null;
        /**
        * Nombre d'attaques (et de renforts) en cours, et places d'attaque restantes.
        *
        * @private
        * @property nbAttaque
        * @type Integer
        */
        this._nbAttaque = Utils.mouvementsEnCours("attaque", $("#centre").text());
        this._placesAttaque = Utils.placesRestantes("attaque", $("#centre").text());
    }
    executer()
    {
        this.recupererArmees();
        // Affichage du nombre d'attaque restante
        $("h3:eq(2)").append(` ${this._nbAttaque}, reste : ${this._placesAttaque}.</p>`);
        // Affichage du nombre total d'unité
        $("h3:first").append(` (${numeral(this._armeeTdc.getSommeUnite() + this._armeeDome.getSommeUnite() + this._armeeLoge.getSommeUnite()).format()})</p>`);
        // Bouton antisonde
        $(".simulateur:eq(0) tr:eq(0)").after(`<tr><td colspan="10" class='right'><button id='o_replaceArmee' class='o_button f_success'>Replacer l'armée</button></td></tr>`);
        $("#o_replaceArmee").click(() => {
            if(this._armeeLoge.getSommeUnite() + this._armeeDome.getSommeUnite() + this._armeeTdc.getSommeUnite()){
                let premiereUnite = this.indicePremiereUnite();
                let nbUniteDispo = this._armeeLoge.unite[premiereUnite] + this._armeeDome.unite[premiereUnite] + this._armeeTdc.unite[premiereUnite];
                // si j'ai assez d'unité pour mettre les antisonde en param
                if(nbUniteDispo >= monProfil.parametre["uniteAntisondeDome"].valeur + monProfil.parametre["uniteAntisondeTerrain"].valeur){
                    // si les unités en terrain et dome ne sont pas dans les bornes dasn antisonde on replace tout sinon on est bon
                    if(!this.estPlacePourAntiSonde(premiereUnite, monProfil.parametre["uniteAntisondeTerrain"].valeur, monProfil.parametre["uniteAntisondeDome"].valeur))
                        this.placerAntisondeSuffisant(premiereUnite, nbUniteDispo);
                    else
                        $.toast({...TOAST_INFO, text : "Votre armée est déjà placée correctement."});
                }else{
                    if(!this.estPlacePourAntiSonde(premiereUnite, 1, nbUniteDispo * 0.3))
                        this.placerAntisondeInsuffisant(premiereUnite, nbUniteDispo);
                    else
                        $.toast({...TOAST_INFO, text : "Votre armée est déjà placée correctement."});
                }
            }else
                $.toast({...TOAST_ERROR, text : "Aucune unité n'est transférable."});
            return false;
        });

        if(!Utils.comptePlus) this.plus();
        // Affichage du temps Hof de votre armée
        $(".simulateur:first").append("<tr><td colspan=10>Temps <span class='gras' title='Hall Of Fame' >HOF : " + Utils.shortcutTime(this._armeeTdc.getTemps(0) + this._armeeDome.getTemps(0) + this._armeeLoge.getTemps(0)) + "</span>, Temps relatif : <span class='gras'>" + Utils.shortcutTime(this._armeeTdc.getTemps(monProfil.getTDP()) + this._armeeDome.getTemps(monProfil.getTDP()) + this._armeeLoge.getTemps(monProfil.getTDP())) + "</span></td></tr>");
        // Affichage des statistiques detaillés
        this.afficherStatistique();
        return this;
    }
    /**
    * Initialise les armées en terrain de chasse, en dôme et en loge, en un seul parcours du tableau du jeu.
    *
    * @private
    * @method recupererArmees
    */
    recupererArmees()
    {
        const tdc = {}, dome = {}, loge = {};
        $(`.simulateur tr[align=center]:lt(${NB_UNITES})`).each((i, elt) => {
            const unite = $(elt).find(".pas_sur_telephone").text(), cellules = $(elt).find("td");
            if(!unite) return;
            const nbrTdc = numeral($(elt).find("td:nth-child(3) span").text()).value(),
                nbrLoge = numeral($(elt).find("td:nth-last-child(2)").text()).value();
            if(nbrTdc) tdc[unite] = nbrTdc;
            // dôme : la dernière cellule non vide entre le terrain et la loge
            cellules.slice(3, cellules.length - 2).each((i2, elt2) => {
                const nbr = numeral($(elt2).text()).value();
                if(nbr) dome[unite] = nbr;
            });
            if(nbrLoge) loge[unite] = nbrLoge;
        });
        this._armeeTdc = new Armee({unite : tdc});
        this._armeeDome = new Armee({unite : dome});
        this._armeeLoge = new Armee({unite : loge});
    }
    indicePremiereUnite()
    {
        // on trouve d'abord la premiere unite dispo c'est elle qui sert d'antisonde
        for(let i = 0 ; i < this._armeeTdc.unite.length ; i++)
            if(this._armeeTdc.unite[i] + this._armeeDome.unite[i] + this._armeeLoge.unite[i])
                return i;
        return -1;
    }
    estPlacePourAntiSonde(indUnite, nbUniteTerrain, nbUniteDome)
    {
        if(indUnite != -1){
            // si on a des unites autres que la premiere en terrain ou dome on est mal place
            for(let i = 0 ; i < this._armeeTdc.unite.length ; i++){
                if(this._armeeTdc.unite[i] > 0 && i != indUnite)
                    return false;
                if(this._armeeDome.unite[i] > 0 && i != indUnite)
                    return false;
            }
            // si on assez d'unite on doit respecter les bornes
            if(this._armeeTdc.unite[indUnite] + this._armeeDome.unite[indUnite] + this._armeeLoge.unite[indUnite] > nbUniteTerrain + nbUniteDome){
                // si la premiere unite n'est pas dans les bornes on est mal place
                if(this._armeeDome.unite[indUnite] > nbUniteDome || this._armeeDome.unite[indUnite] < nbUniteDome * 0.9 || this._armeeTdc.unite[indUnite] > nbUniteTerrain || this._armeeTdc.unite[indUnite] < nbUniteTerrain * 0.9)
                    return false;
            }
            return true;
        }else
            return false;
    }
    /**
    * Nombre au hasard entre 90 % et 100 % de la cible (pour ne pas laisser un nombre rond).
    */
    static aleatoire90(cible)
    {
        return Math.round(cible * 0.9 + Math.random() * cible * 0.1);
    }
    /**
    * Replace l'antisonde quand on a assez d'unités : tout en loge, puis le dôme et le terrain selon les paramètres.
    */
    placerAntisondeSuffisant(indUnite, nbTroupeDispo)
    {
        let dome = PageArmee.aleatoire90(monProfil.parametre["uniteAntisondeDome"].valeur);
        if(nbTroupeDispo < dome) dome = PageArmee.aleatoire90(nbTroupeDispo);
        let terrain = PageArmee.aleatoire90(monProfil.parametre["uniteAntisondeTerrain"].valeur);
        if(nbTroupeDispo - dome < terrain) terrain = PageArmee.aleatoire90(nbTroupeDispo - dome);
        return this.placerAntisonde(indUnite, dome, terrain);
    }
    /**
    * Replace l'antisonde quand on manque d'unités : 30 % en dôme, 1 en terrain.
    */
    placerAntisondeInsuffisant(indUnite, nbTroupeDispo)
    {
        return this.placerAntisonde(indUnite, Math.round(nbTroupeDispo * 0.3), 1);
    }
    /**
    * Rapatrie tout en loge puis envoie dome unités au dôme et terrain unités au terrain.
    * Une requête à la fois ; le jeton est relu dans chaque réponse (le jeu le renouvelle), sinon sur Armee.php.
    */
    placerAntisonde(indUnite, dome, terrain)
    {
        const unite = champUnite(indUnite);
        const etapes = [
            "deplacement=3",
            `Transferer=Envoyer&LieuOrigine=3&LieuDestination=2&ChoixUnite=${unite}&nbTroupes=${dome}`,
            `Transferer=Envoyer&LieuOrigine=3&LieuDestination=1&ChoixUnite=${unite}&nbTroupes=${terrain}`
        ];
        const echec = () => $.toast({...TOAST_ERROR, text : "Le replacement de l'armée a échoué : rechargez la page pour voir où sont vos unités."});
        const suivante = (indice, jeton) => {
            if(indice >= etapes.length) return location.replace("/Armee.php");
            if(!jeton) // pas de jeton dans la réponse précédente : on relit la page
                return $.ajax({url : location.origin + "/Armee.php", timeout : 15000}).then((html) => {
                    const relu = Utils.jetonFormulaire(Utils.parseHtml(html));
                    relu ? suivante(indice, relu) : echec();
                }, echec);
            $.ajax({url : `${location.origin}/Armee.php?${etapes[indice]}&${jeton}`, method : "POST", timeout : 15000})
                .then((html) => suivante(indice + 1, Utils.jetonFormulaire(Utils.parseHtml(html))), echec);
        };
        $("#o_replaceArmee").prop("disabled", true);
        suivante(0, Utils.jetonFormulaire());
        return this;
    }
    /**
    * Ajoute les fonctionnalités du compte+. Affiche les infos sur l'armée et les fléches dans le tableau des unités.
    *
    * @private
    * @method plus
    */
    plus()
    {
        // Affiche les fléches de deplacement des unités (liens du jeu : jeton de la page)
        const jeton = Utils.jetonFormulaire();
        if(jeton) $(".simulateur td").each((i, elt) => {
            if(/^[0-9,]+$/.test($(elt).text().replace(/ /g, ''))){
                let info   = $(elt).find('span').attr('id').replace(/\(|\)/g, '');
                let nbUnit = info.split(',')[0], nomUnit = info.split(',')[1].replace(/\'/g, ''), lieuDep = info.split(',')[2];
                if(lieuDep != 3){
                    let lien = "Armee.php?Transferer&nbTroupes=" + nbUnit + "&ChoixUnite=" + nomUnit + "&LieuOrigine=" + lieuDep + "&LieuDestination=" + (~~(lieuDep) + 1) + "&" + jeton;
                    $(elt).next().html(`<a href="${lien}" class='cursor'><img width='9' height='15' src='https://img2.fourmizzz.fr/images/bouton/fleche-champs-droite.gif'/></a>`);
                }
                if(lieuDep != 1){
                    let lien = "Armee.php?Transferer&nbTroupes=" + nbUnit + "&ChoixUnite=" + nomUnit + "&LieuOrigine=" + lieuDep + "&LieuDestination=" + (~~(lieuDep) - 1) + "&" + jeton;
                    $(elt).prev().html(`<a href="${lien}" class='cursor'><img width='9' height='15' src='https://img2.fourmizzz.fr/images/bouton/fleche-champs-gauche.gif'/></a>`);
                }
            }
        });
        // Affichage des infos sur l'armée selon son placement
        const bouclier = monProfil.niveauRecherche[RECH.BOUCLIER], armes = monProfil.niveauRecherche[RECH.ARMES],
            niveauLieu = (nom) => ~~($(`span:contains("${nom}")`).text().replace(/\D/g, '')),
            lieux = [LIEU.TERRAIN, LIEU.DOME, LIEU.LOGE], niveaux = [0, niveauLieu("Dôme"), niveauLieu("Loge")];
        this.afficherLigne("vie", "Vie", IMG_VIE, (armee, l) => armee.getTotalVie(bouclier, lieux[l], niveaux[l]), (armee) => armee.getBaseVie());
        this.afficherLigne("att", "Dégâts en Attaque", IMG_ATT, (armee) => armee.getTotalAtt(armes), (armee) => armee.getBaseAtt(), true);
        this.afficherLigne("def", "Dégâts en Défense", IMG_DEF, (armee) => armee.getTotalDef(armes), (armee) => armee.getBaseDef());
        this.afficherLigneConsommation();
        // retour des attaques en cours, sauvegardées même s'il n'y en a plus
        PageArmee.suivreAttaques(this._boiteComptePlus, true);
    }
    /**
    * Attaques en cours listées par la page (Armee.php, ennemie.php) : affiche le retour de chacune
    * (renforts compris) et enregistre les attaques dans la boîte Compte+.
    *
    * @static
    * @method suivreAttaques
    * @param {BoiteComptePlus} boiteComptePlus
    * @param {Boolean} memeVide enregistrer aussi une liste vide (plus aucune attaque en cours)
    */
    static suivreAttaques(boiteComptePlus, memeVide)
    {
        const lignes = TroupesDehors.lignesAttaques();
        lignes.forEach((l) => $(l.elt).after(`<span class='small'> - Retour le ${Utils.roundMinute(l.secondes).format("D MMM YYYY à HH[h]mm")}</span>`));
        const listeAttaque = lignes.filter((l) => !l.renfort).map((l) => ({cible : l.cible, exp : moment(l.retour)}));
        if(listeAttaque.length || memeVide) boiteComptePlus.enregistrer("attaque", listeAttaque, "cible");
    }
    /**
    * Ajoute sous le tableau du jeu deux lignes (avec bonus, sans bonus) pour le terrain, le dôme et la loge ;
    * un clic bascule de l'une à l'autre.
    *
    * @private
    * @method afficherLigne
    * @param {String} classe classe des deux lignes (vie, att, def)
    * @param {String} libelle
    * @param {String} img
    * @param {Function} avecBonus (armee, indice du lieu) -> valeur avec bonus
    * @param {Function} horsBonus (armee) -> valeur hors bonus
    * @param {Boolean} paire ligne sur fond alterné
    */
    afficherLigne(classe, libelle, img, avecBonus, horsBonus, paire = false)
    {
        const armees = [this._armeeTdc, this._armeeDome, this._armeeLoge],
            classes = `${classe}${paire ? " ligne_paire" : ""} cursor`,
            cellules = (valeur) => armees.map((armee, l) => `<td colspan=3>${img} ${numeral(valeur(armee, l)).format()}</td>`).join("");
        $(".simulateur tr[align=center]:last").after(`<tr align='center' class='${classes}'><td>${libelle} (AB)</td>${cellules(avecBonus)}</tr>
            <tr align='center' class='${classes}' style='display:none;'><td>${libelle} (HB)</td>${cellules(horsBonus)}</tr>`);
        $("." + classe).click(() => {$("." + classe).toggle();});
    }
    /**
    * Affiche les informations supplémentaires sur la consommation des armées.
    *
    * @private
    * @method afficherLigneConsommation
    */
    afficherLigneConsommation()
    {
        let line = `<tr align='center' class='ligne_paire'>
             <td>Consommation Journalière</td>
             <td colspan=3>${IMG_POMME} ${numeral(this._armeeTdc.getConsommation(1)).format()}</td>
             <td colspan=3>${IMG_POMME} ${numeral(this._armeeDome.getConsommation(2)).format()}</td>
             <td colspan=3>${IMG_POMME} ${numeral(this._armeeLoge.getConsommation(3)).format()}</td>
             </tr>`;
        $(".simulateur tr[align=center]:last").after(line);
    }
    afficherStatistique()
    {
        const bouclier = monProfil.niveauRecherche[RECH.BOUCLIER], armes = monProfil.niveauRecherche[RECH.ARMES],
            armees = [this._armeeTdc, this._armeeDome, this._armeeLoge],
            somme = (valeur) => `<td>${numeral(armees.reduce((acc, armee) => acc + valeur(armee), 0)).format()}</td>`,
            lignes = [
                [" class=\"ligne_paire\"", `${IMG_VIE} Vie`, (a) => a.getNonXpBaseVie(), (a) => a.getNonXpTotalVie(bouclier), (a) => a.getBaseVie(), (a) => a.getTotalVie(bouclier)],
                ["", `${IMG_ATT} Attaque`, (a) => a.getNonXpBaseAtt(), (a) => a.getNonXpTotalAtt(armes), (a) => a.getBaseAtt(), (a) => a.getTotalAtt(armes)],
                [" class=\"ligne_paire\"", `${IMG_DEF} Défense`, (a) => a.getNonXpBaseDef(), (a) => a.getNonXpTotalDef(armes), (a) => a.getBaseDef(), (a) => a.getTotalDef(armes)]
            ].map(([classe, libelle, ...valeurs]) => `<tr${classe}><td class="left">${libelle}</td>${valeurs.map(somme).join("")}</tr>`).join("");
        $(".simulateur:first").after(`<br/><div id="o_statArmee" class="simulateur">
            <h3>Statistiques</h3>
            <table class="centre o_maxWidth" cellspacing=0>
                <tr class="ligne_paire gras"><td></td><td colspan="2">Non XP</td><td colspan="2">Total</td></tr>
                <tr class="gras"><td></td><td>HB</td><td>AB</td><td>HB</td><td>AB</td></tr>
                ${lignes}
            </table>
        </div>`);
        $("#o_statArmee").width($(".simulateur:first").width());
    }
}
