// Les habitants et les objets de la commune, dessinés à la main en SVG.
// Style : le « souwère », la peinture sous verre sénégalaise. Un trait indigo, des aplats francs, des tissus à motifs.
const T = '#2a2360'; // le trait
const C = { soleil: '#ffc845', mangue: '#f58b3c', bissap: '#c62f66', rose: '#f7a8bd', feuille: '#1c9270', menthe: '#8fd9bd', ciel: '#7cc8ec', azur: '#2f7fc9', indigo: '#43399a', lilas: '#b9aef0', blanc: '#fffdf8', terre: '#d9854a', sable: '#f6d9a2', bois: '#8a5236' };
const PEAUX = [['#7a4630', '#5f3322'], ['#8f573a', '#73422b'], ['#5f3626', '#482619']];

// Les tissus. Posés une seule fois dans la page, ils servent à tous les dessins.
const tissu = (id, n, fond, dedans) => `<pattern id="${id}" width="${n}" height="${n}" patternUnits="userSpaceOnUse"><rect width="${n}" height="${n}" fill="${fond}"/>${dedans}</pattern>`;
export const TISSUS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
${tissu('wax', 34, C.bissap, `<circle cx="17" cy="17" r="9" fill="${C.soleil}"/><circle cx="17" cy="17" r="4" fill="${C.bissap}"/><g fill="${C.rose}"><circle cx="0" cy="0" r="5"/><circle cx="34" cy="0" r="5"/><circle cx="0" cy="34" r="5"/><circle cx="34" cy="34" r="5"/></g>`)}
${tissu('losange', 26, C.soleil, `<path d="M13 2L24 13 13 24 2 13Z" fill="${C.mangue}"/><path d="M13 8l5 5-5 5-5-5Z" fill="${C.blanc}"/>`)}
${tissu('raie', 18, C.feuille, `<path d="M0 4H18" stroke="${C.menthe}" stroke-width="3"/><path d="M0 13l4.500-4 4.500 4 4.500-4 4.500 4" fill="none" stroke="${C.soleil}" stroke-width="2"/>`)}
${tissu('thioup', 40, C.azur, `<g fill="none" stroke="#bfe6fa" stroke-width="2.500"><circle cx="20" cy="20" r="11" stroke-dasharray="3 4"/><circle cx="20" cy="20" r="4"/><path d="M0 0l7 7M40 0l-7 7M0 40l7-7M40 40l-7-7"/></g>`)}
${tissu('feuilles', 30, C.indigo, `<path d="M15 4c8 6 8 14 0 22-8-8-8-16 0-22Z" fill="${C.ciel}"/><path d="M15 7v17" stroke="${C.indigo}" stroke-width="2"/><circle cx="0" cy="15" r="3" fill="${C.soleil}"/><circle cx="30" cy="15" r="3" fill="${C.soleil}"/>`)}
${tissu('brode', 22, C.blanc, `<path d="M11 5v12M5 11h12" stroke="${C.ciel}" stroke-width="2"/>`)}
</defs></svg>`;

const trait = (d, plus = '') => `<path d="${d}" fill="none" stroke="${T}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${plus}/>`;
const forme = (d, fond, plus = '') => `<path d="${d}" fill="${fond}" stroke="${T}" stroke-width="4" stroke-linejoin="round" ${plus}/>`;
const membre = (d, fond, l = 40) => `<path d="${d}" fill="none" stroke="${T}" stroke-width="${l + 8}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${fond}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round"/>`;
const main = (x, y, p, angle = 0) => `<g transform="translate(${x} ${y}) rotate(${angle})">${forme('M-13 8C-17-8-8-17 4-16 16-15 19-3 15 8 11 18-9 19-13 8Z', PEAUX[p][0])}${trait('M4-5h10M4 2h11', 'stroke-width="2.500"')}</g>`;

/** Un visage de 84 × 104, centré sur (0, 0). Le regard suit « r ». */
function visage(p, { r = 3, bouche = 'sourire', age = false, oreilles = true } = {}) {
  const [peau, ombre] = PEAUX[p];
  const oeil = (x) => `<g class="oeil" style="transform-origin:${x}px -4px"><path d="M${x - 11}-3Q${x}-14 ${x + 11}-3 ${x} 5 ${x - 11}-3Z" fill="#fff" stroke="${T}" stroke-width="2.500" stroke-linejoin="round"/><circle cx="${x + r * 0.8}" cy="-4.500" r="4.600" fill="${T}"/></g>`;
  const levres = { sourire: `<path d="M-13 25Q2 39 18 24 10 28 3 26-5 28-13 25Z" fill="#a33b4c"/>${trait('M-15 24Q2 37 20 23', 'stroke-width="2.500"')}`, parle: `<path class="parle" d="M-9 26Q3 18 15 26 13 39 3 39-7 39-9 26Z" fill="#7a1f35" stroke="${T}" stroke-width="2.500"/><path d="M-5 27Q3 23 11 27Z" fill="#fff"/>`, calme: `<path d="M-11 27Q-3 22 3 25 9 22 16 27 3 35-11 27Z" fill="#a33b4c" stroke="${T}" stroke-width="2"/>` }[bouche];
  return `${oreilles ? `<ellipse cx="-41" cy="2" rx="8" ry="12" fill="${ombre}" stroke="${T}" stroke-width="4"/><ellipse cx="41" cy="2" rx="8" ry="12" fill="${peau}" stroke="${T}" stroke-width="4"/>` : ''}
    ${forme('M-41-14C-44-58 44-58 41-14 41 24 24 52 0 53-24 52-41 24-41-14Z', peau)}<path d="M-39-12C-40 24-24 50-2 51-20 40-28 16-27-14Z" fill="${ombre}" opacity=".55"/>
    ${oeil(-15 + r)}${oeil(16 + r)}${trait(`M${-26 + r}-19q10-7 20-2M${7 + r}-21q11-5 20 2`, `stroke-width="3.500"${age ? ' style="stroke:#f4efe6"' : ''}`)}${trait(`M${r}-2q8 15-6 16`, 'stroke-width="2.500"')}${levres}
    ${age ? `<path d="M-38 10C-36 40-20 62 1 63 22 62 37 40 39 10 34 26 26 33 21 20 12 14-10 14-17 20-24 34-34 26-38 10ZM-12 27Q3 19 17 27 12 39 3 39-6 39-12 27Z" fill="#f4efe6" fill-rule="evenodd" stroke="${T}" stroke-width="3" stroke-linejoin="round"/>` : ''}`;
}
const tete = (x, y, p, o, dessus = '', dessous = '') => `<g transform="translate(${x} ${y + 9})"><g class="tete">${dessous}${visage(p, o)}${dessus}</g></g>`;
const cou = (x, y, p) => `<path d="M${x - 18} ${y}v42q18 14 36 0v-42Z" fill="${PEAUX[p][1]}" stroke="${T}" stroke-width="4"/>`;
const ondes = (x, y, a = 0, c = T) => `<g class="ondes" transform="translate(${x} ${y}) rotate(${a})" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"><path d="M0-10q8 10 0 20"/><path d="M12-19q15 19 0 38"/><path d="M24-28q22 28 0 56"/></g>`;

const bonnet = `${forme('M-42-22C-44-66-34-78 0-78S44-66 42-22Q0-36-42-22Z', C.blanc)}${trait('M-42-37Q0-51 42-37', `stroke-width="3" style="stroke:${C.azur}"`)}<path d="M-34-46l8-12 8 10 9-13 9 12 9-12 9 13 8-10 8 12" fill="none" stroke="${C.mangue}" stroke-width="3" stroke-linejoin="round"/>`;
const foulard = (t) => `${forme('M-46-14C-62-52-40-92 4-92S64-54 46-14Q34-38 0-38T-46-14Z', t)}${forme('M22-78C30-112 74-112 70-84 92-84 84-52 50-58 38-58 24-64 22-78Z', t)}${trait('M-44-34Q-8-60 44-74M-34-58Q-6-78 26-82M34-74q10 0 16 12')}`;
const boucles = `<g fill="${C.soleil}" stroke="${T}" stroke-width="3"><circle cx="-43" cy="22" r="7"/><circle cx="43" cy="22" r="7"/></g>`;
const chapeau = `${forme('M-84-26C-44-46 44-46 84-26 60-8 36-18 0-18S-60-8-84-26Z', C.sable)}${forme('M-50-34C-34-54-12-72-6-96Q0-104 6-96C12-72 34-54 50-34 24-42-24-42-50-34Z', C.terre)}${trait('M-30-50Q0-58 30-50M-17-66Q0-72 17-66M-66-27l16-4M50-31l16 4', 'stroke-width="3"')}<circle cy="-101" r="7" fill="${C.bissap}" stroke="${T}" stroke-width="3"/>`;

const simple = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-11" y="-32" width="22" height="64" rx="8" fill="${C.soleil}" stroke="${T}" stroke-width="4"/><rect x="-5" y="-24" width="10" height="17" rx="2" fill="${C.menthe}"/><path d="M-4 3h.1M4 3h.1M-4 11h.1M4 11h.1M-4 19h.1M4 19h.1" stroke="${T}" stroke-width="4" stroke-linecap="round"/></g>`;

const GENS = {
  // Le chef de village, au téléphone.
  chef: `${cou(150, 150, 0)}${forme('M22 344C26 252 62 206 118 190Q150 214 182 190C240 206 274 252 280 344Z', 'url(#thioup)')}
    ${forme('M116 190Q150 218 184 190L176 268Q150 300 126 268Z', C.blanc)}${trait('M150 212v58M138 226l12 8 12-8M138 244l12 8 12-8', `stroke-width="3" style="stroke:${C.mangue}"`)}
    ${trait('M62 258q-6 40 0 86')}${tete(150, 112, 0, { age: true, r: -3 }, bonnet)}
    <g class="bras">${membre('M246 296Q274 250 222 198', 'url(#thioup)', 48)}${membre('M216 186L208 152', PEAUX[0][0], 20)}${simple(199, 116, 14)}${main(206, 126, 0, -12)}</g>${ondes(238, 92, -14)}`,
  // Une habitante enregistre un vocal WhatsApp.
  vocal: `${cou(146, 152, 1)}${forme('M28 344C28 248 66 208 112 194Q146 222 182 194C236 208 268 254 272 344Z', 'url(#wax)')}
    ${trait('M112 194Q146 226 182 194', `stroke-width="12" style="stroke:${C.soleil}"`)}${trait('M108 200Q146 240 188 200')}
    ${tete(146, 114, 1, { bouche: 'parle', r: 5 }, foulard('url(#losange)') + boucles)}
    <g class="bras">${membre('M74 300Q82 336 150 306', 'url(#wax)', 46)}${membre('M152 304L206 252', PEAUX[1][0], 22)}<g transform="translate(222 218) rotate(24)"><rect x="-20" y="-40" width="40" height="76" rx="9" fill="${T}" stroke="${T}" stroke-width="4"/><rect x="-15" y="-33" width="30" height="62" rx="4" fill="${C.menthe}"/><path class="voix-trait" d="M-9-4v8M-3-10v20M3-6v12M9-12v24" stroke="${C.feuille}" stroke-width="4" stroke-linecap="round"/></g>${main(214, 244, 1, 20)}</g>${ondes(238, 142, -28, C.feuille)}`,
  // Un éleveur peul, son bâton et son chapeau.
  berger: `${trait('M44 344L92 96', `style="stroke-width:13"`)}${trait('M44 344L92 96', `style="stroke:${C.bois};stroke-width:6"`)}${cou(158, 152, 2)}${forme('M54 344C50 250 82 206 126 192Q158 214 192 192C242 208 262 252 266 344Z', 'url(#raie)')}
    ${forme('M124 192L158 250 194 192Q158 214 124 192Z', PEAUX[2][1])}${trait('M126 196L158 252 192 196', `stroke-width="7" style="stroke:${C.soleil}"`)}
    ${tete(158, 120, 2, { r: -4 }, chapeau)}<g class="bras">${membre('M96 296Q50 290 64 238', 'url(#raie)', 42)}${main(68, 218, 2, -60)}</g>`,
  // L'agent de la Mairie, à son poste.
  agent: `${cou(150, 148, 1)}${forme('M40 344C40 256 74 212 118 196Q150 216 182 196C228 212 260 256 260 344Z', C.mangue)}${forme('M118 196L150 246 182 196 196 206 158 300H142L104 206Z', C.blanc)}${trait('M150 246v96')}
    ${tete(150, 108, 1, { r: 0 }, `${forme('M-43-8C-52-70-30-82 0-82S54-70 43-8C38-34 22-42 4-46-14-40-36-32-43-8Z', '#2b1a33')}${trait('M-24-74q-8 14-12 32M0-80v30M22-75q8 12 12 30', 'stroke-width="2.500" style="stroke:#6a4a78"')}${trait('M-44 2C-54-92 54-92 44 2', `stroke-width="6" style="stroke:${C.feuille}"`)}<rect x="-53" y="-10" width="17" height="30" rx="8" fill="${C.feuille}" stroke="${T}" stroke-width="4"/><rect x="36" y="-10" width="17" height="30" rx="8" fill="${C.feuille}" stroke="${T}" stroke-width="4"/>${trait('M-44 20Q-40 44-16 40')}`, `<circle cy="-84" r="27" fill="#2b1a33" stroke="${T}" stroke-width="4"/>`)}
    ${membre('M62 318Q84 344 120 330', C.mangue, 38)}<g transform="translate(150 290)">${forme('M-74 54L-62-16Q-60-22-54-22H54Q60-22 62-16L74 54Z', C.lilas)}<circle cy="14" r="10" fill="${C.blanc}" stroke="${T}" stroke-width="4"/></g>`,
  // Le réparateur du réseau d'eau.
  repare: `${cou(150, 150, 0)}${forme('M34 344C38 252 70 210 116 194Q150 216 184 194C234 210 264 254 268 344Z', C.soleil)}${forme('M92 344V252H208V344Z', C.azur)}${trait('M100 252L108 200M200 252L194 200', `stroke-width="16"`)}${trait('M100 252L108 200M200 252L194 200', `style="stroke:${C.azur};stroke-width:9"`)}<rect x="124" y="276" width="52" height="38" rx="6" fill="${C.ciel}" stroke="${T}" stroke-width="4"/>
    ${tete(150, 112, 0, { r: 4 }, `${forme('M-46-18C-48-64-30-82 2-82S50-62 46-18Z', C.bissap)}${forme('M-52-18Q0-34 66-14 62-4 48-8 0-22-46-8-54-10-52-18Z', C.bissap)}${trait('M2-82v54', 'stroke-width="3"')}`)}
    <g class="bras">${membre('M236 306Q288 268 252 214', C.soleil, 44)}<g transform="translate(246 168) rotate(12)">${forme('M-9 48V-12C-28-20-28-48-12-58V-34H12V-58C28-48 28-20 9-12V48Z', '#d8e3ee')}</g>${main(250, 202, 0, -10)}</g>`,
  // Une mère et son bébé au dos.
  mere: `<g transform="translate(232 202) scale(.52 .46)">${visage(1, { r: -2 })}${forme('M-44-8C-50-66 50-66 44-8Q0-34-44-8Z', C.menthe)}</g>${cou(134, 150, 2)}${forme('M22 344C22 252 56 208 102 194Q134 218 168 194C214 208 246 250 250 344Z', 'url(#feuilles)')}
    ${forme('M190 232C230 214 278 238 276 344H180C196 300 200 266 190 232Z', C.soleil)}${trait('M206 250q40-6 62 24M198 286q46-8 76 14M194 322q44-4 80 8', `stroke-width="5" style="stroke:${C.mangue}"`)}${forme('M60 226Q130 280 202 238L198 262Q126 306 46 252Z', C.soleil)}
    ${tete(134, 112, 2, { r: -4 }, foulard('url(#raie)') + boucles)}${membre('M54 310Q72 340 128 300', 'url(#feuilles)', 40)}${main(140, 290, 2, 20)}`,
  // Une élève et son ardoise.
  eleve: `${cou(150, 168, 0)}${forme('M54 344C54 268 82 226 120 212Q150 230 180 212C218 226 246 268 246 344Z', C.ciel)}${forme('M120 212L150 246 180 212 196 224 158 268H142L104 224Z', C.blanc)}
    ${tete(150, 126, 0, { r: 2 }, `${forme('M-42-12C-48-62-28-72 0-72S48-62 42-12C34-38 16-44 0-44S-34-38-42-12Z', '#2b1a33')}${trait('M-20-68l-8 26M0-71v27M20-68l8 26', 'stroke-width="2.500" style="stroke:#6a4a78"')}`, `<g fill="#2b1a33" stroke="${T}" stroke-width="4"><circle cx="-44" cy="-50" r="20"/><circle cx="44" cy="-50" r="20"/></g><g fill="${C.bissap}" stroke="${T}" stroke-width="3"><circle cx="-34" cy="-40" r="7"/><circle cx="34" cy="-40" r="7"/></g>`)}
    <g transform="translate(150 306) rotate(-4)"><rect x="-66" y="-40" width="132" height="92" rx="8" fill="${C.bois}" stroke="${T}" stroke-width="4"/><rect x="-54" y="-29" width="108" height="76" rx="3" fill="#254b46"/><path d="M-36 2q10-24 20 0t20 0 20 0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>${main(84, 306, 0, -80)}${main(218, 300, 0, 80)}`,
};

// Les objets du quotidien, dans un carré de 64 : un par besoin.
const p = (d, fond, l = 3) => `<path d="${d}" fill="${fond}" stroke="${T}" stroke-width="${l}" stroke-linejoin="round" stroke-linecap="round"/>`;
const OBJETS = {
  eau: `${p('M10 8H24V56H10Z', '#c9d4e6')}${p('M24 15H40Q52 15 52 27V31H40V27H24Z', C.azur)}${p('M27 15V8M20 7H35', 'none', 4)}<path class="goutte" d="M46 35C51 42 52 44 52 47A6 6 0 0 1 40 47C40 44 41 42 46 35Z" fill="${C.ciel}" stroke="${T}" stroke-width="2.500"/>${p('M5 57H59', 'none', 4)}`,
  piste: `${p('M4 58C10 40 34 42 30 30S20 18 28 8H36C32 18 48 20 48 32S34 44 60 58Z', C.terre)}${p('M33 13l-2 4M36 25l4 5M36 42l-7 5', 'none', 2.500)}${p('M12 34V16M4 18 12 6 20 18Z', C.soleil)}${p('M12 10.500v3', 'none', 2)}${p('M52 40V22', 'none', 4)}${p('M52 27C40 25 41 8 52 7S64 25 52 27Z', C.feuille)}`,
  ecole: `${p('M8 28H56V57H8Z', C.soleil)}${p('M3 29L32 12 61 29Z', C.bissap)}${p('M26 57V40H38V57Z', C.indigo)}${p('M13 35H21V44H13ZM43 35H51V44H43Z', C.ciel, 2.500)}${p('M32 13V2', 'none')}${p('M32 2H46L42 6 46 10H32Z', C.feuille, 2.500)}`,
  sante: `${p('M7 27H57V57H7Z', C.blanc)}${p('M3 28L12 12H52L61 28Z', C.feuille)}${p('M28 33H36V39H42V47H36V53H28V47H22V39H28Z', C.bissap, 2.500)}${p('M3 57H61', 'none', 4)}`,
  lumiere: `${p('M24 58V14H42', 'none', 5)}${p('M8 20L22 4 34 10 20 26Z', C.azur)}${p('M15 12l12 6M21 23L28 7', 'none', 2)}${p('M38 12H56L52 22H42Z', C.indigo)}<path class="lueur" d="M42 25H52L60 52H34Z" fill="${C.soleil}" opacity=".85"/>${p('M14 58H34', 'none', 4)}`,
  equipement: `${p('M6 30H58V57H6Z', C.mangue)}${p('M22 30V20Q22 15 27 15H37Q42 15 42 20V30', 'none', 4)}${p('M6 41H58', 'none')}${p('M27 37H37V46H27Z', C.soleil)}`,
  naissance: `${p('M32 60C14 60 9 40 17 27H47C55 40 50 60 32 60Z', C.rose)}${p('M15 34C28 36 40 44 47 53M49 34C40 36 34 39 30 43', 'none', 2.500)}${p('M14 21C14 8 22 4 32 4S50 8 50 21 42 37 32 37 14 33 14 21Z', C.soleil)}${p('M20 22C20 14 25 11 32 11S44 14 44 22 39 33 32 33 20 30 20 22Z', PEAUX[1][0], 2.500)}${p('M25 21q2 2 4 0M35 21q2 2 4 0M29 27q3 2.500 6 0', 'none', 2)}`,
  deces: `${p('M6 14Q20 8 32 15 44 8 58 14V54Q44 48 32 55 20 48 6 54Z', C.blanc)}${p('M32 15V55', 'none')}${p('M12 23q7-2 14 1M12 31q7-2 14 1M12 39q7-2 14 1M38 24q7-3 14-1M38 32q7-3 14-1', 'none', 2.500)}${p('M44 47L59 28 63 31 49 50 43 52Z', C.lilas, 2.500)}`,
  tout: `${p('M4 34L18 12 32 34Z', C.soleil)}${p('M8 34H28V56H8Z', C.terre)}${p('M15 56V44H22V56', C.indigo, 2.500)}${p('M30 38L45 18 60 38Z', C.mangue)}${p('M34 38H56V56H34Z', C.sable)}${p('M41 56V46H48V56', C.indigo, 2.500)}${p('M2 57H62', 'none', 4)}`,
  incompris: `${p('M6 12Q6 6 12 6H52Q58 6 58 12V38Q58 44 52 44H30L16 57V44H12Q6 44 6 38Z', C.lilas)}${p('M25 19q1-7 8-6 8 1 6 8-1 4-6 6v3M33 36.500v.1', 'none', 4)}`,
};
/** Un objet dessiné, pour dire un besoin. */
export const objet = (nom) => `<svg class="objet" viewBox="0 0 64 64" aria-hidden="true">${OBJETS[nom] ?? OBJETS.equipement}</svg>`;

const zebu = `<g class="zebu">${forme('M30 190C10 120 50 92 120 96 160 60 190 82 196 100 250 92 280 120 286 190V430H244V260H92V430H50V240Z', C.blanc)}${forme('M286 120C330 84 372 108 372 150 384 190 376 214 352 216 330 216 318 196 312 178 296 176 284 160 286 120Z', C.blanc)}${trait('M316 108C286 60 292 14 322-6M350 106C392 70 396 22 370-4', 'style="stroke-width:15"')}${trait('M316 108C286 60 292 14 322-6M350 106C392 70 396 22 370-4', `style="stroke:${C.sable};stroke-width:8"`)}${forme('M310 124q-30-8-40 12 22 12 42 4Z', C.rose)}<circle cx="334" cy="146" r="6" fill="${T}"/>${trait('M352 196q8 4 14-2')}<path d="M90 130q30-20 50 8t-30 40-40-10 20-38Z" fill="${C.terre}"/></g>`;
const case_ = (x, y, k, a, b) => `<g transform="translate(${x} ${y}) scale(${k})">${forme('M22 80H138V160H22Z', b)}${forme('M66 160V108Q80 94 94 108V160Z', T)}${forme('M0 86L74 8Q80 2 86 8L160 86Q80 104 0 86Z', a)}${trait('M44 56l-8 30M66 34l-8 56M96 34l8 56M118 58l8 28', 'stroke-width="3"')}</g>`;
const baobab = `<g>${forme('M150 420C176 330 170 280 150 220 120 196 84 190 46 196 82 170 120 172 146 190 136 150 108 120 76 100 120 106 150 132 170 166 178 120 172 80 154 44 190 72 204 112 206 160 226 120 258 98 302 92 264 116 244 150 238 190 270 166 306 164 340 182 298 184 262 202 244 228 232 290 240 340 266 420Z', C.bois)}${trait('M190 400C204 340 202 290 196 240M222 400C212 350 212 300 218 250', 'stroke-width="3"')}<g class="feuillage" fill="${C.feuille}" stroke="${T}" stroke-width="4"><circle cx="44" cy="186" r="36"/><circle cx="74" cy="92" r="42"/><circle cx="152" cy="36" r="46"/><circle cx="232" cy="52" r="34"/><circle cx="306" cy="88" r="44"/><circle cx="346" cy="178" r="38"/></g><g fill="${C.menthe}"><circle cx="64" cy="78" r="10"/><circle cx="140" cy="20" r="12"/><circle cx="296" cy="74" r="11"/><circle cx="336" cy="166" r="9"/><circle cx="36" cy="174" r="8"/></g></g>`;
const chateau = `<g>${trait('M20 330L44 80M120 330L96 80M32 190H108M38 140L106 190M102 140L34 190')}${forme('M14 30Q70 4 126 30V84Q70 100 14 84Z', C.ciel)}${trait('M14 48Q70 66 126 48')}</g>`;

/** La scène d'accueil : des habitants devant le village. Chacun parle à son tour. */
export const SCENE = `<svg class="scene-gens" viewBox="0 0 1000 500" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <path d="M-600 500V372C-300 330-60 372 180 344S620 330 1000 358L1700 350V500Z" fill="${C.mangue}"/>
  <g transform="translate(-44 38) scale(.82)">${baobab}</g><g transform="translate(560 66)">${chateau}</g>${case_(330, 190, 1.050, C.sable, C.terre)}${case_(470, 222, .9, C.bissap, C.sable)}
  <g transform="translate(672 190) scale(.84)">${zebu}</g>
  <g transform="translate(12 176) scale(.96)"><g class="perso" data-qui="mere">${GENS.mere}</g></g><g transform="translate(618 158)"><g class="perso" data-qui="berger">${GENS.berger}</g></g><g transform="translate(414 172) scale(.98)"><g class="perso" data-qui="vocal">${GENS.vocal}</g></g><g transform="translate(200 146) scale(1.050)"><g class="perso" data-qui="chef">${GENS.chef}</g></g></svg>`;

/** Un habitant, coupé à la taille. */
export const habitant = (nom, plus = '') => `<svg class="habitant ${plus}" viewBox="0 -6 300 346" aria-hidden="true">${GENS[nom]}</svg>`;
