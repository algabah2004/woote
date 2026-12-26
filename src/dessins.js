// Les dessins des problèmes. Le village et la mairie voient le même : une goutte veut dire la même chose des deux côtés.
export const PROBLEMES = {
  eau: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13ZM8 15a4 4 0 0 0 4 4',
  etatcivil: 'M5 3h14v18H5ZM9 7h6m-6 5h6m-6 5h3',
  pannes: 'M3 21V9l9-6 9 6v12ZM9 21v-8h6v8M11 9h2',
  sante: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  piste: 'M8 3 3 21M16 3l5 18M12 3v3m0 5v2m0 5v3',
  ecole: 'M2 9 12 4l10 5-10 5ZM6 12v5l6 3 6-3v-5m4-3v7',
  lumiere: 'M9 21h6m-6-4c0-4-4-4-4-8a7 7 0 0 1 14 0c0 4-4 4-4 8z',
};
/** Le nom du dessin d'une demande ou d'un acte, ou rien si le message n'est pas encore classé. */
export const dessinDe = (x) => (!x ? undefined : Object.hasOwn(PROBLEMES, x.type) ? x.type : Object.hasOwn(PROBLEMES, x.domaine) ? x.domaine : 'rappelAvant' in x ? 'etatcivil' : undefined);
