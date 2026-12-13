/*
 * class/Combat.js
 * Rapport de combat : analyse tour par tour, pertes, XP et rendu (messagerie, forum).
 * Hraesvelg
 **********************************************************************/

/**
* Analyse d'un rapport de combat et simulation d'un combat.
*
* @class Combat
* @constructor
*/
class Combat
{
    constructor(parametres = {})
    {
        /**
        * id du RC dans la messagerie sinon un datetime pour l'analyse dans la boite ou la simulation
        */
        this._id = parametres["id"] || -1;
        /**
        * texte correspondant au RC pour l'analyse
        */
        this._rc = parametres["RC"] || "";
        /**
        * lieu du combat
        */
        this._lieu = parametres["lieu"] || 0;
        /**
        * dateheure du RC seulement pour l'analyse dans la messagerie
        */
        this._dateHeure = parametres["dateHeure"] || -1;
        /**
        * si on est attaquant ou defenseur
        * 0 : attaquant
        * 1 : defenseur
        */
        this._pointDeVue = parametres["pointDeVue"] || 0;
        /**
        * attaquant dans le combat
        */
        this._attaquant = new Joueur({pseudo : "Attaquant"});
        /*
        * pour l'analyse on peut calculer plusieurs solutions de bonus
        */
        this._attaquantBonusLieu = new Array();
        /**
        * armée du joueur 1 correspondant au vous
        */
        this._armeeAv = parametres["attaquant"] || new Armee();
        /**
        * armee du joueur 1 aprés combat
        */
        this._armeePe = null;
        /**
        * armée du joueur 1 aprés combat avec xp
        */
        this._armeeAp = null;
        /**
        * defenseur dans le combat
        */
        this._defenseur = new Joueur({pseudo : "Défenseur"});
        /*
        * pour l'analyse on peut calculer plusieurs solutions de bonus
        */
        this._defenseurBonusLieu = new Array();
        this._defenseurTDP = new Array();
        /**
        * arméee du joueur 2 avant combat
        */
        this._armeeEnnemieAv = parametres["defenseur"] || new Armee();
        /**
        * armée du joueur 2 aprés combat
        */
        this._armeeEnnemieAp = null;
        this._tour = new Array();
    }
    get lieu() { return this._lieu; }
    set lieu(newLieu) { this._lieu = newLieu; }
    get position() { return this._pointDeVue; }
    set position(newPosition) { this._pointDeVue = newPosition; }
    get attaquant() { return this._attaquant; }
    set attaquant(newJoueur) { this._attaquant = newJoueur; }
    get defenseur() { return this._defenseur; }
    set defenseur(newJoueur) { this._defenseur = newJoueur; }
    get armee1() { return this._armeeAv; }
    set armee1(newArmee) { this._armeeAv = newArmee; }
    get armee1Ap() { return this._armeeAp; }
    set armee1Ap(newArmee) { this._armeeAp = newArmee; }
    get armee2() { return this._armeeEnnemieAv; }
    set armee2(newArmee) { this._armeeEnnemieAv = newArmee; }
    get armee2Ap() { return this._armeeEnnemieAp; }
    set armee2Ap(newArmee) { this._armeeEnnemieAp = newArmee; }
    get bonusDefenseur() { return this._defenseurBonusLieu; }
    set bonusDefenseur(newBonus) { this._defenseurBonusLieu = newBonus; }
    /**
    * Calcule le niveau d'armes en fonction des degats.
    *
    * @private
    * @method calculerArmes
    * @param {Integer} fdf de base
    * @param {Integer} fdf avec bonus
    * @return {Integer} le niveau d'armes
    */
    calculerArmes(base, bonus)
    {
        return Math.round(bonus / base * 10);
    }
    /**
    * Calcule le niveau du bouclier.
    *
    * @private
    * @method calculerBouclier
    * @param {Integer} degat
    * @param {Object} armee1
    * @param {Object} armee2
    * @return {Integer} le niveau de bouclier
    */
    calculerBouclier(degat, armee1, armee2)
    {
        let viePerdue = armee1.getBaseVie() - armee2.getBaseVie();
        return viePerdue ? Math.round(((degat - viePerdue) / viePerdue) * 10) : -1;
    }
    /**
    * Calcule le bonus vie selon le lieu.
    *
    * @private
    * @method calculerBouclierLieu
    * @param {Integer} degat
    * @param {Object} armee1
    * @param {Object} armee2
    * @param {Integer} armes
    * @return {String} les solutions possibles.
    */
    calculerBouclierLieu(lieu, degat, armee1, armee2, armes)
    {
        let solution = new Array(), viePerdue = armee1.getBaseVie() - armee2.getBaseVie(), tmpLieu = -1;
        switch(lieu){
            case 1 :
                for(let bouclier = armes - 3 ; bouclier <= armes + 2 ; bouclier++){
                    tmpLieu = (((degat - viePerdue) / viePerdue) * 20 - 2) - (2 * bouclier);
                    if(tmpLieu <= 45 && tmpLieu >= 0)
                        solution.push(bouclier + '/' + Math.round(tmpLieu));
                }
                break;
            case 2 :
                for(let bouclier = armes - 3 ; bouclier <= armes + 2 ; bouclier++){
                    tmpLieu = (((degat - viePerdue) / viePerdue) * 20 / 3 - 2) - (2 * bouclier / 3);
                    if(Math.abs(tmpLieu - Math.round(tmpLieu)) < 0.2 && tmpLieu <= 45 && tmpLieu >= 0)
                        solution.push(bouclier + '/' + Math.round(tmpLieu));
                }
                break;
            default :
                break;
        }
        return solution;
    }
    calculerTDP(armee)
    {
        let tmpTDP = new Array();
        for(let i = 0 ; i < 140 ; i++){
            let tempsPonte = armee.getTemps(i) % 60;
            // si le nombre est trés proche de 60 ou de 0
            if(Math.abs(tempsPonte - 60) < 0.01 || tempsPonte < 0.01)
                tmpTDP.push(i);
        }
        return tmpTDP;
    }
    /**
    * Analyse un rapport sous forme de string.
    *
    * @private
    * @method analyse
    */
    analyse()
    {
        try{
            return this._analyser();
        }catch(erreur){
            console.warn("Outiiil : rapport de combat non analysable", erreur);
            return false;
        }
    }
    _analyser()
    {
        let motCle = new Array("Troupes en défense : ", "Troupes en attaque : ", "Vous infligez", "ennemie inflige", "et en tue", "et tuez", "dégâts");
        // si le RC contient bien les mots clés
        if(this._rc.includes("Troupes en défense : ") && this._rc.includes("Troupes en attaque : ") && motCle.some((substring) => {return this._rc.includes(substring);})){
            let tmpPseudo = new Array();
            // recup du lieu
            this._lieu = this._rc.includes("Loge") ? 2 : (this._rc.includes("fourmilière") ? 1 : 0);
            this._attaquant.pseudo = "Vous";
            // Récuperation des armées si on nous attaque on est en défense
            if(this._rc.includes("attaque votre") || this._rc.includes("attaque une de vos colonies")){
                this._pointDeVue = 1;
                this._armeeAv.parseArmee(this._rc.split("Troupes en défense : ")[1].split(".")[0]);
                this._armeeEnnemieAv.parseArmee(this._rc.split("Troupes en attaque : ")[1].split(".")[0]);
                tmpPseudo = this._rc.split(" attaque")[0].split(" ");
                this._defenseur.pseudo = tmpPseudo.length > 1 ? tmpPseudo[tmpPseudo.length - 1] : tmpPseudo[0];
            }else{ // sinon en attaque
                this._armeeAv.parseArmee(this._rc.split("Troupes en attaque : ")[1].split(".")[0]);
                this._armeeEnnemieAv.parseArmee(this._rc.split("Troupes en défense : ")[1].split(".")[0]);
                // attaque attaque sur colonisateur
                if(this._rc.includes("mais une armée d'occupation est déjà présente")){
                    this._defenseur.pseudo = this._rc.split("e de ")[1].split(",")[0];
                // attaque normale
                }else if(this._rc.includes("Vous attaquez l")){
                    this._defenseur.pseudo = this._rc.split("e de ")[1].split("\nTroupes")[0];
                    this._defenseurTDP = this.calculerTDP(this._armeeEnnemieAv);
                // rebellion
                }else{
                    this._defenseur.pseudo = this._rc.split("contre ")[1].split("\nTroupes")[0];
                }
            }
            // On calcule l'armée du joueur 1 en sortie
            this._armeePe = Combat.retirerPertes(this._rc, this._armeeAv, "et en tue");
            this._armeeAp = Combat.ajouterXP(this._rc, this._armeePe);
            // On calcule l'armée du joueur 2 en sortie
            this._armeeEnnemieAp = Combat.retirerPertes(this._rc, this._armeeEnnemieAv, "et tuez");
            // "vous" et "l'ennemi" : défenseur et attaquant si on est attaqué, l'inverse sinon
            const [vous, ennemi] = this._pointDeVue == 1 ? [this._defenseur, this._attaquant] : [this._attaquant, this._defenseur],
                [bonusLieuVous, bonusLieuEnnemi] = this._pointDeVue == 1 ? ["_defenseurBonusLieu", "_attaquantBonusLieu"] : ["_attaquantBonusLieu", "_defenseurBonusLieu"];
            // Calcule du niveau d'arme du "Vous"
            const degats = this._lireDegats("Vous infligez");
            vous.niveauRecherche[RECH.ARMES] = this.calculerArmes(degats.base, degats.bonus);
            // Calcule du niveau d'arme de "l'ennemie"
            const degatsEnnemi = this._lireDegats("ennemie inflige");
            ennemi.niveauRecherche[RECH.ARMES] = this.calculerArmes(degatsEnnemi.base, degatsEnnemi.bonus);
            // (le niveau d'armes passé à calculerBouclierLieu est celui du défenseur puis de l'attaquant, quel que soit le point de vue, comme avant la factorisation)
            // On peut calculer le bouclier du joueur 2 ("ennemie") si on n'est pas en OS ou qu'on à perdu
            if(this._rc.split("et tuez").length > 2 || this._rc.indexOf("Vous avez gagné") == -1){
                if(this._rc.includes("attaque votre") || this._lieu == LIEU.TERRAIN)
                    ennemi.niveauRecherche[RECH.BOUCLIER] = this.calculerBouclier(degats.base + degats.bonus, this._armeeEnnemieAv, Combat.retirerPertes(this._rc, this._armeeEnnemieAv, "et tuez", 2));
                else
                    this[bonusLieuEnnemi] = this.calculerBouclierLieu(this._lieu, degats.base + degats.bonus, this._armeeEnnemieAv, Combat.retirerPertes(this._rc, this._armeeEnnemieAv, "et tuez", 2), this._defenseur.niveauRecherche[RECH.ARMES]);
            }
            // On peut calculer le bouclier du joueur 1 ("vous") si on n'est pas en OS ou qu'on à gagner
            if(this._rc.split("et en tue").length > 2 || this._rc.includes("Vous avez gagné")){
                if(!this._rc.includes("attaque votre") || this._lieu == LIEU.TERRAIN)
                    vous.niveauRecherche[RECH.BOUCLIER] = this.calculerBouclier(degatsEnnemi.base + degatsEnnemi.bonus, this._armeeAv, Combat.retirerPertes(this._rc, this._armeeAv, "et en tue", 2));
                else
                    this[bonusLieuVous] = this.calculerBouclierLieu(this._lieu, degatsEnnemi.base + degatsEnnemi.bonus, this._armeeAv, Combat.retirerPertes(this._rc, this._armeeAv, "et en tue", 2), this._attaquant.niveauRecherche[RECH.ARMES]);
            }
            return true;
        }
        return false;
    }
    /**
    * Dégâts d'une ligne du rapport, « 3 000(+ 3 000) dégâts » : base et bonus d'Armes.
    *
    * @private
    * @method _lireDegats
    * @param {String} marqueur début de la ligne (« Vous infligez » ou « ennemie inflige »)
    * @return {Object} {base, bonus}
    */
    _lireDegats(marqueur)
    {
        const texte = this._rc.split(marqueur)[1].split("dégâts")[0], nombre = (t) => parseInt(t.replace(/ /g, ""));
        return {base : nombre(texte.split("(")[0]), bonus : nombre(texte.split("+")[1].split(")")[0])};
    }
    /**
    * Analyse un rapport (vu côté attaquant) où le défenseur survit, typiquement une sonde :
    * multiplicateur de vie effectif du défenseur (lieu + bouclier combinés) et FdF nécessaire
    * pour l'éliminer en un tour en encaissant la réplique 10 %.
    * Reprend le tableur XP v1.04 de Calystène (feuille « Auto sur sonde », zone B26-K31).
    * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
    *
    * A appeler après analyse().
    *
    * @method analyseSonde
    * @return {Object|null} {multiplicateur, vieHB, vieHBx3, vieAB, fdfNecessaire, armesEnnemi, defenseAB, repliqueDef10, lieuTxt} ou null
    */
    analyseSonde()
    {
        try{
            if(this._pointDeVue != 0) return null;
            if(!this._armeeEnnemieAv || !this._armeeEnnemieAp) return null;
            if(this._armeeEnnemieAv.getBaseVie() === 0) return null;
            if(this._armeeEnnemieAp.getSommeUnite() === 0) return null;
            if(this._rc.split("Vous infligez").length < 2) return null;
            if(this._rc.split("ennemie inflige").length < 2) return null;
            let degats = this._lireDegats("Vous infligez"), degatTotal = degats.base + degats.bonus, vieTuee = 0;
            for(let i = 0 ; i < NB_UNITES ; i++)
                vieTuee += (this._armeeEnnemieAv.unite[i] - this._armeeEnnemieAp.unite[i]) * VIE_UNITE[i + 1];
            if(vieTuee <= 0) return null;
            let multiplicateur = Math.round(degatTotal / vieTuee * 2000) / 2000,
                vieHB = this._armeeEnnemieAv.getBaseVie(), vieHBx3 = vieHB * 3, vieAB = vieHB * multiplicateur,
                fdfNecessaire = Math.max(vieHBx3, vieAB);
            let defense = this._lireDegats("ennemie inflige"), defenseAB = defense.base + defense.bonus;
            let lieu = this._rc.match(/Vous attaquez\s+(.+?)\s+de\s+/);
            let resultat = {multiplicateur, vieHB, vieHBx3, vieAB, fdfNecessaire, armesEnnemi : this.calculerArmes(defense.base, defense.bonus), defenseAB, repliqueDef10 : defenseAB / 10, lieuTxt : lieu ? lieu[1] : ""};
            return Object.values(resultat).every((v) => typeof v !== "number" || Number.isFinite(v)) ? resultat : null;
        }catch(erreur){
            console.warn("Outiiil : analyse de la sonde impossible", erreur);
            return null;
        }
    }
    /**
    * Calcul de l'attaque à lancer sur une sonde analysée (tableur XP v1.04, zone B33-K54) :
    * attaque AB par type, unités à ajouter pour atteindre la FdF nécessaire, JSN nécessaires pour encaisser la réplique 10 %.
    * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
    *
    * @static
    * @method calculerAttaqueSonde
    * @param {Object} sonde résultat de analyseSonde()
    * @param {Array} unites nombre de chaque unité envisagée (14 valeurs, ordre NOM_UNITE)
    * @param {Integer} armes niveau d'armes de l'attaquant
    * @param {Integer} bouclier niveau de bouclier de l'attaquant
    * @return {Object} {attaque[14], totalAtt, totalNb, manque, ajout[14] (null si la FdF suffit), fdfOk, jsnNecessaires, jsnOk}
    */
    static calculerAttaqueSonde(sonde, unites, armes, bouclier)
    {
        let bonusAtt = 1 + armes / 10, bonusVie = 1 + bouclier / 10, attaque = new Array(NB_UNITES).fill(0), totalAtt = 0, totalNb = 0;
        for(let i = 0 ; i < NB_UNITES ; i++){
            let nombre = unites[i] || 0;
            attaque[i] = nombre * ATT_UNITE[i + 1] * bonusAtt;
            totalAtt += attaque[i];
            totalNb += nombre;
        }
        let manque = sonde.fdfNecessaire - totalAtt, jsnNecessaires = Math.ceil(sonde.repliqueDef10 / (VIE_UNITE[1] * bonusVie));
        return {
            attaque, totalAtt, totalNb, manque,
            ajout : attaque.map((a, i) => manque <= 0 ? null : Math.ceil(manque / (ATT_UNITE[i + 1] * bonusAtt))),
            fdfOk : manque <= 0,
            jsnNecessaires,
            jsnOk : (unites[0] || 0) >= jsnNecessaires
        };
    }
    /**
    * Armée moins les unités perdues d'après le rapport : somme des nombres qui suivent le séparateur
    * (« et en tue » pour vos pertes, « et tuez » pour celles de l'ennemi). Sert aussi à Chasse.
    *
    * @static
    * @method retirerPertes
    * @param {String} rc texte du rapport
    * @param {Object} armee armée avant le combat
    * @param {String} separateur
    * @param {Integer} nbTour on peut retirer les pertes sur 1 tour ou plusieurs
    * @return {Object} nouvelle armée
    */
    static retirerPertes(rc, armee, separateur, nbTour = 100000)
    {
        let res = new Armee(), total = 0, morceaux = rc.split(separateur);
        res.unite = armee.unite.slice(0);
        // Si le rc a plusieurs tours on additionne d'abord les pertes.
        for(let i = 1 ; i < Math.min(morceaux.length, nbTour) ; i++)
            total += parseInt(morceaux[i].split(".")[0].replace(/ /g, ""));
        return res.retirerPerte(total);
    }
    /**
    * Armée avec l'XP du rapport (« - 3 Jeunes Soldates Naines sont devenues Soldates Naines »). Sert aussi à Chasse.
    *
    * @static
    * @method ajouterXP
    * @param {String} rc texte du rapport
    * @param {Object} armee
    * @return {Object} nouvelle armée
    */
    static ajouterXP(rc, armee)
    {
        let res = new Armee();
        res.unite = armee.unite.slice(0);
        // Pour chaques types d'unitées qui ont XP.
        for(let i = 1, tmp = rc.split("- "), tableXP = [-1, 1, 2, -1, 4, 9, 6, -1, 8, -1, -1, 11, -1, 13, -1] ; i < tmp.length ; i++){
            let uniteXP = NOM_UNITE.indexOf(tmp[i].replace(/[0-9]/g, '').split("sont")[0].replace(/s /g, ' ').trim()), qteXP = parseInt(tmp[i].replace(/ /g, ''));
            res.unite[uniteXP - 1] -= qteXP;
            res.unite[tableXP[uniteXP]] += qteXP;
        }
        return res;
    }
    /**
    * Tableau du bilan d'une armée (combat ou chasse) : unités, vie, attaque et défense gagnées ou perdues,
    * hors bonus (HB), avec bonus (AB) et en pourcentage. Sert aussi à Chasse.
    *
    * @static
    * @method htmlBilanArmee
    * @param {Object} avant armée avant
    * @param {Object} apres armée après (pertes et XP)
    * @param {Integer} armes niveau d'Armes pour l'attaque et la défense AB
    * @param {Integer} bouclier niveau de Bouclier pour la vie AB
    * @return {String} HTML du tableau
    */
    static htmlBilanArmee(avant, apres, armes, bouclier)
    {
        const nbUnite = apres.getSommeUnite() - avant.getSommeUnite(),
            // le signe de la colonne AB et du pourcentage suit l'écart HB
            ligne = (img, hb, ab, base, ecart = false) => {
                const signe = hb > 0 ? "+" : "";
                const classe = ecart ? "right o_ecartG" : "right";
                return `<tr><td>${img}</td><td class='${classe}'>${signe + numeral(hb).format()}(HB)</td><td class='${classe}'>${signe + numeral(ab).format()}(AB)</td><td class='o_ecartG'>${signe + (hb * 100 / base).toFixed(2)}%</td></tr>`;
            };
        return `<table class='o_tabAnalyse right' cellspacing='0'>
            <tr><td><img width='35' src='images/icone/icone_ouvriere.png' alt='nb_unite' class='o_vAlign'/></td><td colspan='2' class='o_ecartG'>${numeral(nbUnite).format()}</td><td class='o_ecartG'>${(nbUnite * 100 / avant.getSommeUnite()).toFixed(2)}%</td></tr>
            ${ligne(IMG_VIE, apres.getBaseVie() - avant.getBaseVie(), apres.getTotalVie(bouclier) - avant.getTotalVie(bouclier), avant.getBaseVie())}
            ${ligne(IMG_ATT, apres.getBaseAtt() - avant.getBaseAtt(), apres.getTotalAtt(armes) - avant.getTotalAtt(armes), avant.getBaseAtt(), true)}
            ${ligne(IMG_DEF, apres.getBaseDef() - avant.getBaseDef(), apres.getTotalDef(armes) - avant.getTotalDef(armes), avant.getBaseDef())}
            </table>`;
    }
    toHTMLMessagerie()
    {
        let bonusEnnemie = "";
        if(this._pointDeVue == 1)
            bonusEnnemie = `${this._attaquantBonusLieu.length ? "Bouclier (/ " + LIBELLE_LIEU[this._lieu] + ") : " + this._attaquantBonusLieu.join(" - ") + " | " : (this._attaquant.niveauRecherche[RECH.BOUCLIER] != -1 ? "Bouclier : " + this._attaquant.niveauRecherche[RECH.BOUCLIER] + " | " : "")}Armes : ${this._attaquant.niveauRecherche[RECH.ARMES]}`;
        else
            bonusEnnemie = `${this._defenseurBonusLieu.length ? "Bouclier (/ " + LIBELLE_LIEU[this._lieu] + ") : " + this._defenseurBonusLieu.join(" - ") + " | " : (this._defenseur.niveauRecherche[RECH.BOUCLIER] != -1 ? "Bouclier : " + this._defenseur.niveauRecherche[RECH.BOUCLIER] + " | " : "")}Armes : ${this._defenseur.niveauRecherche[RECH.ARMES]}`;
        let html = `<p class='small'>HoF : <span id="temps_hof_total_${this._id}">${Utils.intToTime((this._armeeAv.getTemps(0) - this._armeePe.getTemps(0)) + (this._armeeEnnemieAv.getTemps(0) - this._armeeEnnemieAp.getTemps(0)))}</span><br/>Ennemie : <span id="temps_hof_ennemie_${this._id}">${Utils.intToTime(this._armeeEnnemieAv.getTemps(0) - this._armeeEnnemieAp.getTemps(0))}</span> - Vous : <span id="temps_hof_vous_${this._id}">${Utils.intToTime(this._armeeAv.getTemps(0) - this._armeePe.getTemps(0))}</span></p>
            <span class='gras o_souligne'>Niveau(x)</span><br/>
            <p id="bonus_ennemie_${this._id}">${bonusEnnemie}`;
        if(this._armeeAv.getSommeUnite() < 1000 || this._armeeEnnemieAv.getSommeUnite() < 1000)
            html += ` <img src='images/attention.gif' alt='attention' title='les unitées sont peut être insuffisantes pour être sur' class='o_vAlign'/> `;
        html += `</p>`;
        // Affichage des TDP possibles
        if(this._defenseurTDP.length){
            html += `<table class='o_tabTDP centre' cellspacing="0"><tr class="gras"><td>TDP</td><td>Temps ponte</td><td>Heure de départ</td></tr>`;
            for(let i = 0 ; i < this._defenseurTDP.length ; i++){
                let tempsPonte = Math.round(this._armeeEnnemieAv.getTemps(this._defenseurTDP[i]));
                html += `<tr><td>${this._defenseurTDP[i]}</td><td class="right">${Utils.intToTime(tempsPonte)}</td><td>${moment(this._dateHeure, "D[/]M[/]YY[ à ]HH[h]mm").subtract(tempsPonte, 's').format("D MMM YYYY à HH[h]mm")}</td></tr>`;
            }
            html += `</table><br/>`;
        }
        // Affichage des infos sur l'armée restante de l'ennemie
        if(this._armeeEnnemieAp.getSommeUnite()){
            html += `<span class='gras o_souligne'>Armee (après combat, sans XP)</span><br/><table class='o_tabAnalyse' cellspacing='0'>
                <tr><td><img width='35' src='images/icone/icone_ouvriere.png' alt='nb_unite' class='o_vAlign'/></td><td class='right'>${numeral(this._armeeEnnemieAp.getSommeUnite()).format()}</td>
                <td class='right o_colIcone'>${IMG_VIE}</td><td class='right'>${numeral(this._armeeEnnemieAp.getBaseVie()).format()} (HB)</td>`;
            if(this._defenseur.niveauRecherche[RECH.BOUCLIER] != -1)
                html += `<td class='right'>${numeral(this._armeeEnnemieAp.getTotalVie(this._defenseur.niveauRecherche[RECH.BOUCLIER])).format()} (AB)<img src='images/attention.gif' alt='attention' title='Vie sans le bonus lieu !' class='o_vAlign'/></td></tr>`;
            else if(this._defenseurBonusLieu.length)
                html += `<td class='right'>${numeral(this._armeeEnnemieAp.getTotalVie(parseInt(this._defenseurBonusLieu[0].split("/")[0]), this._lieu, parseInt(this._defenseurBonusLieu[0].split("/")[1]))).format()} (AB) <img src='images/attention.gif' alt='attention' title='vie en ${LIBELLE_LIEU[this._lieu]}' class='o_vAlign'/></td></tr>`;
            else
                html += `<td></td></tr>`;
            html += `<tr><td><img width='18' height='18' src='images/icone/horloge.png' class='o_vAlign'/></td><td class='right'>${Utils.intToTime(this._armeeEnnemieAp.getTemps(0))}</td>
                <td class='right o_colIcone'>${IMG_ATT}</td><td class='right'>${numeral(this._armeeEnnemieAp.getBaseAtt()).format()} (HB)</td><td class='right'>${numeral(this._armeeEnnemieAp.getTotalAtt(this._defenseur.niveauRecherche[RECH.ARMES])).format()} (AB)</td></tr>
                <tr><td>Perte JSN 10%</td><td class='right'>${numeral(Math.round(this._armeeEnnemieAp.getTotalDef(this._defenseur.niveauRecherche[RECH.ARMES]) / 10 / (8 + 8 * monProfil.niveauRecherche[RECH.BOUCLIER] / 10))).format()} <img src='images/attention.gif' alt='attention' title='Avec votre bonus Bouclier de : ${monProfil.niveauRecherche[RECH.BOUCLIER]}' class='o_vAlign'/></td>
                <td class='right o_colIcone'>${IMG_DEF}</td><td class='right'>${numeral(this._armeeEnnemieAp.getBaseDef()).format()} (HB)</td><td class='right'>${numeral(this._armeeEnnemieAp.getTotalDef(this._defenseur.niveauRecherche[RECH.ARMES])).format()} (AB)</td></tr>
                </table><br/>`;
        }
        // Affichage des infos sur "votre" armée avec l'XP
        if(this._armeePe.getSommeUnite())
            html += `<span class='gras o_souligne'>Bilan après combat</span><br/>${Combat.htmlBilanArmee(this._armeeAv, this._armeeAp, monProfil.niveauRecherche[RECH.ARMES], monProfil.niveauRecherche[RECH.BOUCLIER])}<br/>`;
        html += "</div>";
        return html;
    }
    toHTMLBoite()
    {
        let bonusAtt = "", bonusDef = "";
        if(this._pointDeVue == 0){
            bonusAtt = `${(this._attaquantBonusLieu.length ? this._attaquantBonusLieu.join(" - ") : (this._attaquant.niveauRecherche[RECH.BOUCLIER] != -1 ? this._attaquant.niveauRecherche[RECH.BOUCLIER] : "N/A"))}`;
            bonusDef = `${(this._defenseurBonusLieu.length ? this._defenseurBonusLieu.join(" - ") : (this._defenseur.niveauRecherche[RECH.BOUCLIER] != -1 ? this._defenseur.niveauRecherche[RECH.BOUCLIER] : "N/A"))}`;
        }else{
            bonusAtt = `${(this._defenseurBonusLieu.length ? this._defenseurBonusLieu.join(" - ") : (this._defenseur.niveauRecherche[RECH.BOUCLIER] != -1 ? this._defenseur.niveauRecherche[RECH.BOUCLIER] : "N/A"))}`;
            bonusDef = `${(this._attaquantBonusLieu.length ? this._attaquantBonusLieu.join(" - ") : (this._attaquant.niveauRecherche[RECH.BOUCLIER] != -1 ? this._attaquant.niveauRecherche[RECH.BOUCLIER] : "N/A"))}`;
        }
        let html = `<tr class='gras'><td></td><td class='o_colJoueur'>${this._attaquant.pseudo}</td><td class='o_colJoueur'>${this._defenseur.getLienFourmizzz()}</td></tr>
            <tr><td>Bouclier (/ ${LIBELLE_LIEU[this._lieu]})</td><td>${bonusAtt}</td><td>${bonusDef}</td></tr>
            <tr><td>Armes</td><td>${this._pointDeVue == 0 ? this._attaquant.niveauRecherche[RECH.ARMES] : this._defenseur.niveauRecherche[RECH.ARMES]}</td><td>${this._pointDeVue == 0 ? this._defenseur.niveauRecherche[RECH.ARMES] : this._attaquant.niveauRecherche[RECH.ARMES]}</td></tr>
            <tr><td></td><td colspan='2' class='gras'>Bilan unités</td></tr>`;
        for(let i = 0 ; i < NB_UNITES ; i++){
            if(this._armeeAv.unite[i] || this._armeeEnnemieAv.unite[i] || this._armeeAp.unite[i]){
                let diff1 = this._armeeAp.unite[i] - this._armeeAv.unite[i];
                html += `<tr><td>${NOM_UNITE[i + 1]}</td><td>${numeral(this._armeeAp.unite[i]).format()} (${(diff1 > 0 ? "+" : "") + numeral(diff1).format()})</td><td>${numeral(this._armeeEnnemieAp.unite[i]).format()} (${numeral(this._armeeEnnemieAp.unite[i] - this._armeeEnnemieAv.unite[i]).format()})</td></tr>`;
            }
        }
        html += `<tr><td></td><td colspan='2' class='gras'>Bilan Perte</td></tr>
            <tr><td><img width='35' class='o_vAlign' src='images/icone/icone_ouvriere.png' alt='nb_unite'/></td><td>${numeral(this._armeePe.getSommeUnite()).format()} (${numeral(this._armeePe.getSommeUnite() - this._armeeAv.getSommeUnite()).format()})</td><td>${numeral(this._armeeEnnemieAp.getSommeUnite()).format()} (${numeral(this._armeeEnnemieAp.getSommeUnite() - this._armeeEnnemieAv.getSommeUnite()).format()})</td></tr>
            <tr><td>${IMG_VIE}</td><td>${numeral(this._armeePe.getBaseVie()).format()} (${numeral(this._armeePe.getBaseVie() - this._armeeAv.getBaseVie()).format()})</td><td>${numeral(this._armeeEnnemieAp.getBaseVie()).format()} (${numeral(this._armeeEnnemieAp.getBaseVie() - this._armeeEnnemieAv.getBaseVie()).format()})</td></tr>
            <tr><td>${IMG_ATT}</td><td>${numeral(this._armeePe.getBaseAtt()).format()} (${numeral(this._armeePe.getBaseAtt() - this._armeeAv.getBaseAtt()).format()})</td><td>${numeral(this._armeeEnnemieAp.getBaseAtt()).format()} (${numeral(this._armeeEnnemieAp.getBaseAtt() - this._armeeEnnemieAv.getBaseAtt()).format()})</td></tr>
            <tr><td>${IMG_DEF}</td><td>${numeral(this._armeePe.getBaseDef()).format()} (${numeral(this._armeePe.getBaseDef() - this._armeeAv.getBaseDef()).format()})</td><td>${numeral(this._armeeEnnemieAp.getBaseDef()).format()} (${numeral(this._armeeEnnemieAp.getBaseDef() - this._armeeEnnemieAv.getBaseDef()).format()})</td></tr>
            <tr><td><img width='18' class='o_vAlign' src='images/icone/horloge.png'/></td><td>${Utils.intToTime(this._armeeAv.getTemps(0) - this._armeePe.getTemps(0))}</td><td>${Utils.intToTime(this._armeeEnnemieAv.getTemps(0) - this._armeeEnnemieAp.getTemps(0))}</td></tr>
            <tr><td>Temps HOF</td><td colspan='2'>${Utils.intToTime((this._armeeAv.getTemps(0) - this._armeePe.getTemps(0)) + (this._armeeEnnemieAv.getTemps(0) - this._armeeEnnemieAp.getTemps(0)))}</td></tr>`;
        if(this._armeePe.getBaseAtt() != this._armeeAp.getBaseAtt()){
            let diff1 = this._armeeAp.getBaseVie() - this._armeeAv.getBaseVie(), diff2 = this._armeeAp.getBaseAtt() - this._armeeAv.getBaseAtt(), diff3 = this._armeeAp.getBaseDef() - this._armeeAv.getBaseDef();
            html += `<tr><td colspan='3' class='gras'>Bilan XP</td></tr>
                <tr><td colspan='3'>${IMG_VIE} ${(diff1 > 0 ? "+" : "") + numeral(diff1).format()}</td></tr>
                <tr><td colspan='3'>${IMG_ATT} ${(diff2 > 0 ? "+" : "") + numeral(diff2).format()}</td></tr>
                <tr><td colspan='3'>${IMG_DEF} ${(diff3 > 0 ? "+" : "") + numeral(diff3).format()}</td></tr>`;
        }
        return html;
    }
    /**
    * Simule un combat
    *
    * @private
    * @method simuler
    */
    simuler()
    {
        let baseDegatAtt = 0, bonusDegatAtt = 0, baseDegatDef = 0, bonusDegatDef = 0, retourVieTmp = null, armeeAttTmp = null, armeeDefTmp = null;
        // initialisation des armées pour le combat
        this._armeeAp = new Armee();
        this._armeeAp.unite = this._armeeAv.unite.slice(0);
        this._armeeEnnemieAp = new Armee();
        this._armeeEnnemieAp.unite = this._armeeEnnemieAv.unite.slice(0);
        // variable de vie du combat
        let vieAttaquant = new Array().fill(0), vieDefenseur = new Array().fill(0);
        this._armeeAv.unite.forEach((elt, i) => {vieAttaquant[i] = this.calculerVieUnite(elt, i + 1, this._attaquant.niveauRecherche[RECH.BOUCLIER], 0, 0);});
        this._armeeEnnemieAv.unite.forEach((elt, i) => {vieDefenseur[i] = this.calculerVieUnite(elt, i + 1, this._defenseur.niveauRecherche[RECH.BOUCLIER], this._lieu, this._lieu == LIEU.TERRAIN ? 0 : (this._lieu == LIEU.DOME ? this._defenseur.niveauConstruction[CONSTR.DOME] : this._defenseur.niveauConstruction[CONSTR.LOGE]));});
        // on repique à 10% si l'attaque est strictement supérieur à la vie en def
        let replique = this.calculerReplique(this._armeeAv.getTotalAtt(this._attaquant.niveauRecherche[RECH.ARMES]), vieDefenseur.reduce((acc, val) => acc + val, 0));
        // tant qu'il rete de la vie sur la defense ou l'attaque on enchaine les tours
        while(vieAttaquant.reduce((acc, val) => {return acc + val;}, 0) > 0 && vieDefenseur.reduce((acc, val) => {return acc + val;}, 0) > 0){
            baseDegatAtt = this._attaquant.niveauRecherche[RECH.ARMES] ? this._armeeAp.getBaseAtt() : Math.ceil(this._armeeAp.getBaseAtt());
            bonusDegatAtt = baseDegatAtt * this._attaquant.niveauRecherche[RECH.ARMES] / 10;
            // le defenseur replique à 10% si l'attauant inglige suffisament de degat
            baseDegatDef = this._defenseur.niveauRecherche[RECH.ARMES] ? this._armeeEnnemieAp.getBaseDef() * replique : Math.ceil(this._armeeEnnemieAp.getBaseDef() * replique);
            bonusDegatDef = baseDegatDef * this._defenseur.niveauRecherche[RECH.ARMES] / 10;
            // l'attaquant inflige les degats en premier, on calcule l'armée aprés les degats et on met à jour la vie restante
            retourVieTmp = this.retirerVie(this._armeeEnnemieAp, vieDefenseur, baseDegatAtt + bonusDegatAtt);
            armeeDefTmp = retourVieTmp.armeeFinale;
            vieDefenseur = retourVieTmp.vieFinale;
            // le defenseur inflige les degats on calcule l'armée de l'attaquant puis on met a jour sa vie restante
            retourVieTmp = this.retirerVie(this._armeeAp, vieAttaquant, baseDegatDef + bonusDegatDef);
            armeeAttTmp = retourVieTmp.armeeFinale;
            vieAttaquant = retourVieTmp.vieFinale;
            // ajoute des infos sur le tour pour le rapport
            this._tour.push([Math.ceil(baseDegatAtt), Math.ceil(bonusDegatAtt), this._armeeEnnemieAp.getSommeUnite() - armeeDefTmp.getSommeUnite(), Math.ceil(baseDegatDef), Math.ceil(bonusDegatDef), this._armeeAp.getSommeUnite() - armeeAttTmp.getSommeUnite()]);
            // mise à jour des armées finales
            this._armeeAp = armeeAttTmp;
            this._armeeEnnemieAp = armeeDefTmp;
        }
        // le combat est terminé on remet le nombre d'unité sous forme d'entier
        for(let i = 0 ; i < NB_UNITES ; i++){
            this._armeeAp.unite[i] = Math.ceil(this._armeeAp.unite[i]);
            this._armeeEnnemieAp.unite[i] = Math.ceil(this._armeeEnnemieAp.unite[i]);
        }
        return this;
    }
    calculerReplique(pointAtt, pointVie)
    {
        if(pointAtt > pointVie)
            return 0.1;
        return 1;
    }
    retirerVie(armee, vieUnite, degatInflige)
    {
        let armeePerdu = new Armee();
        armeePerdu.unite = armee.unite.slice(0);
        for(let i = 0 ; i < armeePerdu.unite.length ; i++){
            if(armeePerdu.unite[i]){ // si on a des unités
                if(vieUnite[i] >= degatInflige){ // est ce que la vie de cette unité suffit pour couvrir les degat
                    armeePerdu.unite[i] = (armee.unite[i] * (vieUnite[i] - degatInflige)) / vieUnite[i];
                    vieUnite[i] -= degatInflige;
                    break;
                }else{
                    armeePerdu.unite[i] = 0;
                    degatInflige -= vieUnite[i];
                    vieUnite[i] = 0;
                }
            }
        }
        return {armeeFinale : armeePerdu, vieFinale : vieUnite};
    }
    calculerVieUnite(nombre, unite, bonusBouclier, lieu, bonusLieu)
    {
        let vie = nombre * VIE_UNITE[unite] + Math.round(nombre * VIE_UNITE[unite] * bonusBouclier / 10);
        switch(parseInt(lieu)){
            case LIEU.DOME :
                vie += Math.round(nombre * VIE_UNITE[unite] * ((bonusLieu + 2) / 20));
                break;
            case LIEU.LOGE :
                vie += Math.round(nombre * VIE_UNITE[unite] * (((bonusLieu + 2) * 3) / 20));
                break;
            default :
                break;
        }
        return vie;
    }
    genererRC()
    {
        let boiteRC = new BoiteRapport(this._id, this._pointDeVue == 0 ? this.genererRCAttaquant() : this.genererRCDefenseur());
        boiteRC.afficher();
        return this;
    }
    genererRCAttaquant()
    {
        this._rc = `<span class="gras">Vous attaquez ${this._lieu ? "la " + LIBELLE_LIEU[this._lieu] : "le " + LIBELLE_LIEU[this._lieu]} de Inconnu :</span><br/><br/>`;
        // troupe en attaques
        this._rc += `Troupes en attaque : ${this._armeeAv.toString()}<br/>`;
        // troupe en défenses
        this._rc += `Troupes en défense : ${this._armeeEnnemieAv.toString()}<br/><br/>`;
        // on affiche les tours
        for(let i = 0 ; i < this._tour.length ; i++){
            this._rc += `Vous infligez <span class="gras">${numeral(this._tour[i][0]).format()} (+${numeral(this._tour[i][1]).format()})</span> dégats et tuez <span class="gras">${numeral(this._tour[i][2]).format()}</span> ennemies.<br/>`;
            this._rc += `L'ennemie inflige <span class="gras">${numeral(this._tour[i][3]).format()} (+${numeral(this._tour[i][4]).format()})</span> dégats à vos fourmis et en tue <span class="gras">${numeral(this._tour[i][5]).format()}</span>.<br/><br/>`;
        }
        // j'ai gagné
        if(this._armeeAp.getBaseVie()){
            if(this._tour.length > 1)
                this._rc += `L’adversaire y a cru, mais vous sortez victorieux de ce combat acharné.<br/>Vous avez gagné cette bataille !<br/>`;
            else
                this._rc += `Ecrasante victoire !<br/>A peine le temps de se dégourdir les pattes qu'ils étaient tous morts ...<br/>Vous avez gagné cette bataille !<br/>`;
        // j'ai perdu
        }else{
            if(this._tour.length > 1)
                this._rc += `Vos troupes ont été courageuses et combattantes, mais pas assez. L’ennemi se souviendra toutefois de votre passage.<br/>Vos troupes ont échoué.<br/>`;
            else
                this._rc += `Vous avez infiltré l’ennemi. Les informations sont bien rentrées ... mais pas vos soldates !<br/>Vos troupes ont échoué.<br/>`;
        }
        return this._rc;
    }
    genererRCDefenseur()
    {
        this._rc = `<span class="gras">Inconnu attaque votre ${LIBELLE_LIEU[this._lieu]} :</span><br/><br/>`;
        // troupe en attaques
        this._rc += `Troupes en attaque : ${this._armeeAv.toString()}<br/>`;
        // troupe en défenses
        this._rc += `Troupes en défense : ${this._armeeEnnemieAv.toString()}<br/><br/>`;
        // on affiche les tours
        for(let i = 0 ; i < this._tour.length ; i++){
            this._rc += `L'ennemie inflige <span class="gras">${numeral(this._tour[i][0]).format()} (+${numeral(this._tour[i][1]).format()})</span> dégats à vos fourmis et en tue <span class="gras">${numeral(this._tour[i][2]).format()}</span>.<br/><br/>`;
            this._rc += `Vous infligez <span class="gras">${numeral(this._tour[i][3]).format()} (+${numeral(this._tour[i][4]).format()})</span> dégats et tuez <span class="gras">${numeral(this._tour[i][5]).format()}</span> ennemies.<br/>`;
        }
        // j'ai perdu
        if(this._armeeAp.getBaseVie()){
            if(this._tour.length > 1)
                this._rc += `Les troupes étaient de force égale, cependant il manqua aux nôtres ce petit plus qui fait gagner la bataille.<br/>Vos troupes ont échoué, l’ennemi pénètre vos défenses.<br/>`;
            else
                this._rc += `Vous venez de subir une cuisante défaite.<br/>Vos troupes ont échoué, l’ennemi pénètre vos défenses.<br/>`;
        // j'ai gagné
        }else{
            if(this._tour.length > 1)
                this._rc += `Le combat était difficile, l’ennemi était résistant, mais votre stratégie l’a emporté.<br/>Vous avez gagné cette bataille ! L’ennemie est repoussé.<br/>`;
            else
                this._rc += `Vous n’avez fait qu’une bouchée des espions de l’ennemi ... Restez vigilant, le gros de ses troupes est sûrement déjà en route.<br/>Vous avez gagné cette bataille ! L’ennemie est repoussé.<br/>`;
        }
        return this._rc;
    }
}
