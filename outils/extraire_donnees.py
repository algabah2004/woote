"""Refait les données réelles de la carte : image satellite, bâtiments, pluie, groupes sans nom.

    pip install earthengine-api
    earthengine authenticate
    EE_PROJECT=votre-projet python outils/extraire_donnees.py sortie/

Pour une autre commune : changer la limite (COMMUNE dans src/carte.js), les villages
(src/villages.js) et les cadres ci-dessous.
"""
import json, math, os, re, sys, urllib.parse, urllib.request
import ee

RACINE = os.path.join(os.path.dirname(__file__), '..')
SORTIE = sys.argv[1] if len(sys.argv) > 1 else 'sortie'
OUEST, SUD, EST, NORD = -16.215, 13.846, -16.057, 14.007      # image nette
LARGE = [-16.376, 13.726, -15.896, 14.126]                    # image des alentours
KX, KY = 108046, 110600                                       # mètres par degré, ici


def lire(nom):
    with open(os.path.join(RACINE, 'src', nom), encoding='utf8') as f:
        return f.read()


def ecrire(nom, objet):
    with open(os.path.join(SORTIE, nom), 'w', encoding='utf8') as f:
        json.dump(objet, f, ensure_ascii=False)


def image(cadre, taille, nom):
    zone = ee.Geometry.Rectangle(cadre, None, False)
    vue = (ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED').filterBounds(zone)
           .filterDate('2026-10-15', '2026-12-07').filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 10))
           .median().select(['B4', 'B3', 'B2']))
    url = vue.getThumbURL({'region': zone, 'dimensions': taille, 'crs': 'EPSG:4326', 'min': 150, 'max': 2500, 'gamma': 1.25, 'format': 'png'})
    urllib.request.urlretrieve(url, os.path.join(SORTIE, nom))


def batiments(limite):
    """[longitude, latitude, surface en m²] de chaque bâtiment de la commune (Google Open Buildings v3)."""
    tous = ee.FeatureCollection('GOOGLE/Research/open-buildings/v3/polygons').filterBounds(limite)
    n = tous.size().getInfo()
    points = tous.map(lambda f: ee.Feature(f.geometry().centroid(1), {'a': f.get('area_in_meters')})).toList(n)
    sortie = []
    for i in range(0, n, 4000):
        for f in points.slice(i, i + 4000).getInfo():
            sortie.append([*f['geometry']['coordinates'], f['properties']['a']])
    return sortie


def pluie(limite):
    """Pluie moyenne de chaque mois, en mm, de 2006 à 2025 (CHIRPS)."""
    jours = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY').filterDate('2006-01-01', '2026-01-01')
    mois = lambda m: (jours.filter(ee.Filter.calendarRange(m, m, 'month')).sum().divide(20)
                      .reduceRegion(ee.Reducer.mean(), limite, 5000).get('precipitation'))
    return ee.List.sequence(1, 12).map(mois).getInfo()


def lieux_nommes():
    """Villages et hameaux qui ont un nom dans OpenStreetMap."""
    q = f'[out:json][timeout:60];node[place~"village|hamlet|town"][name]({SUD},{OUEST},{NORD},{EST});out;'
    demande = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode(), {'User-Agent': 'carte-locale/1.0'})
    return [(e['lon'], e['lat']) for e in json.load(urllib.request.urlopen(demande))['elements']]


def groupes(points, distance=100, minimum=20):
    """Relie les bâtiments à moins de 100 m l'un de l'autre, et garde les groupes d'au moins 20."""
    metres = [(x * KX, y * KY) for x, y, _ in points]
    cases = {}
    for i, (x, y) in enumerate(metres):
        cases.setdefault((int(x // distance), int(y // distance)), []).append(i)
    vus, resultat = set(), []
    for depart in range(len(points)):
        if depart in vus:
            continue
        vus.add(depart)
        pile, groupe = [depart], []
        while pile:
            i = pile.pop()
            groupe.append(i)
            x, y = metres[i]
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    for k in cases.get((int(x // distance) + a, int(y // distance) + b), []):
                        if k not in vus and math.dist(metres[i], metres[k]) < distance:
                            vus.add(k)
                            pile.append(k)
        if len(groupe) >= minimum:
            resultat.append([points[i] for i in groupe])
    return resultat


def proche(points, lieux, rayon):
    return any(math.hypot((x - a) * KX, (y - b) * KY) < rayon for x, y, _ in points for a, b in lieux)


if __name__ == '__main__':
    os.makedirs(SORTIE, exist_ok=True)
    ee.Initialize(project=os.environ['EE_PROJECT'])
    limite = ee.Geometry.Polygon([json.loads(re.search(r'const COMMUNE = (\[.*?\]);', lire('carte.js'), re.S)[1])])
    villages = [(float(a), float(b)) for a, b in re.findall(r"', (-?[\d.]+), (-?[\d.]+), \d+\]", lire('villages.js'))]

    image([OUEST, SUD, EST, NORD], '1760x1794', 'satellite.png')
    image(LARGE, '1100x917', 'satellite-large.png')
    ecrire('pluie.json', pluie(limite))
    b = batiments(limite)
    ecrire('batiments.json', b)
    sans_nom = [g for g in groupes(b) if not proche(g, villages, 250)]
    centres = [[round(sum(p[i] for p in g) / len(g), 4) for i in (0, 1)] + [len(g)] for g in sans_nom]
    ecrire('sans-nom.json', sorted(centres, key=lambda c: -c[2]))
    print(len(b), 'bâtiments,', len(centres), 'groupes loin des villages suivis')
    try:
        noms = lieux_nommes()
    except OSError as e:
        sys.exit(f'Données écrites. OpenStreetMap ne répond pas ({e}) : relancer plus tard pour vérifier les noms.')
    for x, y, n in centres:
        print(x, y, n, 'bâtiments, lieu nommé le plus proche à', round(min(math.hypot((x - a) * KX, (y - c) * KY) for a, c in noms)), 'm')
