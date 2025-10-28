/*
 * Util.js
 * Hraesvelg
 **********************************************************************/

/**
 * Données globales du projet, de fourmizzz et des fonctions utilisables partout dans le code.
 *
 * @class Utils
 */
class Utils
{
    /**
    * Renvoie le serveur sur lequel joue le joueur.
    *
    * @static
    * @method serveur
    * @return {String} le serveur en cours.
    */
    static get serveur()
    {
        return location.hostname.split(".")[0].toUpperCase();
    }
    /**
    *
    */
    static get alliance()
    {
        return $("#tag_alliance").text();
    }
    /**
    * Renvoie si le joueur à du compte plus.
    *
    * @static
    * @method comptePlus
    * @return {Boolean} Vrai si le joueur a du compte plus, faux sinon.
    */
    static get comptePlus()
    {
        return $("#menuComptePlus a.boutonStatJoueur").length && $("#menuComptePlus a.boutonStatJoueur").text() == "Stat" ? true : false;
    }
    /**
    * Renvoie le terrain du joueur en cm².
    *
    * @static
    * @method tag
    * @return {Integer} le de nombre de cm².
    */
    static get terrain()
    {
        return parseInt($("#quantite_tdc").text());
    }
    /**
    * Renvoie le nombre d'ouvrières.
    *
    * @static
    * @method ouvrieres
    * @return {Integer} le nombre d'ouvriére.
    */
    static get ouvrieres()
    {
        return parseInt($("#nb_ouvrieres").text());
    }
    /**
    * Renvoie le nombre de nourritures en stock dans l'entrepot.
    *
    * @static
    * @method nourriture
    * @return {Integer} le quantité de nourritures.
    */
    static get nourriture()
    {
        return parseInt($("#nb_nourriture").text());
    }
    /**
    * Renvoie le nombre de materiaux en stock dans l'entrepot.
    *
    * @static
    * @method materiaux
    * @return {Integer} le quantité de materiaux.
    */
    static get materiaux()
    {
        return parseInt($("#nb_materiaux").text());
    }
    /**
    * Calcul des quantités de ressources commandées - fdthierry
    */
    static calculQuantite(evo_commande)
    {
        switch(true){
            // cas Champi
            case evo_commande == 0 :
                return [0, COUT_CONSTUCTION[evo_commande] * Math.pow(1.85, monProfil.niveauConstruction[evo_commande])];
            // cas construction
            case evo_commande > 0 && evo_commande < 13 :
                return [0, COUT_CONSTUCTION[evo_commande] * Math.pow(2, monProfil.niveauConstruction[evo_commande])];
            // cas recherche
            case evo_commande >= 13 && evo_commande < 23 :
                return [COUT_RECHERCHE_POM[evo_commande - 13] * Math.pow(2, monProfil.niveauRecherche[evo_commande - 13]), COUT_RECHERCHE_BOI[evo_commande - 13] * Math.pow(2, monProfil.niveauRecherche[evo_commande - 13])];
            default :
                return [0, 0];
        }
    }
    /**
    * Arrondit une quantité selon les seuils (fonction legacy)
    * @deprecated Utiliser smartNombre() à la place
    */
    static arrondiQuantite(val)
    {
        if(val > 10000000000) return Math.floor(val / 1000000000) * 1000000000;
        if(val > 10000000) return Math.floor(val / 1000000) * 1000000;
        if(val > 1000) return Math.floor(val / 1000) * 1000;
        return val;
    }

    /**
    * Analyse et parse un nombre avec suffixes k/m/g/t
    * @param {String|Number} nombre - Le nombre à analyser
    * @return {Number} Le nombre parsé
    */
    static analyserNombre(nombre)
    {
        if (typeof nombre === 'number') return nombre;
        
        nombre = String(nombre).replace(',', '.');
        const RegExpToutSaufChiffre = new RegExp("[^0-9,/.]", "g");
        
        const suffixe = new RegExp("[kmgt]", "gi");
        if (suffixe.test(nombre)) {
            const kilo = new RegExp("\\b([0-9]+)([.]*)([0-9]*)k\\b", "gi");
            const mega = new RegExp("\\b([0-9]+)([.]*)([0-9]*)m\\b", "gi");
            const giga = new RegExp("\\b([0-9]+)([.]*)([0-9]*)g\\b", "gi");
            const tera = new RegExp("\\b([0-9]+)([.]*)([0-9]*)t\\b", "gi");
            
            if (kilo.test(nombre)) {
                nombre = nombre.replace(RegExpToutSaufChiffre, '');
                return 1000 * parseFloat(nombre);
            }
            if (mega.test(nombre)) {
                nombre = nombre.replace(RegExpToutSaufChiffre, '');
                return 1000000 * parseFloat(nombre);
            }
            if (giga.test(nombre)) {
                nombre = nombre.replace(RegExpToutSaufChiffre, '');
                return 1000000000 * parseFloat(nombre);
            }
            if (tera.test(nombre)) {
                nombre = nombre.replace(RegExpToutSaufChiffre, '');
                return 1000000000000 * parseFloat(nombre);
            }
        }
        
        nombre = nombre.replace(RegExpToutSaufChiffre, '');
        return parseFloat(nombre) || 0;
    }

    /**
    * Formate un nombre avec suffixes intelligents
    * @param {Number} nombre - Le nombre à formater
    * @param {Number} nombreMax - Seuil maximum (optionnel)
    * @param {Boolean} useK - Utiliser le suffixe k (optionnel)
    * @return {String} Le nombre formaté
    */
    static smartNombre(nombre, nombreMax = 0, useK = false)
    {
        let verif = '';
        nombre = parseInt(nombre);
        nombreMax = parseInt(nombreMax);
        
        if (nombreMax > 0) {
            if (nombre <= nombreMax) {
                verif = "verificationOK";
            } else {
                verif = "verificationNonOK";
            }
        }
        
        let suffixe = '';
        if (suffixe === '' && nombre >= 10000000000) { // 10 milliards
            nombre = Math.round(nombre / 1000000000);
            suffixe = 'G';
        }
        if (suffixe === '' && nombre >= 1000000000) { // 1 milliard
            nombre = Math.round(nombre / 100000000) / 10;
            suffixe = 'G';
        }
        if (suffixe === '' && nombre >= 10000000) { // 10 millions
            nombre = Math.round(nombre / 1000000);
            suffixe = 'M';
        }
        if (suffixe === '' && nombre >= 1000000) { // 1 million
            nombre = Math.round(nombre / 100000) / 10;
            suffixe = 'M';
        }
        if (useK && suffixe === '' && nombre >= 10000) {
            nombre = Math.round(nombre / 1000);
            suffixe = 'k';
        }
        if (useK && suffixe === '' && nombre >= 1000) {
            nombre = Math.round(nombre / 100) / 10;
            suffixe = 'k';
        }
        if (suffixe === '') {
            nombre = nombre.nombreFormate(0);
        }

        if (verif === '') {
            return (nombre + suffixe);
        } else {
            return '<span class="' + verif + '">' + (nombre + suffixe) + '</span>';
        }
    }
	/**
	* Formate un nombre entier en temps.
    *
    * @static
	* @method intToTime
	* @param {Integer} val
	* @return {String} La chaine formatée.
	*/
	static intToTime(val)
	{
        return val ? moment.duration(val, 's').format("Y[A ]d[J ]h[h ]m[m ]s[s]").split(" ").filter((elt) => {return parseInt(elt);}).join(" ") : "0 sec";
	}

	/**
	* Analyse et parse un texte de durée complexe
	* @param {String} texte - Le texte contenant la durée
	* @return {Number} Le nombre de secondes
	*/
	static analyserTemps(texte)
	{
		const RegExpToutSaufChiffre = new RegExp("[^0-9,/.]", "g");
		
		const mini_temps1 = new RegExp("([0-9]+)s", "gi");
		const mini_temps2 = new RegExp("([0-9]+)m", "gi");
		const mini_temps3 = new RegExp("([0-9]+)h", "gi");
		const mini_temps4 = new RegExp("([0-9]+)j", "gi");
		const mini_temps5 = new RegExp("([0-9]+)d", "gi");
		
		texte = texte.replace(mini_temps1, "$1 Secondes");
		texte = texte.replace(mini_temps2, "$1 Minutes");
		texte = texte.replace(mini_temps3, "$1 Heures");
		texte = texte.replace(mini_temps4, "$1 Jours");
		texte = texte.replace(mini_temps5, "$1 Jours");

		const temps1 = new RegExp("(\\bs\\b)|(Sec)|(Secondes?)|(Young dwarves)", "gi");
		const temps2 = new RegExp("(\\bm\\b)|(Min)|(Minutes?)", "gi");
		const temps3 = new RegExp("(\\bh\\b)|(Heures?)|(Hours?)", "gi");
		const temps4 = new RegExp("(\\bj\\b)|(\\bd\\b)|(Jours?)|(Days?)", "gi");
		const unite = [temps1, temps2, temps3, temps4];

		const quantiteUnite = [0, 0, 0, 0, 0];

		for (let i = 0; i < unite.length; i++) {
			texte = texte.replace(unite[i], "{separateur}unite" + (i + 1) + "{separateur}");
		}

		const texteSplit = texte.split("{separateur}");
		if (texteSplit.length === 1) {
			const temps_secondes = parseInt(texteSplit[0]);
			return (temps_secondes > 0) ? temps_secondes : 0;
		}

		// On regarde si il y a des chiffres dans le premier split
		const decalage = (texteSplit[0].replace(RegExpToutSaufChiffre, '').length > 0) ? -1 : 1;

		for (let i = 0; i < texteSplit.length; i++) {
			for (let j = unite.length; j > 0; j--) {
				if (texteSplit[i].indexOf("unite" + j) >= 0) {
					if (texteSplit[i + decalage].indexOf('\t') < 0) {
						let temp = parseFloat(texteSplit[i + decalage].replace(RegExpToutSaufChiffre, ''));
						if (isNaN(temp)) temp = 0;
						quantiteUnite[j] += temp;
					} else {
						const splitQuantite = texteSplit[i + decalage].split('\t');
						for (let k = 0; k < splitQuantite.length; k++) {
							let temp = parseFloat(splitQuantite[k].replace(RegExpToutSaufChiffre, ''), 10);
							if (isNaN(temp)) temp = 0;
							quantiteUnite[j] += temp;
						}
					}
					break;
				}
			}
		}

		const temps_secondes = parseInt(quantiteUnite[1] + 60 * quantiteUnite[2] + 3600 * quantiteUnite[3] + 3600 * 24 * quantiteUnite[4]);
		return (temps_secondes < 0) ? 0 : parseInt(temps_secondes);
	}

	/**
	* Formate une durée avec suffixes intelligents
	* @param {Number} nombre_seconde - Le nombre de secondes
	* @param {Number} nb_unite - Nombre d'unités à afficher
	* @param {String} langue - Langue (fr_FR par défaut)
	* @return {String} La durée formatée
	*/
	static smartDuree(nombre_seconde, nb_unite = 2, langue = 'fr_FR')
	{
		const nomMenu = {
			'fr_FR': {
				'mini_jour': 'J',
				'mini_heure': 'h',
				'mini_minute': 'm',
				'mini_seconde': 's'
			},
			'en_US.utf8': {
				'mini_jour': 'D',
				'mini_heure': 'h',
				'mini_minute': 'm',
				'mini_seconde': 's'
			}
		};

		const menu = nomMenu[langue] || nomMenu['fr_FR'];
		
		let jours = Math.floor(nombre_seconde / 86400);
		let temp = nombre_seconde - jours * 86400;
		let heures = Math.floor(temp / 3600);
		let minutes = Math.floor(((temp / 3600) - Math.floor(temp / 3600)) * 60);
		let secondes = temp - ((Math.floor(temp / 60)) * 60);
		let message = "";
		let flag = 0;

		if (flag < nb_unite && jours >= 1) {
			if (heures === 23 && minutes > 30) {
				jours++;
				heures = 0;
			}
			flag++;
			message += jours + menu['mini_jour'] + ' ';
		}

		if (flag < nb_unite && heures >= 1) {
			if (minutes === 59 && secondes > 30) {
				heures++;
				minutes = 0;
			}
			flag++;
			message += heures + menu['mini_heure'] + ' ';
		} else {
			if (flag === 1) flag++;
		}

		if (flag < nb_unite && minutes >= 1) {
			if (secondes > 59.5) {
				minutes++;
				secondes = 0;
			}
			flag++;
			message += minutes + menu['mini_minute'] + ' ';
		} else {
			if (flag >= 1) flag++;
		}

		if (flag < nb_unite) {
			if (secondes >= 1) {
				let ceil_seconde = Math.ceil(secondes);
				ceil_seconde = String(ceil_seconde);
				if (ceil_seconde.length === 1 && flag > 0) {
					ceil_seconde = '0' + ceil_seconde;
				}
				flag++;
				message += ceil_seconde + menu['mini_seconde'];
			} else {
				if (flag > 0) {
					message += '00' + menu['mini_seconde'];
				}
			}
		}
		
		if (flag === 0) {
			flag++;
			if (secondes > 0.05) {
				message += Math.ceil(secondes * 100) / 100 + menu['mini_seconde'];
			} else {
				message += Math.ceil(secondes * 10000) / 10000 + menu['mini_seconde'];
			}
		}
		
		return message;
	}
    /**
	* Convertit une chaine de caractere en entier.
    *
    * @static
	* @method timeToInt
	* @param {String} val
	* @return {Integer} le nombre de seconde correspondant la chaine.
	*/
	static timeToInt(val)
	{
		let regexp = new RegExp("((\\d+)J ?)?\s*((\\d+)h ?)?\s*((\\d+)m ?)?\s*((\\d+)s)?\s*", "i"), duree = 0, sec, minute, heure, jour;
		if(sec = val.replace(regexp, "$8"))
			duree += ~~sec;
		if(minute = val.replace(regexp, "$6"))
			duree += (~~minute * 60);
		if(heure = val.replace(regexp, "$4"))
			duree += (~~heure * 3600);
		if(jour = val.replace(regexp, "$2"))
			duree += (~~jour * 86400);
		return duree;
	}
    /**
	* Arrondie un temps à la minute.
    *
    * @static
	* @method roundMinute
	* @param {Object} temps
	* @return {Object} temps à arrondi a la minute supérieur.
	*/
	static roundMinute(temps)
	{
        return moment().add(temps, 's').add(1, "minute").startOf("minute");
	}
	/**
	* Decremente un chrono dynamique toutes les secondes.
	*
    * @static
	* @method decreaseTime
	* @param {Integer} time
	* @param {String} id
	* @return L'affichage du contenue de l'id est decrementé d'une seconde.
	*/
	static decreaseTime(time, id)
	{
		$("#" + id).text(this.intToTime(time));
		if(time > 0)
			setTimeout(() => {Utils.decreaseTime(time - 1, id);}, 1000);
	}

	/**
	* Compte à rebours intelligent avec formatage optimisé
	* @param {Number} zetime - Temps restant en secondes
	* @param {String} nom_id - ID de l'élément à mettre à jour
	* @param {String} langue - Langue (fr_FR par défaut)
	*/
	static resteTemps(zetime, nom_id, langue = 'fr_FR')
	{
		if (zetime > 0) {
			const message = this.smartDuree(zetime, 2, langue);
			$('#' + nom_id).html(message);
			const restant = zetime - 1;
			if (zetime < 3600) { // On décompte que si les secondes apparaissent
				setTimeout(() => {
					Utils.resteTemps(restant, nom_id, langue);
				}, 1000);
			}
		} else {
			const menu = {
				'fr_FR': { 'mini_seconde': 's' },
				'en_US.utf8': { 'mini_seconde': 's' }
			};
			$('#' + nom_id).html("0" + (menu[langue] || menu['fr_FR'])['mini_seconde']);
		}
	}
    /**
	* Incremente un chrono dynamique toutes les secondes.
	*
    * @static
	* @method incrementTime
	* @param {Integer} time
	* @param {String} id
    * @param {String} idRound
	* @return L'affichage du contenue de l'id est incrementé d'une seconde.
	*/
	static incrementTime(time, id, idRound = "")
	{
        let retour = moment().add(time, 's');
		$("#" + id).text(retour.format("D MMM à HH[h]mm[m]ss[s]"));
        if(idRound && retour.seconds() % 60 == 0) $("#" + idRound).text(Utils.roundMinute(time).format("D MMM à HH[h]mm"));
		setTimeout(() => {Utils.incrementTime(time, id, idRound);}, 1000);
	}
	/**
	* Réduit la taille d'une chaine de caractére qui représente une durée.
	*
    * @static
	* @method shortcutTime
	* @param {String} time
	* @return {String} La chaine coupée.
	*/
	static shortcutTime(time)
	{
		let tmp = this.intToTime(time).split(" ");
		if(tmp.length > 4)
			return tmp.splice(0, tmp.length - 3).join(" ");
		else if(tmp.length > 3)
			return tmp.splice(0, tmp.length - 2).join(" ");
		else if(tmp.length > 2)
			return tmp.splice(0, tmp.length - 1).join(" ");
		else
			return tmp.join(" ");
	}
	/**
	* Extrait les paramétres d'une URL.
	*
    * @static
	* @method extractUrlParams
	* @return {Array} La liste associatives des paramétres.
	*/
	static extractUrlParams()
	{
		let f = new Array(), t = location.search.substring(1).split('&');
		if(t != ''){
            for(let elt of t){
                let x = elt.split('=');
				f["" + x[0]] = "" + x[1];
            }
		}
		return f;
	}
    /**
    *
    */
    static extraitRecherche(data, joueur = true, alliance = true)
    {
        let element = new Array(), cptJ = alliance ? 3 : 6, cptA = joueur ? 3 : 6;
        // si la recherche renvoi ne renvoi qu'un resultat on tombe sur un profil de joueur
        if($(data).find("h2").length){
            let pseudo = $(data).find("h2").text();
            element.push({value : pseudo, value_avec_html : pseudo, url : "Membre.php?Pseudo=" + pseudo});
        }else{
            $(data).find(".simulateur:eq(0) tr").each((i, elt) => {
                // les joueurs et les alli ont 6 cellules
                if($(elt).find("td").length == 6){
                    let cellule = $(elt).find("td:eq(1) a"), lien = cellule.attr("href"), nom = cellule.text();
                    // c'est un joueur si on trouve un lien de profil cellule 2
                    if(joueur && lien.includes("Membre.php") && cptJ){
                        element.push({value : nom, value_avec_html : nom, url : "Membre.php?Pseudo=" + nom});
                        cptJ--;
                    }
                    // c'est une alliance
                    if(alliance && lien.includes("classementAlliance.php") && cptA){
                        let tag = $(elt).find("td:eq(0)").text();
                        element.push({value : nom, value_avec_html : `<span style="white-space:nowrap;"><strong>${tag}</strong> ${nom}</span>`, tag : tag, url : "classementAlliance.php?alliance=" + tag});
                        cptA--;
                    }
                }
            });
        }
        return element;
    }

    /**
     * Formate une date ISO en format français avec nom du jour court
     * 
     * @static
     * @method formaterDateFrancaise
     * @param {String} dateISO - Date au format ISO (ex: "2025-10-09T21:54+01:00")
     * @return {String} Date formatée (ex: "ven. 10 oct. 2025 21:54")
     */
    static formaterDateFrancaise(dateISO)
    {
        try {
            const date = moment(dateISO);
            
            // Vérifier que la date est valide
            if (!date.isValid()) {
                return "Date invalide";
            }
            
            // Formater avec moment.js en français
            return date.format("ddd D MMM YYYY HH:mm");
        } catch (error) {
            console.warn("Erreur lors du formatage de la date:", dateISO, error);
            return "Date invalide";
        }
    }

    /**
     * Analyse un texte d'armée et extrait les quantités d'unités
     * @param {String} texte - Le texte contenant l'armée
     * @return {Array} Tableau des quantités d'unités (index 0 vide, 1-14 pour les unités)
     */
    static analyserArmee(texte)
    {
        const RegExpToutSaufChiffre = new RegExp("[^0-9]", "g");
        
        // Patterns pour chaque type d'unité (ordre important)
        const unite1 = new RegExp("(\\bgs\\b)|(Goules? Sauvages?)|(\\bjsn\\b)|(Jeunes? Soldates? Naines?)|(Young dwarf)|(Young dwarves)", "gi");
        const unite2 = new RegExp("(\\bg\\b)|(Goules?)|(\\bsn\\b)|(Soldates? Naines?)|(Dwarf)|(Dwarves)", "gi");
        const unite3 = new RegExp("(\\bcd?g\\b)|(Chefs? des Goules?)|(\\bne\\b)|(Naines? d')|(Naines? d')|(Top dwarf)|(Top dwarves)", "gi");
        const unite4 = new RegExp("(\\bmer?\\b)|(Mercenaires?)|(\\bjs\\b)|(Jeunes? Soldates?)|(Young soldiers?)", "gi");
        const unite5 = new RegExp("(\\bpil?\\b)|(Pillards?)|(\\bs\\b)|(Soldates?)|(Soldiers?)", "gi");
        const unite6 = new RegExp("(\\pro?\\b)|(Protectrons?)|(\\bc\\b)|(Concierges?)|(doorkeepers?)", "gi");
        const unite14 = new RegExp("(\\bce\\b)|(Concierges? d')|(Concierges? d')|(Top doorkeepers?)", "gi");
        const unite7 = new RegExp("(\\bmut?\\b)|(Mutants?)|(\\ba\\b)|(Artilleuses?)|(Fire ants?)", "gi");
        const unite8 = new RegExp("(\\bsm\\b)|(\\bsmut?\\b)|(Supers? Mutants?)|(\\bae\\b)|(Artilleuses? d')|(Artilleuses? d')|(Top fire ants?)", "gi");
        const unite9 = new RegExp("(\\bcom?\\b)|(Commandos?)|(\\bse\\b)|(Soldates? d')|(Soldates? d')|(Top soldiers?)", "gi");
        const unite10 = new RegExp("(\\bnu?\\b)|(Nucleotrons?)|(\\bta\\b)|(\\btk\\b)|(Tanks?)", "gi");
        const unite13 = new RegExp("(\\btae\\b)|(\\btke\\b)|(Tanks? d')|(Tanks? d')|(Top tanks?)", "gi");
        const unite11 = new RegExp("(\\bche?\\b)|(Chevaliers?)(\\btu\\b)|(Tueuses?)|(Killers?)", "gi");
        const unite12 = new RegExp("(\\bpa?\\b)|(Paladins?)|(\\btue\\b)|(Tueuses? d'?)|(Tueuses? d'?)|(Top killers?)", "gi");
        
        const unite = [unite1, unite2, unite3, unite4, unite5, unite6, unite7, unite8, unite9, unite10, unite11, unite12, unite13, unite14];
        
        // Patterns à exclure
        const interdit = new RegExp("(Vos raiders.*secondes?)|(Vos chasseuses.*secondes?)|(Vous allez attaquer.*secondes?)|(inflige.*\\.)|(Arriv.*[0-9]{2}h[0-9]{2})|(\\(s\\))", "gi");
        
        // Patterns pour les suffixes
        const kilo = new RegExp("([0-9]+)k\\b|(kilos?)", "gi");
        const mega = new RegExp("([0-9]+)m\\b|(megas?)", "gi");
        const giga = new RegExp("([0-9]+)g\\b|(gigas?)", "gi");
        const tera = new RegExp("([0-9]+)t\\b|(teras?)", "gi");
        
        // Ordre de traitement (important pour éviter les conflits)
        const ordre = [0, 2, 1, 3, 8, 4, 13, 5, 7, 6, 12, 9, 11, 10];
        
        const quantiteUnite = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // Index 0 vide
        
        // Nettoyer le texte
        texte = texte.replace(interdit, "");
        
        // Remplacer les unités par des marqueurs
        for (let i = 0; i < unite.length; i++) {
            texte = texte.replace(unite[ordre[i]], "{separateur}unite" + (ordre[i] + 1) + "{separateur}");
        }
        
        // Remplacer les suffixes
        texte = texte.replace(kilo, "$1 000");
        texte = texte.replace(mega, "$1 000 000");
        texte = texte.replace(giga, "$1 000 000 000");
        texte = texte.replace(tera, "$1 000 000 000 000");
        
        const texteSplit = texte.split("{separateur}");
        
        // Déterminer le décalage
        const decalage = (texteSplit[0].replace(RegExpToutSaufChiffre, '').length > 0) ? -1 : 1;
        
        // Extraire les quantités
        for (let i = 0; i < texteSplit.length; i++) {
            for (let j = unite.length; j > 0; j--) {
                if (texteSplit[i].indexOf("unite" + j) >= 0) {
                    if (texteSplit[i + decalage].indexOf('\t') < 0) {
                        let temp = parseInt(texteSplit[i + decalage].replace(RegExpToutSaufChiffre, ''));
                        if (isNaN(temp)) temp = 0;
                        quantiteUnite[j] += temp;
                    } else {
                        const splitQuantite = texteSplit[i + decalage].split('\t');
                        for (let k = 0; k < splitQuantite.length; k++) {
                            let temp = parseInt(splitQuantite[k].replace(RegExpToutSaufChiffre, ''), 10);
                            if (isNaN(temp)) temp = 0;
                            quantiteUnite[j] += temp;
                        }
                    }
                    break;
                }
            }
        }
        
        return quantiteUnite;
    }

    /**
     * Détecte si l'appareil est tactile
     * @return {Boolean} True si l'appareil est tactile
     */
    static isTouchDevice()
    {
        if (navigator.userAgent.match('Windows Phone') || navigator.userAgent.match('DS')) {
            return true;
        } else {
            if (('ontouchstart' in window) || window.DocumentTouch && document instanceof DocumentTouch) {
                return true;
            } else {
                return false;
            }
        }
    }

    /**
     * Gère l'ouverture/fermeture d'un menu avec délais
     * @param {String} id - ID du menu
     * @param {Number} delai - Délai en millisecondes (défaut: 50)
     */
    static lancerOuvrirMenu(id, delai = 50)
    {
        if ($('.boutonActif').length > 0) {
            Utils.ouvrirMenu(id);
        } else {
            setTimeout(() => {
                Utils.ouvrirMenu(id);
            }, delai);
        }
        clearTimeout(Utils._timeoutFermer);
    }

    /**
     * Lance la fermeture d'un menu avec délai
     * @param {String} id - ID du menu
     * @param {Number} delai - Délai en millisecondes (défaut: 50)
     */
    static lancerFermerMenu(id, delai = 50)
    {
        Utils._timeoutFermer = setTimeout(() => {
            Utils.fermerMenu(id);
        }, delai);
        clearTimeout(Utils._timeoutOuvrir);
    }

    /**
     * Ouvre un menu
     * @param {String} id - ID du menu
     */
    static ouvrirMenu(id)
    {
        $('.boutonActif').removeClass('boutonActif');
        $('.menuActif').removeClass('menuActif');
        $('#bouton' + id).addClass('boutonActif');
        $('#menu' + id).addClass('menuActif');
    }

    /**
     * Ferme un menu
     * @param {String} id - ID du menu
     */
    static fermerMenu(id)
    {
        $('#menu' + id).removeClass('menuActif');
        $('#bouton' + id).removeClass('boutonActif');
    }

    /**
     * Affiche/masque un élément (spoiler)
     * @param {String} id - ID de l'élément
     */
    static spoilerId(id)
    {
        if ($('#' + id).css('display') === 'none') {
            if ($('#' + id).get(0).tagName.toLowerCase() === 'tr') {
                $('#' + id).css('display', 'table-row');
            } else {
                if ($('#' + id).get(0).tagName.toLowerCase() === 'span') {
                    $('#' + id).css('display', 'inline');
                } else {
                    $('#' + id).css('display', 'block');
                }
            }
        } else {
            $('#' + id).css('display', 'none');
        }
    }

    /**
     * Supprime les espaces d'une chaîne
     * @param {String} valeur - La chaîne à nettoyer
     * @return {String} La chaîne sans espaces
     */
    static supprEspace(valeur)
    {
        const reg = new RegExp("( )", "g");
        return valeur.replace(reg, '');
    }

    /**
     * Définit un cookie
     * @param {String} nom - Nom du cookie
     * @param {String} valeur - Valeur du cookie
     * @param {Number} jours - Nombre de jours avant expiration
     */
    static setCookie(nom, valeur, jours)
    {
        const expDate = new Date();
        expDate.setTime(expDate.getTime() + (jours * 24 * 3600 * 1000));
        document.cookie = nom + "=" + escape(valeur) + ";expires=" + expDate.toGMTString();
    }

    /**
     * Supprime un cookie
     * @param {String} nom - Nom du cookie à supprimer
     */
    static deleteCookie(nom)
    {
        Utils.setCookie(nom, "", -1);
    }

    /**
     * Récupère la valeur d'un cookie
     * @param {String} nom - Nom du cookie
     * @return {String} Valeur du cookie ou chaîne vide
     */
    static getCookie(nom)
    {
        const deb = document.cookie.indexOf(nom + "=");
        if (deb >= 0) {
            const deb2 = deb + nom.length + 1;
            let fin = document.cookie.indexOf(";", deb2);
            if (fin < 0) fin = document.cookie.length;
            return unescape(document.cookie.substring(deb2, fin));
        }
        return "";
    }
}

/**
 * Extension du prototype Number pour le formatage des nombres
 * Ajoute la méthode nombreFormate() pour formater les nombres avec séparateurs
 */
Number.prototype.nombreFormate = function(decimales, signe, separateurMilliers) {
    const _sNombre = String(this);
    let i, _sRetour = "", _sDecimales = "";
    
    if (decimales === undefined) decimales = 2;
    if (signe === undefined) signe = '';
    if (separateurMilliers === undefined) separateurMilliers = ' ';
    
    function separeMilliers(sNombre) {
        let sRetour = "";
        while (sNombre.length % 3 !== 0) {
            sNombre = "0" + sNombre;
        }
        for (i = 0; i < sNombre.length; i += 3) {
            if (i === sNombre.length - 1) separateurMilliers = '';
            sRetour += sNombre.substr(i, 3) + separateurMilliers;
        }
        while (sRetour.substr(0, 1) === "0") {
            sRetour = sRetour.substr(1);
        }
        return sRetour.substr(0, sRetour.lastIndexOf(separateurMilliers));
    }
    
    if (_sNombre === "0") {
        _sRetour = "0";
    } else {
        if (_sNombre.indexOf('.') === -1) {
            for (i = 0; i < decimales; i++) {
                _sDecimales += "0";
            }
            _sRetour = separeMilliers(_sNombre) + signe + _sDecimales;
        } else {
            const sDecimalesTmp = (_sNombre.substr(_sNombre.indexOf('.') + 1));
            if (sDecimalesTmp.length > decimales) {
                const nDecimalesManquantes = sDecimalesTmp.length - decimales;
                let nDiv = 1;
                for (i = 0; i < nDecimalesManquantes; i++) {
                    nDiv *= 10;
                }
                _sDecimales = Math.round(Number(sDecimalesTmp) / nDiv);
            }
            _sRetour = separeMilliers(_sNombre.substr(0, _sNombre.indexOf('.'))) + String(signe) + _sDecimales;
        }
    }
    return _sRetour;
};
