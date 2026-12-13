/*
 * class/Production.js
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0).
 **********************************************************************/

/**
* Production de ressources : lecture, délais avant d'avoir assez de ressources, remplissage des entrepôts.
*
* @class Production
*/
class Production
{
    /**
    * Lignes du tableau de l'infobulle du terrain de la boîte d'infos, que le jeu écrit dans un script de la page.
    *
    * @return {jQuery|null} lignes (tr), null si l'infobulle est absente ou illisible
    */
    static lignesInfobulle()
    {
        const script = $("script").toArray().map((s) => s.textContent).find((t) => t.includes("#boite_info_tdc") && t.includes("Total par Jour")),
            contenu = script && script.match(/content:\s*"((?:[^"\\]|\\.)*)"/);
        if(!contenu) return null;
        try{ return Utils.parseHtml(JSON.parse(`"${contenu[1]}"`).replace(/<img\b[^>]*>/gi, "")).find("tr"); }catch(e){ return null; }
    }
    /**
    * Production par jour lue dans l'infobulle du terrain (ligne « Total par Jour »).
    *
    * @return {Object|null} {nourriture, materiaux, retour : null}
    */
    static productionParJour()
    {
        const lignes = Production.lignesInfobulle();
        if(!lignes) return null;
        const ligne = lignes.filter((i, tr) => $(tr).text().includes("Total par Jour")),
            valeur = (i) => parseInt(ligne.find(`td:eq(${i})`).text().replace(/[^\d-]/g, "")) || 0;
        return ligne.length ? {nourriture : valeur(1), materiaux : valeur(2), retour : null} : null;
    }
    /**
    * Production par jour calculée depuis la page Ressources, comme le fait son script dans le navigateur :
    * ouvrières des champs « Récoltes » × rendement, plus la champignonnière, moins la consommation de l'armée
    * et le pillage d'un éventuel maître.
    *
    * @param {String} html page Ressources.php
    * @return {Object|null} {nourriture, materiaux, retour (secondes avant le prochain retour des ouvrières)}
    */
    static productionRessources(html)
    {
        const entier = (t) => parseInt(String(t).replace(/\D/g, "")) || 0,
            variable = (regex) => {
                const m = html.match(regex);
                return m ? parseFloat(m[1]) : null;
            },
            page = Utils.parseHtml(html),
            rendement = variable(/sommeN\s*=\s*sommeN\s*\*\s*([\d.]+)/),
            paragraphe = page.find("#nbNourriture").closest("p").text(),
            consommation = paragraphe.match(/armée consomme\s*(\d[\d\s]*)/),
            champignonniere = paragraphe.match(/(\d[\d\s]*?)\s*avec votre champignonni/i);
        if(!rendement || !page.find("#RecolteNourriture").length) return null;
        const nourriture = entier(page.find("#RecolteNourriture").val()) * rendement,
            materiaux = entier(page.find("#RecolteMateriaux").val()) * rendement,
            champi = champignonniere ? entier(champignonniere[1]) : variable(/var champi\s*=\s*([\d.]+)/) || 0,
            pillage = variable(/var pourcentagePillage\s*=\s*([\d.]+)/) || 0;
        return {
            nourriture : nourriture + champi - (consommation ? entier(consommation[1]) : 0) - Math.floor(pillage * (nourriture + champi) / 100),
            materiaux : materiaux - Math.floor(pillage * materiaux / 100),
            retour : variable(/reste\((\d+),\s*["']retour_ouvrieres/)
        };
    }
    /**
    * Production par jour, lue sur Ressources.php (à jour), sinon dans l'infobulle de la boîte d'infos.
    * Gardée 5 minutes pour l'onglet.
    *
    * @param {Boolean} forcer relire Ressources.php même si la valeur est récente
    * @return {Promise<Object|null>}
    */
    static chargerProduction(forcer = false)
    {
        let memo = null;
        try{ memo = JSON.parse(sessionStorage.getItem(Production.CLE)); }catch(e){}
        if(!forcer && memo && Date.now() - memo.t < 5 * 60 * 1000)
            return Promise.resolve({
                nourriture : memo.nourriture,
                materiaux : memo.materiaux,
                // les ouvrières reviennent toutes les 30 minutes : prochain retour après celui mémorisé
                retour : memo.retourA == null ? null : (((memo.retourA - Date.now()) / 1000) % 1800 + 1800) % 1800
            });
        const repli = () => Production.productionParJour();
        return Promise.resolve($.ajax({url : location.origin + "/Ressources.php"}))
            .then((html) => Production.productionRessources(html) || repli(), repli)
            .then((production) => {
                if(production)
                    try{
                        sessionStorage.setItem(Production.CLE, JSON.stringify({t : Date.now(), nourriture : production.nourriture, materiaux : production.materiaux, retourA : production.retour == null ? null : Date.now() + production.retour * 1000}));
                    }catch(e){}
                return production;
            });
    }
    /**
    * Secondes avant qu'un stock gagne (ou perde) une quantité, au rythme d'une production par jour.
    * Les ouvrières rapportent 1/48 de la production du jour toutes les 30 minutes : avec l'heure
    * du prochain retour, le résultat tombe sur un retour.
    */
    static delaiStock(ecart, production, retour)
    {
        const p = Math.abs(production);
        return retour == null ? ecart / p * 86400 : retour + (Math.ceil(ecart * 48 / p) - 1) * 1800;
    }
    /**
    * Enrichit les infobulles Nourriture / Matériaux de la boîte d'infos : capacité, place libre,
    * production du jour et date à laquelle l'entrepôt sera plein (ou vide).
    */
    static enrichirBulleStocks()
    {
        const $bulle = $(`<div id='o_boiteInfoTooltip' class='ui-tooltip ui-corner-all ui-widget-shadow ui-widget ui-widget-content warning-tooltip' role='tooltip' style='display:none;'><div class='ui-tooltip-content'></div></div>`).appendTo("body");
        const texteRemplissage = ({cle, valeur, max}, production) => {
            const prod = production[cle], signe = prod > 0 ? "+" : (prod < 0 ? "−" : ""),
                ligneProd = `Production : ${signe}${numeral(Math.abs(prod)).format()} / jour`,
                quand = (secondes) => `${moment().add(secondes, "s").format(production.retour == null ? "ddd D MMM à HH[h]mm" : "ddd D MMM à HH[h]mm[m]ss[s]")} (dans ${Utils.intToTime(Math.ceil(secondes))})`;
            if(valeur >= max) return `${ligneProd}<br/><b class="o_alerte">Entrepôt plein</b>`;
            if(prod > 0) return `${ligneProd}<br/><b>Plein le ${quand(Production.delaiStock(max - valeur, prod, production.retour))}</b>`;
            if(prod < 0 && valeur > 0) return `${ligneProd}<br/><b class="o_alerte">Vide le ${quand(Production.delaiStock(valeur, prod, production.retour))}</b>`;
            return ligneProd;
        };
        $(".tooltip_boite_info").each((i, elt) => {
            const $td = $(elt), original = $td.attr("title") || "", pourcent = original.match(/rempli à (\d+)\s*%/);
            if(!pourcent) return;
            const $val = $td.find(".texte_ligne_boite_info");
            if(!$val.length) return;
            const valeur = numeral($val.text().trim()).value() || 0,
                type = /nourriture/i.test(original) ? "Nourriture" : (/mat[ée]riaux/i.test(original) ? "Matériaux" : null),
                niveau = type === "Nourriture" ? monProfil.niveauConstruction[CONSTR.ENTREPOT_NOURRITURE] : (type === "Matériaux" ? monProfil.niveauConstruction[CONSTR.ENTREPOT_MATERIAUX] : undefined);
            let html, remplissage = null;
            if(Number.isInteger(niveau) && niveau >= 0){
                const max = Couts.capaciteEntrepot(niveau);
                remplissage = {cle : type === "Nourriture" ? "nourriture" : "materiaux", valeur, max};
                html = `<b>${type}</b><br/>Actuel : ${numeral(valeur).format()}<br/>Maximum : ${numeral(max).format()} (${Math.round(valeur / max * 1000) / 10} %)<br/><b class="o_libre">Place libre : ${numeral(Math.max(0, max - valeur)).format()}</b>`;
            }else if(parseInt(pourcent[1]) > 0 && valeur > 0){
                // niveau d'entrepôt inconnu : estimation depuis le pourcentage affiché
                const max = Math.round(valeur / (parseInt(pourcent[1]) / 100));
                html = `<b>${type || "Stock"}</b><br/>Actuel : ${numeral(valeur).format()}<br/>Maximum ≈ ${numeral(max).format()} (${pourcent[1]} %)<br/><b class="o_libre">Place libre ≈ ${numeral(Math.max(0, max - valeur)).format()}</b>`;
            }else
                html = `<b>${type || "Stock"}</b><br/>Actuel : ${numeral(valeur).format()}`;
            // vider le title neutralise l'infobulle du jeu, qui lit cet attribut
            $td.attr("title", "");
            const placer = () => {
                const offset = $td.offset();
                $bulle.css({top : offset.top + $td.outerHeight() / 2 - $bulle.outerHeight() / 2, left : offset.left + $td.outerWidth() + 10});
            };
            $td.on("mouseenter.outiiilStock", () => {
                $bulle.data("o_survol", elt).find(".ui-tooltip-content").html(html + (remplissage ? `<br/><span class='o_infoRemplissage'><em>Production : calcul…</em></span>` : ""));
                $bulle.show();
                placer();
                if(!remplissage) return;
                Production.chargerProduction().then((production) => {
                    // la souris a pu quitter le stock entre-temps
                    if(!production || $bulle.data("o_survol") !== elt || !$bulle.is(":visible")) return;
                    $bulle.find(".o_infoRemplissage").html(texteRemplissage(remplissage, production));
                    placer();
                }, () => $bulle.find(".o_infoRemplissage").html("<em>Production indisponible</em>"));
            }).on("mouseleave.outiiilStock", () => {
                $bulle.removeData("o_survol").hide();
            });
        });
    }
    /**
    * Sous le coût des constructions et recherches trop chères, indique dans combien de temps les ressources
    * suffiront au rythme de production actuel (le Compte+ l'affiche déjà).
    */
    static delaiRessources()
    {
        if(Utils.comptePlus || !$(".ligneAmelioration .cout_amelioration").length) return;
        Production.chargerProduction().then((production) => {
            if(production) Production._afficherDelais(production);
        }, () => {});
    }
    /**
    * @private
    */
    static _afficherDelais(production)
    {
        const stock = (icone) => numeral($(`#tableau_boite_info .${icone}`).siblings(".texte_ligne_boite_info").text()).value(),
            ressources = {
                nourriture : {stock : stock("icone_nourriture_boite_info"), niveau : monProfil.niveauConstruction[CONSTR.ENTREPOT_NOURRITURE]},
                materiaux : {stock : stock("icone_materiaux_boite_info"), niveau : monProfil.niveauConstruction[CONSTR.ENTREPOT_MATERIAUX]}
            },
            retour = production.retour,
            retours = (ecoule) => ecoule < retour ? 0 : 1 + Math.floor((ecoule - retour) / 1800),
            // au Laboratoire, les icônes du jeu sont décalées dans leur cellule : le bloc s'aligne sur la première
            aligner = (cellule) => {
                const bloc = cellule.find(".o_delaiRessources"), icone = cellule.find("table img").first();
                if(icone.length) bloc.css("margin-left", Math.max(0, icone.offset().left - bloc.offset().left));
                return bloc;
            };
        $(".ligneAmelioration .cout_amelioration").each((i, elt) => {
            // un prérequis manque : les ressources ne suffiront pas à la lancer
            if($(elt).closest(".ligneAmelioration").find(".verificationNonOK").length) return;
            let secondes = 0, message = "";
            const manques = [];
            for(const nom in ressources){
                const cout = numeral($(elt).find(`.${nom}`).text()).value(), r = ressources[nom];
                if(!cout || r.stock == null || cout <= r.stock) continue;
                if(Number.isInteger(r.niveau) && r.niveau >= 0 && cout > Couts.capaciteEntrepot(r.niveau))
                    message = `Entrepôt de ${nom === "nourriture" ? "nourriture" : "matériaux"} trop petit`;
                else if(production[nom] <= 0)
                    message = message || "Jamais au rythme de production actuel";
                else{
                    const attente = Production.delaiStock(cout - r.stock, production[nom], retour);
                    manques.push({nom, cout, stock : r.stock, prod : production[nom], attente});
                    secondes = Math.max(secondes, attente);
                }
            }
            if(message){
                $(elt).find("table").first().append(`<tr><td colspan='2'><div class='o_delaiRessources o_delaiBloque reduce'>${message}</div></td></tr>`);
                aligner($(elt));
                return;
            }
            if(!secondes) return;
            const id = `o_delaiRessources${i}`,
                jauges = manques.map((m) => `<tr class='${m.attente == secondes ? "gras" : ""}'><td>${m.nom === "nourriture" ? IMG_POMME : IMG_MAT}</td><td><div class='o_delaiJauge'><div class='o_delaiJauge${m.nom === "nourriture" ? "Nourriture" : "Materiaux"}'></div></div></td><td class='o_delaiPct right'></td></tr>`).join("");
            $(elt).find("table").first().append(`<tr><td colspan='2'><div class='o_delaiRessources reduce' title='Estimation selon la production actuelle, qui varie avec le terrain et l’armée'>
                <table>${jauges}</table>
                <div><img src='images/icone/horloge.png' alt='Délai :' class='o_vAlign'/> <span id='${id}'></span></div>
                <div class='o_delaiDate'>${Utils.roundMinute(secondes).format("D MMM HH[h]mm")}</div>
            </div></td></tr>`);
            const debut = Date.now(), bloc = aligner($(elt));
            // les jauges se remplissent au rythme de la production
            const remplir = () => {
                const ecoule = (Date.now() - debut) / 1000;
                bloc.find("tr").each((j, tr) => {
                    const m = manques[j];
                    if(!m) return;
                    const recolte = retour == null ? m.prod * ecoule / 86400 : m.prod * retours(ecoule) / 48,
                        pct = Math.min(100, (m.stock + recolte) / m.cout * 100);
                    $(tr).find(".o_delaiJauge div").css("width", `${pct}%`);
                    $(tr).find(".o_delaiPct").text(`${Math.floor(pct)} %`);
                });
            };
            remplir();
            Utils.compteARebours(Math.ceil(secondes), id, {
                format : (reste) => Utils.intToTime(reste > 3600 ? Math.ceil(reste / 60) * 60 : reste),
                chaqueSeconde : remplir,
                aZero : () => bloc.addClass("o_delaiPret").html("✔ Ressources disponibles")
            });
        });
    }
}
Production.CLE = "outiiil_production";
