// Un dessin par besoin, pour lire la carte et les listes sans légende.
// Dessins dans un carré de 24 × 24 ; la couleur vient du texte autour (currentColor).
const DESSINS = {
  piste: '<path d="M8.500 2h7L21 22H3z"/><path class="clair" d="M11.200 4.500h1.600l.2 3.500h-2zM10.800 10.500h2.400l.2 4h-2.800zM10.400 17h3.200l.2 4h-3.600z"/>',
  ecole: '<path d="M12 1.500v3.200l7 4.300h3V21H2V9h3l6-3.800V1.500z"/><path d="M12 1.500h6l-1.600 1.800L18 5h-6z"/><path class="clair" d="M10 14h4v7h-4zM5 12h2.600v3H5zM16.400 12H19v3h-2.600z"/>',
  sante: '<rect x="2" y="2" width="20" height="20" rx="5"/><path class="clair" d="M9.800 5.800h4.400v4h4v4.400h-4v4H9.800v-4h-4V9.800h4z"/>',
  lumiere: '<path d="M12 1.500a7.500 7.500 0 0 0-4.300 13.700c.8.600 1.200 1.300 1.300 2.300h6c.1-1 .5-1.700 1.300-2.300A7.500 7.500 0 0 0 12 1.500zM9 18.800h6v1.500a2.200 2.200 0 0 1-2.200 2.200h-1.600A2.200 2.200 0 0 1 9 20.300z"/><path class="clair" d="M12.800 5 9.300 10.600h2.400L11 14.400l3.700-5.600h-2.400z"/>',
  equipement: '<path d="M14.800 2.300a6 6 0 0 0-5.500 8.200l-6.600 6.600a2.500 2.500 0 0 0 0 3.500l.7.700a2.500 2.500 0 0 0 3.500 0l6.600-6.600a6 6 0 0 0 7.900-7.200l-3.600 3.600-3.300-.8-.8-3.300 3.500-3.600a6 6 0 0 0-2.400-1.100z"/>',
  naissance: '<circle cx="12" cy="13" r="9"/><path d="M11 5.500c-2-.6-2.300-3.800.6-3.900 2.200 0 2.900 2.500 1.200 3.200l1 1.500z"/><path class="clair" d="M8.600 10.800a1.300 1.300 0 1 1 0 2.600 1.300 1.300 0 0 1 0-2.600zM15.400 10.800a1.300 1.300 0 1 1 0 2.600 1.300 1.300 0 0 1 0-2.600zM8.300 15.400h7.400a3.800 3.800 0 0 1-7.400 0z"/>',
  deces: '<path d="M5 1.500h10l5 5v16H5z"/><path class="clair" d="M8 9.500h9v1.800H8zM8 13.200h9V15H8zM8 16.900h5.500v1.800H8z"/>',
};

export const pictogramme = (type) => `<svg class="picto" viewBox="0 0 24 24" aria-hidden="true">${DESSINS[type] ?? DESSINS.equipement}</svg>`;
