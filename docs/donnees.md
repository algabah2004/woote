# D'où viennent les données

| Donnée | Source | Ce qu'on en fait |
|---|---|---|
| Photos satellite | [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (Maxar, Earthstar Geographics) | Le fond de la carte, net jusqu'aux maisons |
| Plan | [OpenFreeMap](https://openfreemap.org), à partir d'OpenStreetMap | Le bouton « Plan », et les pistes sur les photos |
| Vue d’ensemble | Copernicus Sentinel-2, 10 m par pixel, images peu nuageuses du 15 octobre au 6 décembre 2026 | Mosaïque calculée dans Google Earth Engine avec la valeur médiane par pixel. Sert à la vue mobile et de fond de secours pour la carte détaillée. |
| Bâtiments | [Google Open Buildings v3](https://sites.research.google/open-buildings/), CC BY 4.0 | 10 163 bâtiments dans la limite, dessinés un par un |
| Pluie | [CHIRPS](https://www.chc.ucsb.edu/data/chirps), 2006 à 2025 | Moyenne de chaque mois sur la commune |
| Villages, limite | [OpenStreetMap](https://www.openstreetmap.org/copyright), ODbL | 24 villages nommés et le contour, simplifié |
| Population | Recensement 2023, ANSD : 41 021 habitants, 29 070 en 2013 ([relevé](https://www.citypopulation.de/en/senegal/mun/admin/kaolack/SN05020313__ndi%C3%A9dieng/)) | Cité dans notre dossier, pas dans la page |
| Langues | [Rapport de la région de Kaolack, recensement 2023, ANSD](https://www.ansd.sn/sites/default/files/recensements/rapport/RGPH-5%20RR_KAOLACK_27112025_Version%20Formate%CC%81%20ok_Avril%202026_0.pdf) | Choix des langues de Woote |
| Nombre de villages | 58, diagnostic territorial d'octobre 2026, cité par [l'ADL](https://jdl-adl.com/hackathon) | Cité dans la page |

L'image de secours, les bâtiments et la pluie sont lus avec Google Earth Engine. Le script [extraire_donnees.py](../outils/extraire_donnees.py) refait les calculs.

## Les langues

Langue principale parlée par les habitants de 3 ans et plus, dans la région de Kaolack : wolof 69,4 %, pulaar 16,0 %, sérère 11,0 %. Ce sont des chiffres de la région. Nous n'en avons pas trouvé pour la commune.

Les phrases en wolof, pulaar et sérère de la démo n'ont pas été relues par des locuteurs. Le sérère est le moins sûr.

## Les 14 groupes sans nom

On relie entre eux les bâtiments distants de moins de 100 m, et on garde les groupes d'au moins 20. Il y en a 37. Parmi eux, 14 n'ont aucun bâtiment à moins de 250 m d'un village que nous suivons, et leur centre est à plus de 400 m de tout lieu nommé dans OpenStreetMap.

Ce sont des lieux à identifier, pas 14 villages officiels de plus : certains peuvent être un quartier d'un village voisin.

## Les limites à connaître

- **Les photos ont des dates différentes** et peuvent avoir plusieurs années : une maison récente peut manquer. Pour une commune qui utilise Woote tous les jours, il faudra aussi vérifier les conditions d'utilisation d'Esri.
- **Le contour de la commune** vient d'OpenStreetMap et couvre environ 124 km². D'autres sources donnent près de 160 km². Il manque donc sans doute des villages. La Mairie doit fournir la limite officielle.
- **La population par village n'est pas affichée.** Nous avons essayé une estimation faite à partir d'images (WorldPop). Elle trouve environ 15 500 habitants dans ce contour, très loin du recensement. Nous l'avons écartée.
- **Les bâtiments ne sont pas des maisons habitées.** Le décompte comprend des cuisines, des greniers et des abris, et la détection fait des erreurs.
- **Les demandes et les jours d'eau de la démo sont inventés.** Ils ne décrivent la situation d'aucun village.
- **Le délai de déclaration** d'une naissance ou d'un décès, 30 jours dans la démo, est à confirmer avec l'officier d'état civil.
