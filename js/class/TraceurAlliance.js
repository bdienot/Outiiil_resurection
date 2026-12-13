/*
 * class/TraceurAlliance.js
 * Traceur des alliances : variations de membres et de terrain.
 * Hraesvelg
 **********************************************************************/

/**
* Classe de gestion du traceur des alliances.
*
* Alliances suivies : les 100 premières au terrain, la sienne et celles avec qui elle a un pacte ou une guerre.
*
* @class TraceurAlliance
*/
class TraceurAlliance extends Traceur
{
    constructor(etat = false)
    {
        super("alliances", etat);
    }
    /**
    * Compare deux exports alliances et renvoie les évènements [date, sujet, texte].
    */
    analyser(ancien, nouveau, date)
    {
        const evenements = [], avant = new Map(ancien.map((a) => [a.tag, a])), apres = new Map(nouveau.map((a) => [a.tag, a]));
        const suivis = new Set(), monAlliance = Utils.alliance;
        for(const liste of [ancien, nouveau])
            liste.slice().sort((a, b) => b.totalField - a.totalField).slice(0, TraceurAlliance.NB_SUIVIES).forEach((a) => suivis.add(a.tag));
        if(monAlliance){
            suivis.add(monAlliance);
            for(const alliance of [avant.get(monAlliance), apres.get(monAlliance)]){
                if(!alliance) continue;
                alliance.diplomacy.pacts.forEach((p) => suivis.add(p.tag));
                alliance.diplomacy.wars.forEach((tag) => suivis.add(tag));
            }
        }
        for(const tag of suivis){
            const a = avant.get(tag), n = apres.get(tag), sujet = Traceur.alliance(tag);
            if(!a && !n) continue;
            if(!n){
                evenements.push([date, sujet, `Alliance dissoute (${a.playersCount} membre(s))`]);
                continue;
            }
            if(!a){
                evenements.push([date, sujet, `Nouvelle alliance : ${Utils.echapper(n.name)} (${n.playersCount} membre(s))`]);
                continue;
            }
            if(a.name != n.name)
                evenements.push([date, sujet, `Change de nom : ${Utils.echapper(a.name)} → ${Utils.echapper(n.name)}`]);
            if(a.playersCount != n.playersCount)
                evenements.push([date, sujet, `Membres : ${Traceur.variation(n.playersCount - a.playersCount)} (${a.playersCount} → ${n.playersCount})`]);
            if(a.totalField != n.totalField)
                evenements.push([date, sujet, `Terrain : ${Traceur.variation(n.totalField - a.totalField)} cm² (${numeral(n.totalField).format()})`]);
            // diplomatie
            const guerresAvant = new Set(a.diplomacy.wars), guerresApres = new Set(n.diplomacy.wars);
            for(const cible of guerresApres) if(!guerresAvant.has(cible)) evenements.push([date, sujet, `Déclare la guerre à ${Traceur.alliance(cible)}`]);
            for(const cible of guerresAvant) if(!guerresApres.has(cible)) evenements.push([date, sujet, `Fin de la guerre contre ${Traceur.alliance(cible)}`]);
            const pactesAvant = new Map(a.diplomacy.pacts.map((p) => [p.tag, p])), pactesApres = new Map(n.diplomacy.pacts.map((p) => [p.tag, p]));
            for(const [cible, pacte] of pactesApres) if(!pactesAvant.has(cible)) evenements.push([date, sujet, `Nouveau pacte avec ${Traceur.alliance(cible)} : ${Utils.echapper(pacte.name)}`]);
            for(const [cible, pacte] of pactesAvant) if(!pactesApres.has(cible)) evenements.push([date, sujet, `Fin du pacte avec ${Traceur.alliance(cible)} : ${Utils.echapper(pacte.name)}`]);
        }
        return evenements;
    }
    afficher(id)
    {
        return super.afficher(id, "Tag");
    }
}
TraceurAlliance.NB_SUIVIES = 100;
