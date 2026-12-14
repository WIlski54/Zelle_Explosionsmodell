"""Tierische Zelle - reproduzierbares Blender-Modell (Plan 2).

Aufruf aus dem Projektordner:  npm run model:build
  (Blender 5.1 --background --factory-startup --python-exit-code 1 --python model/build_zelle.py,
   danach node model/optimize.mjs)

Einheit 1 = 1 µm. Blender-Achsen: x, y waagerecht, z oben; der glTF-Export dreht auf y oben.
Maße, Lage und Darstellungsregeln: docs/steckbrief-tierzelle.md. Fester Zufallsstartwert:
jeder Lauf erzeugt dieselbe Zelle.
"""
import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / 'model' / 'zelle.raw.glb'
BLEND = ROOT / 'model' / 'zelle.blend'
SAAT = 20261214
random.seed(SAAT)
noise.seed_set(SAAT)

IDS = ['membran_oben', 'zytoskelett', 'kern', 'rer', 'ser',
       'golgi', 'mitochondrien', 'blaeschen', 'zentrosom', 'membran_unten']
ZELLE_R, ZELLE_H = 10.0, 4.0
KERN = Vector((-2.0, 0.5, 0.0))
KERN_R = Vector((3.75, 3.75, 2.4))
ZENTROSOM = Vector((2.6, -1.4, 0.4))
GOLGI_WINKEL = math.atan2(ZENTROSOM.y - KERN.y, ZENTROSOM.x - KERN.x)  # Richtung Kern -> Zentrosom
PI = math.pi
BELEGT = []   # (Mittelpunkt, Radius) gesetzter Teile, damit sich Organellen nicht durchdringen
BAU = {}

bpy.ops.wm.read_factory_settings(use_empty=True)


def schicht(name):
    def eintragen(funktion):
        BAU[name] = funktion
        return funktion
    return eintragen


# ---------------------------------------------------------------- Materialien
STOFFE = {}


def linear(hexfarbe):
    srgb = [((hexfarbe >> s) & 255) / 255 for s in (16, 8, 0)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in srgb]


def stoff(name, hexfarbe, leuchten=0.25, rauheit=0.45, alpha=1.0):
    """Kunstfarbe wie in der Stilvorlage, leicht selbstleuchtend; alpha < 1 = durchscheinend."""
    if name in STOFFE:
        return STOFFE[name]
    m = bpy.data.materials.new(name)
    # Blender 5: Materialien haben immer einen Knotenbaum (use_nodes entfällt).
    p = m.node_tree.nodes['Principled BSDF']
    farbe = (*linear(hexfarbe), 1.0)
    p.inputs['Base Color'].default_value = farbe
    p.inputs['Roughness'].default_value = rauheit
    p.inputs['Emission Color'].default_value = farbe
    p.inputs['Emission Strength'].default_value = leuchten
    if alpha < 1:
        p.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
        m.use_backface_culling = False
    STOFFE[name] = m
    return m


# ---------------------------------------------------------------- Geometrie-Helfer
def aufraeumen(bm):
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    lose = [v for v in bm.verts if not v.link_faces]
    if lose:
        bmesh.ops.delete(bm, geom=lose, context='VERTS')


def neues_objekt(name, bm, material, eltern):
    aufraeumen(bm)
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = eltern
    return ob


def flaeche(bm, punkt, nu, nv, ring=False, behalte=None):
    """Gitterfläche aus punkt(u, v), u und v in [0, 1]. ring: in u geschlossen."""
    zeilen = [[bm.verts.new(punkt(i / nu, j / nv)) for i in range(nu if ring else nu + 1)]
              for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            if behalte and not behalte((i + 0.5) / nu, (j + 0.5) / nv):
                continue
            i2 = (i + 1) % nu if ring else i + 1
            bm.faces.new((zeilen[j][i], zeilen[j][i2], zeilen[j + 1][i2], zeilen[j + 1][i]))


def verdicken(bm, dicke):
    aufraeumen(bm)
    bmesh.ops.solidify(bm, geom=list(bm.faces), thickness=dicke)


def ellipsoid(mitte, radien, lon, lat, s=1.0):
    return Vector((mitte.x + radien.x * s * math.cos(lat) * math.cos(lon),
                   mitte.y + radien.y * s * math.cos(lat) * math.sin(lon),
                   mitte.z + radien.z * s * math.sin(lat)))


def normale(mitte, radien, p):
    return Vector(((p.x - mitte.x) / radien.x ** 2, (p.y - mitte.y) / radien.y ** 2,
                   (p.z - mitte.z) / radien.z ** 2)).normalized()


def ausrichtung(p, n, streckung=(1, 1, 1)):
    return (Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            @ Matrix.Diagonal((*streckung, 1)))


def torus(bm, mitte, achse, R, r, nu=14, nv=6):
    M = ausrichtung(mitte, achse)

    def p(u, v):
        a, b = u * 2 * PI, v * 2 * PI
        return M @ Vector(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
    flaeche(bm, p, nu, nv, ring=True)


def kapsel(bm, M, laenge, radius, biegung=0.0, nu=16, nv=22):
    """Stäbchen entlang x: Halbkugel, Zylinder, Halbkugel; biegung krümmt es in y."""
    halb = laenge / 2 - radius
    viertel = PI * radius / 2
    gesamt = 2 * viertel + 2 * halb

    def p(u, v):
        s = v * gesamt
        if s < viertel:
            w = -PI / 2 + s / radius
            x, rr = -halb + radius * math.sin(w), radius * math.cos(w)
        elif s <= viertel + 2 * halb:
            x, rr = -halb + (s - viertel), radius
        else:
            w = (s - viertel - 2 * halb) / radius
            x, rr = halb + radius * math.sin(w), radius * math.cos(w)
        a = u * 2 * PI
        q = Vector((x, rr * math.cos(a), rr * math.sin(a)))
        q.y += biegung * (x / (laenge / 2)) ** 2
        return M @ q
    flaeche(bm, p, nu, nv, ring=True)


def rohre(name, linien, radius, material, eltern):
    """Glatte Röhren entlang der Punktlisten in linien (Bezierkurven, in ein Mesh umgewandelt)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 2
    cu.resolution_u = 4
    cu.use_fill_caps = True
    for punkte in linien:
        sp = cu.splines.new('BEZIER')
        sp.bezier_points.add(len(punkte) - 1)
        for bp, p in zip(sp.bezier_points, punkte):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
    hilfe = bpy.data.objects.new(name + '_kurve', cu)
    bpy.context.scene.collection.objects.link(hilfe)
    me = bpy.data.meshes.new_from_object(hilfe.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(hilfe)
    bpy.data.curves.remove(cu)
    me.name = name
    for poly in me.polygons:
        poly.use_smooth = True
    me.materials.clear()
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.parent = eltern
    return ob


def innerhalb_zelle(p, rand):
    return (p.x ** 2 + p.y ** 2) / (ZELLE_R - rand) ** 2 + p.z ** 2 / (ZELLE_H - rand) ** 2 < 1


def frei(p, radius):
    """Außerhalb von Kern und rauem ER und ohne Berührung bereits gesetzter Teile."""
    rel = Vector(((p.x - KERN.x) / (KERN_R.x * 1.5), (p.y - KERN.y) / (KERN_R.y * 1.5),
                  (p.z - KERN.z) / (KERN_R.z * 1.5)))
    return rel.length > 1 and all((p - q).length > radius + r for q, r in BELEGT)


# ---------------------------------------------------------------- Plasmamembran
def membran(name, oben, eltern):
    """Halbe Zellhülle, leicht wellig; Membranproteine als zur Hälfte eingebettete Höcker."""
    def p(u, v):
        lon = u * 2 * PI
        lat = v * PI / 2 if oben else -PI / 2 + v * PI / 2
        n = Vector((math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)))
        w = 1 + 0.025 * noise.noise(n * 2.0 + Vector((3.1, 0.7, 1.9)))
        return Vector((n.x * (ZELLE_R - 0.5) * w, n.y * (ZELLE_R - 0.5) * w, n.z * (ZELLE_H - 0.4) * w))

    bm = bmesh.new()
    flaeche(bm, p, 96, 24, ring=True)
    verdicken(bm, 0.08)
    neues_objekt(name + '_huelle', bm, stoff('Plasmamembran', 0x4a8cff, leuchten=0.35, alpha=0.22), eltern)

    bm = bmesh.new()
    for _ in range(70):
        lon = random.uniform(0, 2 * PI)
        lat = random.uniform(0.15, 1.2)
        punkt = p(lon / (2 * PI), lat / (PI / 2) if oben else 1 - lat / (PI / 2))
        n = Vector((punkt.x / ZELLE_R ** 2, punkt.y / ZELLE_R ** 2, punkt.z / ZELLE_H ** 2)).normalized()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.13, matrix=ausrichtung(punkt, n, (1, 1, 1.7)))
    neues_objekt(name + '_proteine', bm, stoff('Membranproteine', 0x8fb8ff, leuchten=0.3), eltern)


BAU['membran_oben'] = lambda e: membran('membran_oben', True, e)
BAU['membran_unten'] = lambda e: membran('membran_unten', False, e)


# ==== WEITERE SCHICHTEN (Tasks 5 bis 8 fügen hier ein) ====


# ---------------------------------------------------------------- Zellkern
def im_schnitt(lon, lat):
    """Ausschnitt oben vorn, zur Startkamera hin (Blick von -y, leicht +x, von oben)."""
    return lat > 0.05 and -2.0 < lon < -0.45


@schicht('kern')
def zellkern(eltern):
    # Kernhülle aus zwei Membranen; Abstand (perinukleärer Raum) etwa 3x vergrößert.
    for name, s in (('kern_huelle_aussen', 1.0), ('kern_huelle_innen', 0.965)):
        bm = bmesh.new()
        flaeche(bm, lambda u, v, s=s: ellipsoid(KERN, KERN_R, u * 2 * PI - PI, -PI / 2 + v * PI, s), 96, 48,
                ring=True, behalte=lambda u, v: not im_schnitt(u * 2 * PI - PI, -PI / 2 + v * PI))
        verdicken(bm, 0.045)
        neues_objekt(name, bm, stoff('Kernhülle', 0x9b5cff, leuchten=0.3), eltern)

    # Kernporenkomplexe: Ringe zwischen den Membranen (2-3x vergrößert, 110 statt Tausender).
    bm = bmesh.new()
    gesetzt = []
    while len(gesetzt) < 110:
        lon, lat = random.uniform(-PI, PI), math.asin(random.uniform(-1, 1))
        if im_schnitt(lon, lat) or abs(lat) > 1.35:
            continue
        p = ellipsoid(KERN, KERN_R, lon, lat, 0.982)
        if any((p - q).length < 0.55 for q in gesetzt):
            continue
        gesetzt.append(p)
        torus(bm, p, normale(KERN, KERN_R, p), 0.13, 0.045)
    neues_objekt('kernporen', bm, stoff('Kernporenkomplexe', 0xf0d9ff, leuchten=0.5), eltern)

    # Euchromatin: lockere Fäden im Inneren.
    linien = []
    for _ in range(24):
        p = ellipsoid(KERN, KERN_R, random.uniform(-PI, PI), random.uniform(-0.9, 0.9), random.uniform(0.2, 0.75))
        richtung = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.4, 0.4))).normalized()
        punkte = [p.copy()]
        for _ in range(12):
            richtung = (richtung + Vector((random.uniform(-0.7, 0.7), random.uniform(-0.7, 0.7),
                                           random.uniform(-0.3, 0.3)))).normalized()
            q = p + richtung * 0.45
            rel = Vector(((q.x - KERN.x) / KERN_R.x, (q.y - KERN.y) / KERN_R.y, (q.z - KERN.z) / KERN_R.z))
            if rel.length > 0.82:
                richtung = (KERN - p).normalized()
                q = p + richtung * 0.45
            p = q
            punkte.append(p.copy())
        linien.append(punkte)
    rohre('euchromatin', linien, 0.05, stoff('Euchromatin', 0xd2b6ff, leuchten=0.35), eltern)

    # Heterochromatin: dichte, flache Bereiche innen an der Kernhülle.
    bm = bmesh.new()
    for _ in range(34):
        lon, lat = random.uniform(-PI, PI), math.asin(random.uniform(-0.95, 0.95))
        p = ellipsoid(KERN, KERN_R, lon, lat, 0.87)
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=random.uniform(0.25, 0.4),
                                   matrix=ausrichtung(p, normale(KERN, KERN_R, p), (1, 1, 0.45)))
    neues_objekt('heterochromatin', bm, stoff('Heterochromatin', 0x6b3fa0, leuchten=0.2), eltern)

    # Nukleolus: ohne Membran, körnig; durch den Ausschnitt sichtbar.
    bm = bmesh.new()
    mitte = KERN + Vector((0.9, -1.2, 0.3))
    bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1.0, matrix=Matrix.Translation(mitte))
    for v in bm.verts:
        d = v.co - mitte
        v.co = mitte + d * (1 + 0.12 * noise.noise(d * 3.5))
    neues_objekt('nukleolus', bm, stoff('Nukleolus', 0x5b2d8f, leuchten=0.25, rauheit=0.8), eltern)


# ---------------------------------------------------------------- Endoplasmatisches Retikulum
@schicht('rer')
def raues_er(eltern):
    """Flache Zisternen um den Kern, mit Lücke zum Golgi; Verbindungsplatten zur äußeren Kernmembran."""
    bm = bmesh.new()
    von, bis = GOLGI_WINKEL + 0.75, GOLGI_WINKEL + 2 * PI - 0.75
    for k, s in enumerate((1.1, 1.2, 1.3, 1.4)):
        lat_max = math.asin(min(1.0, 1.15 / (KERN_R.z * s)))
        versatz = Vector((7.3 * k, 1.1 * k, 0.5))

        def p(u, v, s=s, lat_max=lat_max, versatz=versatz):
            q = ellipsoid(KERN, KERN_R, von + (bis - von) * u, -lat_max + 2 * lat_max * v, s)
            return q + (q - KERN).normalized() * 0.06 * noise.noise(q * 1.3 + versatz)
        # Fensterungen: einzelne Felder fehlen.
        flaeche(bm, p, 120, 10, behalte=lambda u, v, versatz=versatz: noise.noise(Vector((u * 9, v * 3, 0)) + versatz) < 0.45)
    for k in range(7):
        lon = von + (bis - von) * (k + 0.5) / 7
        lat_max = 0.6 * math.asin(min(1.0, 1.15 / (KERN_R.z * 1.4)))
        flaeche(bm, lambda u, v, lon=lon, lat_max=lat_max: ellipsoid(KERN, KERN_R, lon, -lat_max + 2 * lat_max * v, 1.0 + 0.4 * u), 8, 3)
    verdicken(bm, 0.1)
    neues_objekt('raues_er', bm, stoff('Raues ER', 0x3f7fe0, leuchten=0.3), eltern)


@schicht('ser')
def glattes_er(eltern):
    """Verzweigtes Röhrennetz ohne Ribosomen hinter dem Kern, mit Übergängen zum rauen ER."""
    mitte = GOLGI_WINKEL + PI
    knoten = []
    while len(knoten) < 28:
        lon = mitte + random.uniform(-1.25, 1.25)
        r = random.uniform(5.7, 6.7)
        p = Vector((KERN.x + r * math.cos(lon), KERN.y + r * math.sin(lon), random.uniform(-0.7, 0.7)))
        if innerhalb_zelle(p, 0.6) and all((p - q).length > 0.9 for q in knoten):
            knoten.append(p)
    linien, paare = [], set()
    for i, p in enumerate(knoten):
        for j in sorted(range(len(knoten)), key=lambda j: (knoten[j] - p).length)[1:3]:
            if (min(i, j), max(i, j)) in paare:
                continue
            paare.add((min(i, j), max(i, j)))
            m = (p + knoten[j]) / 2 + Vector((random.uniform(-0.2, 0.2), random.uniform(-0.2, 0.2), random.uniform(-0.15, 0.15)))
            linien.append([p, m, knoten[j]])
    for p in sorted(knoten, key=lambda k: (k - KERN).xy.length)[:4]:
        ziel = ellipsoid(KERN, KERN_R, math.atan2(p.y - KERN.y, p.x - KERN.x), 0.0, 1.4)
        linien.append([p, (p + ziel) / 2, ziel])
    rohre('glattes_er', linien, 0.085, stoff('Glattes ER', 0x4fb3e8, leuchten=0.3), eltern)
    BELEGT.extend((p, 0.45) for p in knoten)


# ---------------------------------------------------------------- Golgi-Apparat
@schicht('golgi')
def golgi(eltern):
    """Fünf gewölbte Zisternen um das Zentrosom, cis-Seite innen (zum Kern), Vesikel an der trans-Seite."""
    bm = bmesh.new()
    for i in range(5):
        rho = 1.05 + 0.24 * i

        def p(u, v, rho=rho):
            a = GOLGI_WINKEL - 1.0 + 2.0 * u
            hoehe = 0.62 * math.sqrt(max(0.0, 1 - (2 * u - 1) ** 2)) + 0.12
            return Vector((ZENTROSOM.x + rho * math.cos(a), ZENTROSOM.y + rho * math.sin(a),
                           ZENTROSOM.z - 0.15 + hoehe * (2 * v - 1)))
        flaeche(bm, p, 28, 8)
    verdicken(bm, 0.09)
    material = stoff('Golgi-Apparat', 0xe0457b, leuchten=0.3)
    neues_objekt('golgi_zisternen', bm, material, eltern)

    bm = bmesh.new()
    for _ in range(16):
        a = GOLGI_WINKEL + random.uniform(-1.15, 1.15)
        rho = random.uniform(2.25, 2.8)
        mitte = Vector((ZENTROSOM.x + rho * math.cos(a), ZENTROSOM.y + rho * math.sin(a),
                        ZENTROSOM.z - 0.15 + random.uniform(-0.6, 0.6)))
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=random.uniform(0.08, 0.12), matrix=Matrix.Translation(mitte))
    neues_objekt('golgi_vesikel', bm, material, eltern)
    BELEGT.append((ZENTROSOM.copy(), 3.0))


# ---------------------------------------------------------------- Zentrosom
@schicht('zentrosom')
def zentrosom(eltern):
    """Zwei rechtwinklige Zentriolen (je 9 x 3 Mikrotubuli, 2x vergrößert) im perizentriolären Material."""
    bm = bmesh.new()

    def zentriol(mitte, drehung):
        for k in range(9):
            w = k * 2 * PI / 9
            radial = Vector((math.cos(w), math.sin(w), 0))
            tangente = Vector((-math.sin(w), math.cos(w), 0))
            linie = (radial * 0.5 + tangente * 0.87).normalized()   # Tripletts schräg wie Windradflügel
            for t in range(3):
                M = Matrix.Translation(mitte) @ drehung @ Matrix.Translation(radial * 0.19 + linie * 0.052 * t)
                bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8,
                                      radius1=0.026, radius2=0.026, depth=1.0, matrix=M)
    zentriol(ZENTROSOM, Matrix.Identity(4))
    zentriol(ZENTROSOM + Vector((0.42, 0.0, -0.32)), Matrix.Rotation(PI / 2, 4, 'Y'))
    neues_objekt('zentriolen', bm, stoff('Zentriolen', 0xf5c542, leuchten=0.45), eltern)

    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.8, matrix=Matrix.Translation(ZENTROSOM + Vector((0.2, 0, -0.15))))
    neues_objekt('pcm', bm, stoff('Perizentrioläres Material', 0xf5c542, leuchten=0.3, alpha=0.18), eltern)


# ---------------------------------------------------------------- Mitochondrien
@schicht('mitochondrien')
def mitochondrien(eltern):
    """Etwa 32 Stäbchen, 0,7 breit und 2 bis 3,6 lang, flach in der Zelle verteilt (Cristae: Detailansicht)."""
    bm = bmesh.new()
    anzahl = versuche = 0
    while anzahl < 32 and versuche < 30000:
        versuche += 1
        laenge = random.uniform(2.0, 3.6)
        lon, rho = random.uniform(-PI, PI), random.uniform(3.5, 9.0)
        p = Vector((rho * math.cos(lon), rho * math.sin(lon), random.uniform(-0.7, 0.7)))
        abstand = laenge / 2 * 0.75
        if not innerhalb_zelle(p, laenge / 2 + 0.5) or not frei(p, abstand):
            continue
        M = (Matrix.Translation(p) @ Matrix.Rotation(random.uniform(0, 2 * PI), 4, 'Z')
             @ Matrix.Rotation(random.uniform(-0.25, 0.25), 4, 'Y'))
        kapsel(bm, M, laenge, 0.35, biegung=random.uniform(-0.3, 0.3))
        BELEGT.append((p, abstand))
        anzahl += 1
    assert anzahl >= 25, f'nur {anzahl} Mitochondrien untergebracht'
    print('MITOCHONDRIEN', anzahl)
    neues_objekt('mitochondrien_aussen', bm, stoff('Mitochondrien', 0xff6a2b, leuchten=0.3), eltern)


# ---------------------------------------------------------------- Lysosomen, Peroxisomen, Endosomen
@schicht('blaeschen')
def blaeschen(eltern):
    # (Objektname, Material, Farbe, Anzahl, Radiusbereich, Lage); Lage: Kernabstand in Kernradien oder 'rand'
    arten = [
        ('lysosomen', 'Lysosomen', 0xb04fe0, 16, (0.22, 0.3), (1.55, 2.0)),
        ('peroxisomen', 'Peroxisomen', 0x7cc242, 14, (0.2, 0.25), (1.55, 2.5)),
        ('endosomen', 'Endosomen', 0x3fb6a8, 6, (0.17, 0.22), 'rand'),
        ('endosomen', 'Endosomen', 0x3fb6a8, 5, (0.22, 0.26), (1.55, 1.9)),
    ]
    netze = {}
    for name, material, farbe, anzahl, (rmin, rmax), lage in arten:
        bm = netze.setdefault(name, (bmesh.new(), stoff(material, farbe, leuchten=0.35)))[0]
        gesetzt = versuche = 0
        while gesetzt < anzahl and versuche < 20000:
            versuche += 1
            r = random.uniform(rmin, rmax)
            lon = random.uniform(-PI, PI)
            if lage == 'rand':
                rho = random.uniform(8.0, 8.8)
                p = Vector((rho * math.cos(lon), rho * math.sin(lon), random.uniform(-0.5, 0.5)))
            else:
                p = ellipsoid(KERN, KERN_R, lon, 0.0, random.uniform(*lage))
                p.z = random.uniform(-0.8, 0.8)
            if not innerhalb_zelle(p, 0.5) or not frei(p, r + 0.25):
                continue
            ret = bmesh.ops.create_icosphere(bm, subdivisions=2 if name == 'peroxisomen' else 3, radius=r,
                                             matrix=Matrix.Translation(p))
            if name == 'peroxisomen':   # feinkörnige Oberfläche, kein Kristallkern (menschliche Zelle)
                for v in ret['verts']:
                    v.co = p + (v.co - p) * (1 + 0.08 * noise.noise((v.co - p) * 9))
            BELEGT.append((p, r))
            gesetzt += 1
        print(name.upper(), gesetzt)
    for name, (bm, material) in netze.items():
        neues_objekt(name, bm, material, eltern)


# ==== HAUPTTEIL ====
wurzel = bpy.data.objects.new('zelle', None)
bpy.context.scene.collection.objects.link(wurzel)
for name in IDS:
    leer = bpy.data.objects.new(name, None)
    leer['schicht'] = name
    bpy.context.scene.collection.objects.link(leer)
    leer.parent = wurzel
    if name in BAU:
        BAU[name](leer)

dreiecke = {}
for ob in bpy.data.objects:
    if ob.type == 'MESH':
        dreiecke[ob.parent.name] = dreiecke.get(ob.parent.name, 0) + sum(len(p.vertices) - 2 for p in ob.data.polygons)
print('DREIECKE', dreiecke, 'GESAMT', sum(dreiecke.values()))

for ob in bpy.data.objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(RAW), export_format='GLB', use_selection=True, export_extras=True,
                          export_cameras=False, export_lights=False, export_animations=False,
                          export_yup=True, export_apply=True)
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
print('ZELLE-EXPORT OK', RAW)
