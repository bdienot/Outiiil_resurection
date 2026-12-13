/*
 * boite/Map.js
 * Boîte Carte : carte des joueurs et des alliances.
 * Hraesvelg
 * Mode alliance (filtres par grade / joueur, chaîne entre plus proches voisins, export PNG)
 * adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* Classe pour creer la map du serveur (position des joueurs sur un graph)
*
* @class BoiteMap
* @constructor
* @extends Boite
*/
class BoiteMap extends Boite
{
    constructor()
    {
        super("o_boiteMap", "Carte du serveur " + Utils.serveur, `<div id='o_mapOutils'>
                <label>Afficher <select id='o_mapMode'><option value='serveur'>Tout le serveur</option><option value='alliance'>Mon alliance</option></select></label>
                <button id='o_mapCentrer' class='o_button' title="Recentre la carte sur ta fourmilière">Centrer sur moi</button>
                <button id='o_mapPng' class='o_button' title="Télécharge la carte telle qu'elle est affichée (zoom compris)">Exporter en PNG</button>
                <button id='o_mapCopier' class='o_button' title="Copie l'image de la carte, à coller dans le forum ou sur Discord">Copier l'image</button>
                <span id='o_mapStatut' class='reduce'></span>
                <p class='reduce'>Glisse pour zoomer sur une zone, <b>Maj + glisser</b> pour te déplacer, clic sur un point pour ouvrir le profil. Clique sur la légende pour masquer une catégorie.</p>
            </div>
            <div id='o_mapFiltres' style='display:none;'></div>
            <div id='o_mapContent'></div>
            <div id='o_mapChaine' style='display:none;'>
                <p class='gras centre'>Chaîne entre plus proches voisins</p>
                <p class='reduce'>Ordre de passage qui relie les membres affichés avec le moins de temps de trajet : chacun envoie au suivant, sans retour au départ. Temps <b>sans</b> Vitesse d'attaque (chacun envoie avec son propre niveau).</p>
                <p><label>Départ <select id='o_chaineDepart'></select></label>
                <label class='o_mapEcart'><input type='checkbox' id='o_chaineTracer'/> Tracer sur la carte</label></p>
                <div class='o_mapDefile'><table id='o_chaineListe' class='centre' cellspacing='0'></table></div>
            </div>`);
        /**
        * Joueurs de l'export de l'API (non bannis).
        */
        this._joueurs = null;
        /**
        * Graphique Highcharts courant.
        */
        this._chart = null;
        /**
        * Mode d'affichage : "serveur" ou "alliance".
        */
        this._mode = "serveur";
        /**
        * Pseudos masqués par les filtres du mode alliance.
        */
        this._masques = new Set();
        /**
        * Grades des membres (pseudo en minuscules -> grade), vide si inconnus.
        */
        this._grades = {};
        /**
        * Options de la chaîne.
        */
        this._optionsChaine = {depart : "", tracer : false};
        /**
        * Dernière chaîne calculée.
        */
        this._chaine = null;
        /**
        * Mode alliance : membres de l'alliance (triés par pseudo), leurs pseudos, groupes par grade
        * ({grade, pseudos}) et membres affichés après les filtres.
        */
        this._membres = [];
        this._pseudosAlliance = [];
        this._listeGrades = [];
        this._membresAffiches = [];
    }
    /**
    * Affiche la boite.
    *
    * @private
    * @method afficher
    */
    afficher()
    {
        if(super.afficher()){
            this._mode = Utils.alliance && localStorage.getItem(STOCKAGE.CARTE_MODE) === "alliance" ? "alliance" : "serveur";
            $("#o_mapMode").val(this._mode).find("option[value='alliance']").prop("disabled", !Utils.alliance);
            $("#o_mapStatut").text("Chargement des positions depuis l'API Fourmizzz…");
            this.getMap().then((joueurs) => {
                $("#o_mapStatut").text("");
                this._joueurs = joueurs;
                this.afficherMap();
            }, (erreur) => {
                console.warn(erreur);
                $("#o_mapStatut").text("");
                $.toast({...TOAST_ERROR, text : "Une erreur réseau a été rencontrée lors de la récupération de la map."});
            });
            this.event();
        }
        return this;
    }
    /**
    * Ajoute les evenements propres à la boite.
    *
    * @private
    * @method event
    */
    event()
    {
        super.event();
        $("#o_mapMode").on("change", (e) => {
            this._mode = $(e.currentTarget).val() === "alliance" && Utils.alliance ? "alliance" : "serveur";
            localStorage.setItem(STOCKAGE.CARTE_MODE, this._mode);
            if(this._joueurs) this.afficherMap();
        });
        $("#o_mapCentrer").on("click", () => {
            this.centrerSurMoi();
            return false;
        });
        $("#o_mapPng").on("click", () => {
            if(!this._chart) return false;
            CarteAlliance.telechargerPng(this._chart, this.titreExport(), this.nomFichierExport(), this.couleurFond(), monProfil.parametre["couleurTexte"].valeur).catch((erreur) => {
                console.warn(erreur);
                $.toast({...TOAST_ERROR, text : "Erreur lors de la génération de l'image."});
            });
            return false;
        });
        $("#o_mapCopier").on("click", () => {
            if(!this._chart) return false;
            CarteAlliance.copierPng(this._chart, this.titreExport(), this.couleurFond(), monProfil.parametre["couleurTexte"].valeur).then(() => {
                $.toast({...TOAST_SUCCESS, text : "Image de la carte copiée dans le presse-papiers."});
            }, (erreur) => {
                console.warn(erreur);
                $.toast({...TOAST_WARNING, text : "Copie impossible dans ce navigateur : utilise « Exporter en PNG »."});
            });
            return false;
        });
        // filtres (contenu reconstruit à chaque passage en mode alliance : délégation)
        $("#o_mapFiltres").on("click", ".o_mapVoir", (e) => {
            const cible = $("#" + $(e.currentTarget).data("cible"));
            cible.toggle();
            $(e.currentTarget).text(cible.is(":visible") ? "Masquer la liste" : "Afficher la liste");
            return false;
        }).on("change", ".o_mapFiltreGrade", (e) => {
            const groupe = this._listeGrades[$(e.currentTarget).data("i")];
            if(groupe) groupe.pseudos.forEach((pseudo) => e.currentTarget.checked ? this._masques.delete(pseudo) : this._masques.add(pseudo));
            this.appliquerFiltres();
        }).on("change", ".o_mapFiltreJoueur", (e) => {
            const pseudo = this._pseudosAlliance[$(e.currentTarget).data("i")];
            if(pseudo != null) e.currentTarget.checked ? this._masques.delete(pseudo) : this._masques.add(pseudo);
            this.appliquerFiltres();
        }).on("click", "#o_mapTout", () => {
            this._masques.clear();
            this.appliquerFiltres();
            return false;
        }).on("click", "#o_mapAucun", () => {
            this._masques = new Set(this._pseudosAlliance);
            this.appliquerFiltres();
            return false;
        });
        $("#o_chaineDepart, #o_chaineTracer").on("change", () => {
            this._optionsChaine = {depart : $("#o_chaineDepart").val() || "", tracer : $("#o_chaineTracer").prop("checked")};
            CarteAlliance.sauverOptionsChaine(this._optionsChaine);
            this.dessiner();
        });
        return this;
    }
    getMap()
    {
        // positions issues de l'export public de l'API Fourmizzz (joueurs bannis exclus)
        return ApiFourmizzz.joueurs().then((joueurs) => joueurs.filter((joueur) => !joueur.isBanned));
    }
    /**
    * Couleur de fond de la boite (utilisée pour l'image exportée, le graphique étant transparent).
    */
    couleurFond()
    {
        return monProfil.parametre["couleur1"].valeur || "#ffffff";
    }
    titreExport()
    {
        const date = moment().format("DD/MM/YYYY");
        if(this._mode === "alliance")
            return `Carte de l'alliance ${Utils.alliance} (${Utils.serveur}) - ${this._membresAffiches.length} membres - ${date}`;
        return `Carte du serveur ${Utils.serveur} - ${date}`;
    }
    nomFichierExport()
    {
        return `outiiil-carte-${this._mode === "alliance" ? Utils.alliance.replace(/[^\w-]+/g, "_") + "-" : ""}${Utils.serveur}-${moment().format("YYYY-MM-DD")}.png`;
    }
    /**
    * (Re)construit l'affichage selon le mode.
    */
    afficherMap()
    {
        if(this._mode === "alliance"){
            const tag = Utils.alliance.toLowerCase();
            this._membres = this._joueurs.filter((joueur) => joueur.alliance && joueur.alliance.toLowerCase() == tag)
                .sort((a, b) => a.pseudo.localeCompare(b.pseudo));
            this._pseudosAlliance = this._membres.map((m) => m.pseudo);
            this._grades = CarteAlliance.grades();
            this._listeGrades = Object.keys(this._grades).length ? CarteAlliance.listeGrades(this._membres, this._grades) : [];
            this._masques = CarteAlliance.chargerMasques();
            this._optionsChaine = CarteAlliance.chargerOptionsChaine();
            $("#o_chaineTracer").prop("checked", this._optionsChaine.tracer);
            this.construireFiltres();
            $("#o_mapFiltres, #o_mapChaine").show();
        }else{
            $("#o_mapFiltres, #o_mapChaine").hide();
            this._chaine = null;
        }
        this.dessiner();
        return this;
    }
    /**
    * Bloc des filtres du mode alliance : grades (si connus) et joueurs, sections repliées.
    */
    construireFiltres()
    {
        const section = (id, titre, contenu) => `<p class='reduce gras o_mapSection'>${titre} <span id='${id}Masques' class='o_mapNormal'></span> <a href='#' class='o_mapVoir' data-cible='${id}'>Afficher la liste</a></p>
            <div id='${id}' class='o_mapListe' style='display:none;'>${contenu}</div>`;
        const lisible = (texte) => Utils.echapper(texte.length > 34 ? texte.slice(0, 34) + "…" : texte);
        let html = "";
        if(this._listeGrades.length){
            const partages = this._listeGrades.filter((g) => g.pseudos.length > 1).length;
            html += section("o_mapGrades", "Grades", (partages ? "" : "<p class='reduce'><em>Chaque membre a un grade différent : la liste des joueurs sera sans doute plus pratique.</em></p>")
                + this._listeGrades.map((g, i) => `<label class='o_mapCaseGrade' title='${Utils.echapper(g.grade)}'><input type='checkbox' class='o_mapFiltreGrade' data-i='${i}'/> ${lisible(g.grade)} <span class='reduce'>(${g.pseudos.length})</span></label>`).join(""));
        }else
            html += `<p class='reduce'><em>Grades indisponibles : ouvre une fois la page Membres de l'alliance pour qu'Outiiil les mémorise.</em></p>`;
        html += section("o_mapJoueurs", "Joueurs", `<p class='reduce'><a href='#' id='o_mapTout'>Tout cocher</a> · <a href='#' id='o_mapAucun'>Tout décocher</a></p>`
            + this._pseudosAlliance.map((p, i) => `<label class='o_mapCaseJoueur'><input type='checkbox' class='o_mapFiltreJoueur' data-i='${i}'/> ${Utils.echapper(p)}</label>`).join(""));
        $("#o_mapFiltres").html(html);
        this.synchroniserFiltres();
        return this;
    }
    /**
    * Met les cases en accord avec les joueurs masqués (les joueurs font foi).
    */
    synchroniserFiltres()
    {
        const libelle = (n) => n ? `(${n} masqué${n > 1 ? "s" : ""})` : "";
        let gradesVides = 0;
        $(".o_mapFiltreGrade").each((i, elt) => {
            const groupe = this._listeGrades[$(elt).data("i")], etat = CarteAlliance.etatGroupe(groupe.pseudos, this._masques);
            if(!etat.visibles) gradesVides++;
            $(elt).prop("checked", etat.coche).prop("indeterminate", etat.partiel);
        });
        $(".o_mapFiltreJoueur").each((i, elt) => {
            $(elt).prop("checked", !this._masques.has(this._pseudosAlliance[$(elt).data("i")]));
        });
        const masquesPresents = this._pseudosAlliance.filter((p) => this._masques.has(p)).length;
        $("#o_mapGradesMasques").text(libelle(gradesVides));
        $("#o_mapJoueursMasques").text(libelle(masquesPresents));
        return this;
    }
    appliquerFiltres()
    {
        CarteAlliance.sauverMasques(this._masques);
        this.synchroniserFiltres();
        this.dessiner();
        return this;
    }
    /**
    * Chaîne entre plus proches voisins sur les membres affichés, et son tableau.
    */
    majChaine(membres)
    {
        const pseudos = membres.map((m) => m.pseudo), depart = membres.find((m) => m.pseudo === this._optionsChaine.depart);
        $("#o_chaineDepart").html(`<option value=''>Le plus court (départ libre)</option>` + pseudos.map((p) => `<option value='${Utils.echapper(p)}'>${Utils.echapper(p)}</option>`).join(""))
            .val(depart ? depart.pseudo : "");
        if(membres.length < 2){
            $("#o_chaineListe").html("<tr><td><em>Il faut au moins deux membres affichés pour former une chaîne.</em></td></tr>");
            return null;
        }
        const chaine = depart ? CarteAlliance.calculerChaine(membres, depart) : CarteAlliance.chaineLaPlusCourte(membres);
        const lien = (m) => `<a href='Membre.php?Pseudo=${encodeURIComponent(m.pseudo)}'>${Utils.echapper(m.pseudo)}</a>`;
        const avecGrade = Object.keys(this._grades).length > 0;
        const lignes = chaine.ordre.map((m, k) => {
            const vers = chaine.ordre[k + 1];
            return `<tr><td>${k + 1}</td><td class='left'>${lien(m)}${m.pseudo == monProfil.pseudo ? " <em>(toi)</em>" : ""}${avecGrade ? ` <span class='reduce'>(${Utils.echapper(CarteAlliance.gradeDe(this._grades, m.pseudo))})</span>` : ""}</td><td>${m.x} / ${m.y}</td><td>${vers ? lien(vers) : "—"}</td><td>${vers ? Utils.intToTime(chaine.etapes[k]) : "—"}</td></tr>`;
        });
        $("#o_chaineListe").html(`<thead><tr><th>#</th><th>Joueur</th><th>Position (x / y)</th><th>Envoie à</th><th>Temps de trajet</th></tr></thead>
            <tbody>${lignes.join("")}<tr class='reduce'><td colspan='5'><em>${chaine.etapes.length} étapes · temps cumulé ${Utils.intToTime(chaine.total)} · plus longue étape ${Utils.intToTime(chaine.max)}</em></td></tr></tbody>`);
        return chaine;
    }
    /**
    * Recentre la carte autour de ma fourmilière (axe horizontal : y du jeu, vertical : x).
    */
    centrerSurMoi()
    {
        if(!this._chart) return this;
        this._chart.xAxis[0].setExtremes(Math.max(0, monProfil.y - 10), monProfil.y + 10, false);
        this._chart.yAxis[0].setExtremes(Math.max(0, monProfil.x - 10), monProfil.x + 10, false);
        this._chart.redraw();
        this._chart.showResetZoom();
        return this;
    }
    /**
    * Dessine le graphique selon le mode et les filtres.
    */
    dessiner()
    {
        if(!this._joueurs) return this;
        const couleurTexte = monProfil.parametre["couleurTexte"].valeur;
        this._chaine = null;
        const series = this._mode === "alliance" ? this._seriesAlliance(couleurTexte) : this._seriesServeur(couleurTexte);
        if(this._chart) this._chart.destroy();
        this._chart = new Highcharts.Chart(this._optionsGraphique(series, couleurTexte));
        return this;
    }
    /**
    * Point du graphique pour un joueur (axe horizontal : coordonnée y du jeu, axe vertical : coordonnée x).
    *
    * @method point
    * @param {Object} joueur joueur de l'export de l'API
    */
    static point(joueur)
    {
        return {x : joueur.y, y : joueur.x, id : joueur.id, name : joueur.pseudo, alliance : joueur.alliance, terrain : joueur.field};
    }
    /**
    * Mode alliance : membres affichés (filtres), chaîne, puis séries « Membres », « Moi » et éventuellement « Chaîne ».
    *
    * @private
    * @method _seriesAlliance
    * @param {String} couleurTexte
    */
    _seriesAlliance(couleurTexte)
    {
        this._membresAffiches = CarteAlliance.filtrer(this._membres, this._masques);
        this._chaine = this.majChaine(this._membresAffiches);
        const tracer = !!(this._chaine && this._optionsChaine.tracer), rangs = new Map();
        if(tracer) this._chaine.ordre.forEach((m, k) => rangs.set(m.pseudo, k + 1));
        const etiquette = {enabled : true, allowOverlap : false, y : -8, style : {fontSize : "10px", fontWeight : "normal", color : couleurTexte, textOutline : "none"},
            formatter : function(){return Utils.echapper((this.point.rang ? this.point.rang + ". " : "") + this.point.name);}};
        const avecRang = (joueur) => ({...BoiteMap.point(joueur), rang : rangs.get(joueur.pseudo) || 0});
        const series = [
            {type : "scatter", name : "Membres", color : "#2E9AFE", data : this._membresAffiches.filter((m) => m.pseudo != monProfil.pseudo).map(avecRang), marker : {radius : 4, symbol : "circle"}, dataLabels : etiquette},
            {type : "scatter", name : "Moi", color : "#00CC00", data : this._membresAffiches.filter((m) => m.pseudo == monProfil.pseudo).map(avecRang), marker : {radius : 6, symbol : "circle"}, dataLabels : {...etiquette, style : {...etiquette.style, fontWeight : "bold"}}}
        ];
        if(tracer)
            series.unshift({type : "scatter", name : "Chaîne", color : "rgba(255, 140, 0, 0.9)", lineWidth : 2, dashStyle : "ShortDash", data : this._chaine.ordre.map((m) => [m.y, m.x]), marker : {enabled : false}, enableMouseTracking : false, states : {hover : {enabled : false}}});
        return series;
    }
    /**
    * Mode serveur : séries « Autres joueurs », « Mon alliance » (si j'en ai une) et « Moi ».
    *
    * @private
    * @method _seriesServeur
    * @param {String} couleurTexte
    */
    _seriesServeur(couleurTexte)
    {
        const tagAlliance = Utils.alliance ? Utils.alliance.toLowerCase() : "";
        const autres = [], allies = [], moi = [];
        for(const joueur of this._joueurs){
            if(joueur.pseudo == monProfil.pseudo) moi.push(BoiteMap.point(joueur));
            else if(tagAlliance && joueur.alliance && joueur.alliance.toLowerCase() == tagAlliance) allies.push(BoiteMap.point(joueur));
            else autres.push(BoiteMap.point(joueur));
        }
        const series = [{type : "scatter", name : "Autres joueurs", color : "#7cb5ec", data : autres, marker : {radius : 3, symbol : "diamond"}, turboThreshold : 0}];
        if(tagAlliance) series.push({type : "scatter", name : "Mon alliance", color : "#2E9AFE", data : allies, marker : {radius : 3, symbol : "diamond"}, turboThreshold : 0});
        series.push({type : "scatter", name : "Moi", color : "#00FF00", data : moi, marker : {radius : 5, symbol : "diamond"},
            dataLabels : {enabled : true, format : "Moi", style : {color : couleurTexte, textOutline : "none", fontWeight : "bold"}}});
        return series;
    }
    /**
    * Pseudos des membres affichés, par case « x,y » (pour signaler les membres sur la même case).
    *
    * @private
    * @method _membresParCase
    */
    _membresParCase()
    {
        const parCase = new Map();
        for(const m of this._membresAffiches){
            const cle = m.x + "," + m.y;
            if(!parCase.has(cle)) parCase.set(cle, []);
            parCase.get(cle).push(m.pseudo);
        }
        return parCase;
    }
    /**
    * Titre du graphique : en mode alliance, membres affichés et temps cumulé de la chaîne tracée.
    *
    * @private
    * @method _titreGraphique
    */
    _titreGraphique()
    {
        if(this._mode !== "alliance") return "";
        const chaine = this._chaine, tracer = !!(chaine && this._optionsChaine.tracer);
        return `${this._membresAffiches.length} membres affichés sur ${this._membres.length}${tracer ? ` · chaîne : ${Utils.intToTime(chaine.total)} cumulés` : ""}`;
    }
    /**
    * Infobulle d'un point : joueur, grade et voisins de case (mode alliance), terrain, trajet et étape de la chaîne.
    *
    * @private
    * @method _formateurInfobulle
    * @return {Function} formatter Highcharts (this = le point survolé)
    */
    _formateurInfobulle()
    {
        const alliance = this._mode === "alliance", chaine = this._chaine, tracer = !!(chaine && this._optionsChaine.tracer), grades = this._grades;
        const parCase = alliance ? this._membresParCase() : new Map();
        return function(){
            let texte = `<b>${Utils.echapper(this.point.name)}</b>${this.point.alliance ? " (" + Utils.echapper(this.point.alliance) + ")" : ""}<br/>`;
            if(alliance){
                if(Object.keys(grades).length) texte += `Grade : ${Utils.echapper(CarteAlliance.gradeDe(grades, this.point.name))}<br/>`;
                const voisins = (parCase.get(this.y + "," + this.x) || []).filter((p) => p != this.point.name);
                if(voisins.length) texte += `Même case : ${voisins.map(Utils.echapper).join(", ")}<br/>`;
            }
            texte += `Terrain : ${numeral(this.point.terrain).format()} cm²<br/>x : ${this.y}, y : ${this.x}<br/>Temps de trajet : ${Utils.intToTime(monProfil.getTempsParcours(this.y, this.x))}`;
            if(tracer && this.point.rang){
                const k = this.point.rang - 1, vers = chaine.ordre[k + 1];
                texte += `<br/>Chaîne : étape ${k + 1}${vers ? `, envoie à ${Utils.echapper(vers.pseudo)} (${Utils.intToTime(chaine.etapes[k])})` : " (fin)"}`;
            }
            return texte;
        };
    }
    /**
    * Options Highcharts : en mode serveur, carte centrée sur ma fourmilière avec la grille ; en mode alliance, axes libres.
    *
    * @private
    * @method _optionsGraphique
    * @param {Array} series
    * @param {String} couleurTexte
    */
    _optionsGraphique(series, couleurTexte)
    {
        const alliance = this._mode === "alliance";
        return {
            chart : {
                renderTo : "o_mapContent",
                height : "45%",
                backgroundColor : null,
                zoomType : "xy",
                panning : true,
                panKey : "shift"
            },
            title : {text : this._titreGraphique(), style : {color : couleurTexte, fontSize : "13px"}},
            credits : {enabled : false},
            legend : {enabled : true, itemStyle : {color : couleurTexte}, itemHiddenStyle : {color : "#888888"}},
            xAxis : {
                lineColor : "#333333",
                gridLineColor : "#333333",
                gridLineWidth : 0,
                tickInterval : alliance ? undefined : 1,
                minorGridLineColor : "#333333",
                minorTickInterval : alliance ? null : 4,
                labels : {style : {color : couleurTexte}},
                title : {text : alliance ? "y" : null, style : {color : couleurTexte}},
                min : alliance ? null : Math.max(0, monProfil.y - 10),
                max : alliance ? null : monProfil.y + 10 + (monProfil.y - 10 < 10 ? Math.abs(monProfil.y - 10) : 0),
                minPadding : 0.05,
                maxPadding : 0.05
            },
            yAxis : {
                lineColor : "#333333",
                gridLineColor : "#333333",
                labels : {align : "left", x : 0, y : -2, style : {color : couleurTexte}},
                title : {text : alliance ? "x" : null, style : {color : couleurTexte}},
                min : alliance ? null : 0,
                max : alliance ? null : 50
            },
            tooltip : {
                crosshairs : true,
                formatter : this._formateurInfobulle()
            },
            plotOptions : {
                series : {
                    cursor : 'pointer',
                    animation : false,
                    point : {
                        events : {
                            click : function(){
                                Utils.naviguer("/Membre.php?Pseudo=" + encodeURIComponent(this.name), true);
                            }
                        }
                    }
                }
            },
            series : series
        };
    }
}
