/*
 * class/Utils.js
 * Fonctions partagées : lecture des pages du jeu, nombres, durées, jetons de formulaire, navigation.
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
    static get alliance()
    {
        return $("#tag_alliance").text();
    }
    /**
    * Échappe un texte pour l'insérer dans du HTML.
    */
    static echapper(texte)
    {
        return String(texte == null ? "" : texte).replace(/[&<>"']/g, (c) => ({"&" : "&amp;", "<" : "&lt;", ">" : "&gt;", '"' : "&quot;", "'" : "&#39;"})[c]);
    }
    /**
    * Texte brut d'un fragment HTML, analysé dans un document inerte (aucun script ni image chargé).
    */
    static texteDe(html)
    {
        if(html == null) return "";
        if(typeof html !== "string") return String(html);
        return new DOMParser().parseFromString(html, "text/html").body.textContent || "";
    }
    /**
    * Valeur enregistrée en JSON dans un stockage du navigateur (localStorage par défaut).
    * Renvoie `defaut` si la clé est absente ou si son contenu est illisible.
    *
    * @param {String} cle clé, voir STOCKAGE (data/constantes.js)
    * @param {*} defaut
    * @param {Storage} stockage localStorage ou sessionStorage
    */
    static lireStockage(cle, defaut = null, stockage = localStorage)
    {
        try{
            return JSON.parse(stockage.getItem(cle)) ?? defaut;
        }catch(erreur){
            console.warn(`Outiiil : contenu illisible pour ${cle}.`, erreur);
            return defaut;
        }
    }
    /**
    * Enregistre une valeur en JSON dans un stockage du navigateur (localStorage par défaut).
    *
    * @param {String} cle clé, voir STOCKAGE (data/constantes.js)
    * @param {*} valeur
    * @param {Storage} stockage localStorage ou sessionStorage
    */
    static ecrireStockage(cle, valeur, stockage = localStorage)
    {
        stockage.setItem(cle, JSON.stringify(valeur));
    }
    /**
    * Analyse une page HTML dans un document inerte (aucun script exécuté, aucune image chargée)
    * et renvoie un objet jQuery sur ce document.
    */
    static parseHtml(html)
    {
        return $(new DOMParser().parseFromString(String(html == null ? "" : html), "text/html"));
    }
    /**
    * Jeton anti-rejeu d'un formulaire du jeu, tel que le jeu le fournit : "nom=valeur", ou null.
    * id="t" désigne à la fois la table principale et le champ caché du jeton ; "#t" ne renvoie que la
    * table (premier élément portant cet id) : on vise donc explicitement le dernier <input id="t">.
    *
    * @param {Object} page objet jQuery (page courante ou Utils.parseHtml)
    */
    static jetonFormulaire(page = $(document))
    {
        let input = page.find("input[id='t']").last();
        if(!input.length) input = page.find("input[name='t']").last();
        return input.length && input.attr("name") && input.attr("value") != null ? input.attr("name") + "=" + input.attr("value") : null;
    }
    /**
    * Compte à rebours affiché dans l'élément id. Le temps restant est recalculé depuis l'heure de fin
    * à chaque tic : un onglet en arrière-plan ou une mise en veille ne le font pas dériver.
    * Un seul intervalle sert tous les comptes ; relancer un compte sur le même id remplace le précédent.
    *
    * @param {Number} secondes
    * @param {String} id
    * @param {Object} options format(reste), chaqueSeconde(reste), aZero()
    */
    static compteARebours(secondes, id, options = {})
    {
        Utils._comptes = Utils._comptes || new Map();
        Utils._comptes.set(id, {fin : Date.now() + secondes * 1000, options, dejaFini : secondes <= 0});
        Utils._majComptes();
        if(!Utils._intervalleComptes && Utils._comptes.size)
            Utils._intervalleComptes = setInterval(() => Utils._majComptes(), 1000);
    }
    /**
    * @private
    */
    static _majComptes()
    {
        for(const [id, compte] of Utils._comptes){
            const element = document.getElementById(id);
            if(!element){
                Utils._comptes.delete(id);
                continue;
            }
            const reste = Math.max(0, Math.round((compte.fin - Date.now()) / 1000));
            element.textContent = compte.options.format ? compte.options.format(reste) : Utils.intToTime(reste);
            if(compte.options.chaqueSeconde) compte.options.chaqueSeconde(reste);
            if(reste == 0){
                Utils._comptes.delete(id);
                if(!compte.dejaFini && compte.options.aZero) compte.options.aZero();
            }
        }
        if(!Utils._comptes.size && Utils._intervalleComptes){
            clearInterval(Utils._intervalleComptes);
            Utils._intervalleComptes = null;
        }
    }
    /**
    * Neutralise un texte (ou toutes les chaînes d'un objet, clés comprises) en remplaçant les caractères
    * dangereux en HTML par des équivalents typographiques. Idempotent : peut être appliqué à chaque chargement.
    */
    static neutraliser(valeur)
    {
        if(typeof valeur === "string")
            return valeur.replace(/[<>"'`]/g, (c) => ({"<" : "‹", ">" : "›", '"' : "＂", "'" : "’", "`" : "ˋ"})[c]);
        if(Array.isArray(valeur))
            return valeur.map((v) => Utils.neutraliser(v));
        if(valeur && typeof valeur === "object"){
            const resultat = {};
            for(const cle of Object.keys(valeur)) resultat[Utils.neutraliser(cle)] = Utils.neutraliser(valeur[cle]);
            return resultat;
        }
        return valeur;
    }
    /**
    * Empreinte courte (non cryptographique) d'un texte, pour détecter un changement.
    */
    static empreinte(texte)
    {
        let h = 0x811c9dc5;
        for(let i = 0 ; i < texte.length ; i++){
            h ^= texte.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
        return h.toString(16);
    }
    /**
    * Exécute des tâches (fonctions renvoyant une promesse) avec au plus "simultanees" en parallèle.
    *
    * @return {Promise<Array>} les résultats dans l'ordre des tâches (false pour une tâche en erreur).
    */
    static async executerParLots(taches, simultanees = 3)
    {
        const resultats = new Array(taches.length);
        let suivante = 0;
        const travailleur = async () => {
            while(suivante < taches.length){
                const indice = suivante++;
                try{
                    resultats[indice] = await taches[indice]();
                }catch(erreur){
                    resultats[indice] = false;
                }
            }
        };
        await Promise.all(Array.from({length : Math.min(simultanees, taches.length)}, travailleur));
        return resultats;
    }
    /**
    * Appelle callback({target : noeud}) pour chaque élément ajouté dans les éléments du sélecteur.
    * Remplace l'évènement "DOMNodeInserted", supprimé de Chrome.
    */
    static surAjout(selecteur, callback)
    {
        $(selecteur).each((i, conteneur) => {
            new MutationObserver((mutations) => {
                for(const mutation of mutations)
                    for(const noeud of mutation.addedNodes)
                        if(noeud.nodeType == Node.ELEMENT_NODE && noeud.isConnected){
                            try{
                                callback({target : noeud, currentTarget : conteneur});
                            }catch(erreur){
                                console.warn("Outiiil :", erreur);
                            }
                        }
            }).observe(conteneur, {childList : true, subtree : true});
        });
    }
    /**
    * Navigue vers une page du jeu comme le ferait un clic sur un lien.
    * Fourmizzz complète les liens vers ses pages de données (Membre.php, alliance.php...) au moment du clic :
    * on passe donc par un vrai lien plutôt que par location.href ou window.open.
    */
    static naviguer(url, nouvelOnglet = false)
    {
        const lien = document.createElement("a");
        lien.href = url;
        if(nouvelOnglet) lien.target = "_blank";
        lien.style.display = "none";
        document.body.appendChild(lien);
        lien.dispatchEvent(new MouseEvent("mousedown", {bubbles : true}));
        lien.click();
        lien.remove();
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
        return $("#menuComptePlus a.boutonStatJoueur").length && $("#menuComptePlus a.boutonStatJoueur").text() === "Stat" ? true : false;
    }
    /**
    * Renvoie le terrain du joueur en cm².
    *
    * @static
    * @method terrain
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
    * Coût [nourriture, matériaux] du niveau suivant d'une évolution (indice de EVOLUTION) pour le joueur connecté - fdthierry
    */
    static calculQuantite(evo_commande)
    {
        return Couts.evolutionSuivante(evo_commande, monProfil.niveauConstruction, monProfil.niveauRecherche);
    }
    /**
    * Arrondit une quantité selon les seuils (bouton « arrondir » de la page commerce).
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
    * Convertit une chaine de caractere en entier.
    *
    * @static
    * @method timeToInt
    * @param {String} val
    * @return {Integer} le nombre de seconde correspondant la chaine.
    */
    static timeToInt(val)
    {
        let regexp = /((\d+)J ?)?\s*((\d+)h ?)?\s*((\d+)m ?)?\s*((\d+)s)?\s*/i, duree = 0, sec, minute, heure, jour;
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
    * Secondes restantes d'une évolution ou d'un mouvement du jeu : le texte de la ligne contient
    * « (secondes, ...) », par exemple dans le compte à rebours d'une construction ou d'une attaque.
    *
    * @static
    * @method secondesRestantes
    * @param {Object|String} elt élément (DOM ou jQuery) ou texte de la ligne
    * @return {Integer} secondes (NaN si la ligne n'en contient pas)
    */
    static secondesRestantes(elt)
    {
        return parseInt(String(typeof elt === "string" ? elt : $(elt).text()).split(",")[0].split("(")[1]);
    }
    /**
    * Nombre de mouvements en cours lus dans le texte d'une page du jeu : attaques et renforts
    * (« - Vous allez attaquer », « - Des renforts arrivent ») ou chasses (« - Vos chasseuses vont conquérir »).
    *
    * @static
    * @method mouvementsEnCours
    * @param {String} type "attaque" ou "chasse"
    * @param {String} texte texte de la page (ou de la boîte qui liste les mouvements)
    * @return {Integer}
    */
    static mouvementsEnCours(type, texte)
    {
        const motif = type === "chasse" ? /- Vos chasseuses vont conquérir/g : /- Vous allez attaquer|- Des renforts arrivent/g;
        return String(texte || "").split(motif).length - 1;
    }
    /**
    * Places d'attaque ou de chasse restantes : niveau de vitesse d'attaque (ou de chasse) + 1, moins les mouvements en cours.
    *
    * @static
    * @method placesRestantes
    * @param {String} type "attaque" ou "chasse"
    * @param {String} texte texte de la page (ou de la boîte qui liste les mouvements)
    * @return {Integer}
    */
    static placesRestantes(type, texte)
    {
        return monProfil.niveauRecherche[type === "chasse" ? RECH.VITESSE_CHASSE : RECH.VITESSE_ATTAQUE] + 1 - Utils.mouvementsEnCours(type, texte);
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
        // délègue au compte à rebours commun : un seul intervalle, recalculé depuis l'heure de fin
        // (ne dérive pas en arrière-plan) et un seul compte par élément même si on le relance
        Utils.compteARebours(time, id);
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
    static extraitRecherche(data, joueur = true, alliance = true)
    {
        let element = new Array(), cptJ = alliance ? 3 : 6, cptA = joueur ? 3 : 6;
        // résultat de ApiFourmizzz.rechercher (export public de l'API) ; toute autre donnée est ignorée
        if(!data || !data.api) return element;
        if(joueur)
            for(const j of data.joueurs.slice(0, cptJ))
                element.push({value : j.pseudo, value_avec_html : Utils.echapper(j.pseudo), url : "Membre.php?Pseudo=" + encodeURIComponent(j.pseudo)});
        if(alliance)
            for(const a of data.alliances.slice(0, cptA))
                element.push({value : a.name, value_avec_html : `<span class="o_nowrap"><strong>${Utils.echapper(a.tag)}</strong> ${Utils.echapper(a.name)}</span>`, tag : a.tag, url : "classementAlliance.php?alliance=" + encodeURIComponent(a.tag)});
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
    * Options communes des tableaux DataTables d'Outiiil (sans pagination ni ligne d'information,
    * boutons colonnes / copie / CSV / Excel, textes en français).
    *
    * @static
    * @method optionsDataTable
    * @param {String} aucunResultat texte affiché quand le filtre ne trouve rien
    * @param {Object} options options propres au tableau (columnDefs, order, stripeClasses...), prioritaires
    * @return {Object} options à passer à DataTable()
    */
    static optionsDataTable(aucunResultat, options = {})
    {
        return {
            bInfo : false,
            bPaginate : false,
            bAutoWidth : false,
            dom : "Bfrti",
            buttons : ["colvis", "copyHtml5", "csvHtml5", "excelHtml5"],
            order : [],
            responsive : true,
            language : {
                zeroRecords : aucunResultat,
                infoEmpty : "Aucun enregistrement",
                infoFiltered : "(Filtré par _MAX_ enregistrements)",
                search : "Rechercher : ",
                buttons : {colvis : "Colonne"}
            },
            ...options
        };
    }
    /**
    * Flèches « précédent » / « suivant » des listes d'émoticônes du jeu (chat, messagerie) :
    * remplace leur onclick par un gestionnaire qui fait tourner les listes en boucle.
    *
    * @static
    * @method flechesSmiley
    * @param {String|Integer} id suffixe des éléments du jeu (0 pour le formulaire principal)
    */
    static flechesSmiley(id)
    {
        const listes = "#tousLesSmiley" + id + " > div", afficher = (sens) => {
            const visible = $(listes + ":visible").hide(), voisine = sens < 0 ? visible.prev() : visible.next();
            (voisine.length ? voisine : $(listes)[sens < 0 ? "last" : "first"]()).show();
        };
        $("#smileyPrecedent" + id).html(`<img title='Précédent' class='cursor' src='images/bouton/fleche-champs-gauche.gif'/>`).removeAttr("onclick").click(() => afficher(-1));
        $("#smileySuivant" + id).html(`<img title='Suivant' class='cursor' src='images/bouton/fleche-champs-droite.gif'/>`).removeAttr("onclick").click(() => afficher(1));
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
            Utils._timeoutOuvrir = setTimeout(() => {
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
}
