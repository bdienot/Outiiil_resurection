/*
 * data/faune.js
 * Faune (cibles de chasse) : stats par espèce, d'après le Bestiaire de Calystène (http://alliancead2.free.fr/Bestiaire.html, 2017).
 * Adapté de Toolzzz (https://github.com/GuiEpi/toolzzz, GPL-3.0, GuiEpi).
 **********************************************************************/

/**
* `slug` = nom du fichier image dans images/faune/, `fdf` = force de frappe (attaque), `vie` = points de vie,
* `diff` = points de difficulté (cumul utilisé par le serveur pour composer la rencontre lors d'une chasse).
*/
const FAUNE = [
    {nom : "Petite araignée", slug : "petite_araignee", fdf : 13, vie : 50, diff : 23.2},
    {nom : "Araignée", slug : "araignee", fdf : 19, vie : 75, diff : 34.3},
    {nom : "Chenille", slug : "chenille", fdf : 30, vie : 100, diff : 49.8},
    {nom : "Criquet", slug : "criquet", fdf : 42, vie : 100, diff : 58.9},
    {nom : "Guêpe", slug : "guepe", fdf : 50, vie : 140, diff : 76.05},
    {nom : "Cigale", slug : "cigale", fdf : 70, vie : 200, diff : 107.55},
    {nom : "Abeille", slug : "abeille", fdf : 115, vie : 220, diff : 144.6},
    {nom : "Dionée", slug : "dionee", fdf : 70, vie : 700, diff : 201.25},
    {nom : "Hanneton", slug : "hanneton", fdf : 140, vie : 450, diff : 228.2},
    {nom : "Scarabée", slug : "scarabee", fdf : 230, vie : 1000, diff : 436},
    {nom : "Mante religieuse", slug : "mante_religieuse", fdf : 1200, vie : 800, diff : 890.7},
    {nom : "Lézard", slug : "lezard", fdf : 700, vie : 5000, diff : 1700.75},
    {nom : "Souris", slug : "souris", fdf : 1400, vie : 5000, diff : 2405.25},
    {nom : "Mulot", slug : "mulot", fdf : 3000, vie : 8000, diff : 4453.6},
    {nom : "Alouette", slug : "alouette", fdf : 10000, vie : 30000, diff : 15745.9},
    {nom : "Rat", slug : "rat", fdf : 50000, vie : 100000, diff : 64282.5},
    {nom : "Tamanoir", slug : "tamanoir", fdf : 1000000, vie : 5000000, diff : 2032789}
];
