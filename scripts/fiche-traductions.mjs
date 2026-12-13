// Génère src/i18n/A_VALIDER.md (fiche de relecture dioula / baoulé) : node scripts/fiche-traductions.mjs src/i18n > src/i18n/A_VALIDER.md
import fs from 'fs';
const dir = process.argv[2];
const load = (f) => { const src = fs.readFileSync(`${dir}/${f}`, 'utf8').replace('export default', 'return'); return new Function(src)(); };
const fr = load('fr.js'), dyu = load('dyu.js').strings, bci = load('bci.js').strings;
const esc = (s) => (s ?? '').replace(/\|/g, '\\|').replace(/\n/g, '<br>');
let md = `# Traductions à valider (dioula, baoulé)

Les textes dioula et baoulé de LanfiaLink Commerce et LanfiaLink Terrain sont des **propositions non relues**.
Dans l'app, ces langues portent la mention « À valider » ; tout texte non traduit s'affiche en français.

**Pour le locuteur** : pour chaque ligne, corriger la proposition ou en écrire une (colonne vide = pas encore traduit).
Garder tels quels les éléments entre accolades ({amount}, {id}…) : ils sont remplacés par des montants, numéros, noms.
Les textes doivent rester courts (boutons, onglets).

**Pour le développeur** : reporter les corrections dans \`src/i18n/dyu.js\` et \`src/i18n/bci.js\` (fichiers identiques dans
BoutiqueApp et VendeurApp), puis passer \`status: 'valide'\` quand une langue est entièrement relue : la mention
« À valider » disparaît. Régénérer cette fiche : \`node scripts/fiche-traductions.mjs src/i18n > src/i18n/A_VALIDER.md\`.

La lecture vocale reste en français (aucune voix dioula/baoulé sur les téléphones) ; piste suivante : enregistrer
les messages \`speak.*\` par un locuteur et les jouer comme fichiers audio.

${Object.keys(fr).length} textes ; proposés : dioula ${Object.keys(dyu).length}, baoulé ${Object.keys(bci).length}.

| Clé | Français | Dioula (proposition) | Baoulé (proposition) |
|---|---|---|---|
`;
for (const k of Object.keys(fr)) md += `| \`${k}\` | ${esc(fr[k])} | ${esc(dyu[k])} | ${esc(bci[k])} |\n`;
process.stdout.write(md);
