/*
 * class/Traceur.js
 * Base commune des traceurs : suivi des joueurs et des alliances à partir des exports de l'API.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de gestion de traceur.
*
* Le traceur compare deux exports successifs de l'API publique de Fourmizzz (publiés chaque heure)
* et enregistre localement (IndexedDB) les évènements détectés. Aucun serveur tiers n'est utilisé.
*
* @class Traceur
*/
class Traceur
{
    constructor(type, etat)
    {
        /**
        * "players" ou "alliances"
        */
        this._type = type;
        this._etat = etat;
    }
    get etat() { return this._etat; }
    set etat(newEtat) { this._etat = newEtat; }
    /**
    * Active le traceur : à chaque nouvelle version téléchargée, les différences sont analysées.
    * La vérification est relancée régulièrement tant que la page reste ouverte.
    */
    tracer()
    {
        if(this._etat){
            ApiFourmizzz.surNouvelleVersion(this._type, (ancien, nouveau, version, ancienneVersion) => {
                // pas de comparaison possible au premier relevé ou si le cache est trop ancien (plus de 2 jours)
                if(!ancien || !ancienneVersion || ApiFourmizzz.dateVersion(version).diff(ApiFourmizzz.dateVersion(ancienneVersion), "hours") > 48)
                    return;
                const evenements = this.analyser(ancien, nouveau, ApiFourmizzz.dateVersion(version).format("YYYY-MM-DD HH:mm"));
                return this.enregistrer(evenements).then(() => {
                    if(evenements.length) $.toast({...TOAST_INFO, text : `Traceur ${this._type === "players" ? "joueur" : "alliance"} : ${evenements.length} évènement(s) détecté(s).`});
                });
            });
            // simple vérification : le fichier en cache n'est relu que si une nouvelle version est publiée
            const verifier = () => {
                ApiFourmizzz.verifier(this._type).catch((erreur) => console.warn("Outiiil : traceur, API indisponible.", erreur));
            };
            verifier();
            setInterval(verifier, ApiFourmizzz.DELAI_VERIFICATION + 1000);
        }
        return this;
    }
    /**
    * À redéfinir : renvoie une liste d'évènements [date, sujet, texte].
    */
    analyser(ancien, nouveau, date)
    {
        return [];
    }
    /**
    * Ajoute des évènements au journal local (limité aux plus récents).
    */
    async enregistrer(evenements)
    {
        if(!evenements.length) return;
        await ApiFourmizzz.ajouterALaListe("evenements", this._type, evenements, Traceur.TAILLE_JOURNAL);
    }
    getEvenements()
    {
        return ApiFourmizzz.lire("evenements", this._type).then((journal) => journal || []);
    }
    /**
    * Affiche le journal des évènements dans un tableau.
    */
    afficher(id, titreSujet)
    {
        const idTableau = "o_infosTraceur" + (this._type === "players" ? "Joueur" : "Alliance");
        $(id).append(`<p class='small left' id='${idTableau}_etat'></p><table id='${idTableau}'><thead><tr><th>Date</th><th>${titreSujet}</th><th>Evènement</th></tr></thead></table>`);
        $("#" + idTableau).DataTable({
            bInfo : false,
            bAutoWidth : false,
            dom : "Bfrtip",
            buttons : ["copyHtml5", "csvHtml5", "excelHtml5"],
            order : [[0, "desc"]],
            pageLength: 25,
            responsive : true,
            language : {
                zeroRecords : "Aucune information trouvée",
                infoEmpty : "Aucun enregistrement",
                infoFiltered : "(Filtré par _MAX_ enregistrements)",
                search : "Rechercher : ",
                paginate : {
                    previous : "Préc.",
                    next : "Suiv."
                }
            },
            rowCallback : (row, data, index) => {
                $(row).css("background-color", index % 2 == 0 ? "inherit" : "var(--o-couleur2)");
            }
        });
        const parametre = this._type === "players" ? "etatTraceurJoueur" : "etatTraceurAlliance";
        ApiFourmizzz.versionEnCache(this._type).catch(() => null).then((version) => {
            $(`#${idTableau}_etat`).html(`<em>${monProfil.parametre[parametre].valeur ? "Traceur actif" : "Traceur inactif (activable dans les paramètres)"} - dernier export de l'API : ${version ? ApiFourmizzz.dateVersion(version).format("DD/MM/YYYY HH:mm") : "aucun"}.</em>`);
        });
        this.getEvenements().catch(() => []).then((journal) => {
            const rows = journal.map((evt) => $(`<tr><td>${evt[0]}</td><td>${this.parse(evt[1])}</td><td>${this.parse(evt[2])}</td></tr>`)[0]);
            $("#" + idTableau).DataTable().clear().rows.add(rows).draw();
        });
        return this;
    }
    /**
    * Balises [p]pseudo[/p] et [t]tag[/t] (texte déjà échappé) transformées en liens.
    */
    parse(texte)
    {
        return this.parseAlliance(this.parseJoueur(texte));
    }
    parseJoueur(texte)
    {
        // le nom est échappé pour le HTML : on le décode avant de l'encoder pour l'URL
        return texte.replace(/\[p\](.*?)\[\/p\]/g, (balise, pseudo) => `<a href='Membre.php?Pseudo=${Utils.echapper(encodeURIComponent(Utils.texteDe(pseudo)))}'>${pseudo}</a>`);
    }
    parseAlliance(texte)
    {
        return texte.replace(/\[t\](.*?)\[\/t\]/g, (balise, tag) => `<a href='classementAlliance.php?alliance=${Utils.echapper(encodeURIComponent(Utils.texteDe(tag)))}'>${tag}</a>`);
    }
    static joueur(pseudo)
    {
        return `[p]${Utils.echapper(pseudo)}[/p]`;
    }
    static alliance(tag)
    {
        return `[t]${Utils.echapper(tag)}[/t]`;
    }
    static variation(diff)
    {
        return (diff > 0 ? "+" : "") + numeral(diff).format();
    }
}
Traceur.TAILLE_JOURNAL = 5000;
