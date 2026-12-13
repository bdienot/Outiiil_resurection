/*
 * class/TraceurJoueur.js
 * Traceur des joueurs : variations de terrain, d'alliance et de pseudo.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de gestion du traceur des joueurs.
*
* Joueurs suivis : les nbPage * 100 premiers du classement au terrain et les membres de son alliance.
*
* @class TraceurJoueur
*/
class TraceurJoueur extends Traceur
{
    constructor(etat = false, nbPage = 1)
    {
        super("players", etat);
        /**
        * nombre de centaines de joueurs suivis
        */
        this._nbPage = Math.max(1, parseInt(nbPage) || 1);
    }
    get nbPage() { return this._nbPage; }
    set nbPage(newNbPage) { this._nbPage = newNbPage; }
    /**
    * Compare deux exports joueurs et renvoie les évènements [date, sujet, texte].
    */
    analyser(ancien, nouveau, date)
    {
        const evenements = [], avant = new Map(ancien.map((j) => [j.id, j])), apres = new Map(nouveau.map((j) => [j.id, j]));
        const nbSuivis = this._nbPage * 100, monAlliance = (Utils.alliance || "").toLowerCase();
        // joueurs suivis : les premiers au terrain (avant ou après) et les membres de mon alliance
        const suivis = new Set();
        for(const liste of [ancien, nouveau]){
            liste.slice().sort((a, b) => b.field - a.field).slice(0, nbSuivis).forEach((j) => suivis.add(j.id));
            if(monAlliance) liste.filter((j) => (j.alliance || "").toLowerCase() == monAlliance).forEach((j) => suivis.add(j.id));
        }
        const sujet = (j) => Traceur.joueur(j.pseudo) + (j.alliance ? " (" + Traceur.alliance(j.alliance) + ")" : "");
        for(const id of suivis){
            const a = avant.get(id), n = apres.get(id);
            if(!n){
                evenements.push([date, sujet(a), `A quitté le serveur (terrain : ${numeral(a.field).format()} cm²)`]);
                continue;
            }
            if(!a){
                evenements.push([date, sujet(n), `Nouveau joueur (terrain : ${numeral(n.field).format()} cm²)`]);
                continue;
            }
            if(a.pseudo != n.pseudo)
                evenements.push([date, sujet(n), `Change de pseudo (anciennement ${Utils.echapper(a.pseudo)})`]);
            if((a.alliance || "") != (n.alliance || "")){
                if(a.alliance && n.alliance)
                    evenements.push([date, sujet(n), `Quitte ${Traceur.alliance(a.alliance)} pour ${Traceur.alliance(n.alliance)}`]);
                else if(a.alliance)
                    evenements.push([date, sujet(n), `Quitte ${Traceur.alliance(a.alliance)}`]);
                else
                    evenements.push([date, sujet(n), `Rejoint ${Traceur.alliance(n.alliance)}`]);
            }
            if(a.field != n.field)
                evenements.push([date, sujet(n), `Terrain : ${Traceur.variation(n.field - a.field)} cm² (${numeral(a.field).format()} → ${numeral(n.field).format()})`]);
            if(a.buildingScore != n.buildingScore)
                evenements.push([date, sujet(n), `Fourmilière : ${Traceur.variation(n.buildingScore - a.buildingScore)} (${numeral(n.buildingScore).format()})`]);
            if(a.technologyScore != n.technologyScore)
                evenements.push([date, sujet(n), `Technologie : ${Traceur.variation(n.technologyScore - a.technologyScore)} (${numeral(n.technologyScore).format()})`]);
            if(a.onHoliday != n.onHoliday)
                evenements.push([date, sujet(n), n.onHoliday ? "Passe en vacances" : "Sort de vacances"]);
            if(a.isBanned != n.isBanned)
                evenements.push([date, sujet(n), n.isBanned ? "Banni" : "N'est plus banni"]);
            if(a.masterPlayerId != n.masterPlayerId){
                const colonisateur = n.masterPlayerId ? apres.get(n.masterPlayerId) : null;
                evenements.push([date, sujet(n), n.masterPlayerId ? `Colonisé par ${colonisateur ? Traceur.joueur(colonisateur.pseudo) : "un joueur inconnu"}` : "N'est plus colonisé"]);
            }
        }
        return evenements;
    }
    afficher(id)
    {
        return super.afficher(id, "Pseudo");
    }
}
