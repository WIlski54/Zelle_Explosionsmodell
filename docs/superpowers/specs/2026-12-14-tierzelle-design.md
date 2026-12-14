# Tierische Zelle – 3D-Explosionsmodell (Entwurf)

Stand: 14.12.2026 · freigegeben in vier Abschnitten durch Stephan

## Ziel

Ein frei dreh- und zoombares 3D-Modell einer tierischen Zelle für **Biologie EF/Q1**
(Inhaltsfeld Zellbiologie). Die Zelle öffnet sich per Mausrad bzw. Zwei-Finger-Geste
stufenlos zu einem **senkrechten Stapel** ihrer Bestandteile. Namen, Erklärtafeln und
Bewegungsabläufe sind zuschaltbar. Zwei Organellen lassen sich in einer **Detailebene**
genauer betrachten. Vorbild für Technik und Bedienung ist das Projekt Honigbiene
(`C:\Users\Admin\Documents\ChatGPT\Honigbiene`). Die Bildvorlage (KI-Grafik „Animal Cell“)
dient nur als Stilvorbild; sie wird nicht nachgebaut, weil sie fachliche Fehler enthält.

Entscheidungen: Oberstufe EF/Q1 · senkrechter Stapel · Stil wie die Vorlage (dunkel,
leuchtend, halbtransparent, mit Hinweis „Farben sind künstlich“) · Modell aus Blender-Skript
plus Three.js · Veröffentlichung wie die Biene (Vite, GitHub Pages, einbettbar).

## 1. Inhalt und Stapelreihenfolge

**Zusammengesetzt** liegt alles an der fachlich richtigen Stelle: Kern leicht außermittig;
raues ER setzt an der äußeren Kernmembran an; Golgi-Apparat und Zentrosom liegen kernnah;
Mikrotubuli strahlen vom Zentrosom zur Peripherie; Aktinkortex unter der Plasmamembran.

**Stapel beim Öffnen** (oben → unten):

| Nr. | Schicht | Inhalt |
|---|---|---|
| 1 | Plasmamembran oben | Membranproteine, Glykokalyx |
| 2 | Zytoskelett | Aktinfilamente, Intermediärfilamente, Mikrotubuli; freie Ribosomen |
| 3 | Zellkern | Kernhülle (Doppelmembran) mit Kernporen; aufgeschnitten: Chromatin, Nukleolus |
| 4 | Raues ER | einzige Schicht, die sich von ihrer Verbindung löst; Schild: „in der Zelle mit der Kernhülle verbunden“ |
| 5 | Glattes ER | tubuläres Netz |
| 6 | Golgi-Apparat | Zisternenstapel mit cis-/trans-Seite, abschnürende Vesikel |
| 7 | Mitochondrien | mit Cristae |
| 8 | Lysosomen, Peroxisomen, Endosomen | unterscheidbar gestaltet |
| 9 | Zentrosom | zwei rechtwinklige Zentriolen (9 × 3 Mikrotubuli), perizentrioläres Material |
| 10 | Plasmamembran unten | Schale mit Zytosol |

**Erklärtexte** auf Oberstufenniveau: Bau, Funktion, Fachbegriffe, Lehrplanbezug
(z. B. Mitochondrium → Endosymbiontentheorie: Doppelmembran, ringförmige DNA,
bakterienähnliche Ribosomen – bei Säugern 55S, nicht 70S). Maßstabsbalken; Hinweis „Farben sind künstlich“.

**Fachgrundlage:** Alle Zahlen, Größen und Texte stehen im Steckbrief
`docs/steckbrief-tierzelle.md` (aus der Recherche `docs/recherche-tierzelle.md`)
und müssen vor dem Modellbau freigegeben sein.

**Detailebene** (Organell antippen → „Hineinzoomen“), erste Fassung:
- **Biomembran** (Fluid-Mosaik-Modell)
- **Mitochondrium im Schnitt**

Später möglich: Kernpore, Golgi im Detail, weitere.

## 2. Bedienung und Bewegungen

**Aus der Biene übernommen**
- Mausrad / zwei Finger parallel: stufenlos öffnen und schließen
- Pinch: zoomen um den Fingermittelpunkt; Ziehen: drehen; rechte Maustaste oder Strg + Ziehen: verschieben
- Voreinstellungen *Zelle*, *Halb offen*, *Stapel*; Regler; „Abspielen“ (langsame Fahrt)
- Bedienkasten einklappbar; Touchziele ≥ 44 px

**Neu**
- Schalter **Namen**: Schilder blenden sanft ein; im Stapel seitlich mit Führungslinien
- Schalter **Bewegung**: alle Abläufe gemeinsam; Menü für einzelne Abläufe
- **Antippen** eines Organells: Hervorhebung, Rest abgeblendet, Erklärtafel rechts;
  bei Membran und Mitochondrium zusätzlich „Hineinzoomen“

**Bewegungsabläufe der ersten Fassung** (verlangsamt; echte Geschwindigkeiten in der Tafel)
1. Sekretion: Vesikel vom rauen ER → Golgi (cis → trans) → an Mikrotubulus zur Membran → Exozytose
2. Endozytose: Membraneinstülpung → Vesikel → Endosom → Fusion mit Lysosom
3. Kernporen: Teilchen hinein und hinaus (mRNA, Ribosomen-Untereinheiten nach außen)
4. Mitochondrien: langsames Wandern entlang der Mikrotubuli, leichte Formänderung
5. Zytoplasma: Brown'sche Bewegung von Ribosomen und kleinen Teilchen

**Detailansichten**
- Biomembran: Lipiddoppelschicht, Cholesterin, integrale/periphere Proteine, Glykokalyx;
  Lipide bewegen sich seitlich („fluid“)
- Mitochondrium: äußere/innere Membran, Cristae, Matrix, ringförmige DNA, bakterienähnliche Ribosomen (55S), ATP-Synthase
- „Zurück zur Zelle“ stellt Öffnung, Drehung und Zoom unverändert wieder her

## 3. Technik und Projektaufbau

Ordner `D:\KI Projekte\Modellwelten\Tierzelle`, eigenes Git-Repository.

**Modell (Blender 5.1, Skript `model/build_zelle.py`)**
- Große Formen als GLB; jede Schicht ein eigener benannter Knoten (`kern`, `rer`, `golgi`, `mito_01` …)
- Detailansichten als eigene, nachgeladene Dateien `detail_membran.glb`, `detail_mito.glb`
- Komprimierung wie bei der Biene (`model/optimize.mjs`); Ziel Hauptmodell < 5 MB

**Viewer (Vite + Three.js)**, je Modul eine Aufgabe:

| Modul | Aufgabe |
|---|---|
| `gestures.js`, `motion.js` | aus der Biene übernommen |
| `stapel.js` | Tabelle: Zielposition jeder Schicht im geöffneten Zustand |
| `teile.js` | Teileliste: Name, Fachbegriff, Erklärtext, Quelle (einzige Stelle für Fachtexte) |
| `schilder.js`, `hervorheben.js` | aus der Biene, angepasst |
| `instanzen.js` | Ribosomen, Vesikel, Teilchen als Instanzen |
| `zytoskelett.js` | Filamente prozedural |
| `ablaeufe/*.js` | je Bewegungsablauf ein Modul mit start/stop |
| `detail.js` | Wechsel in Detailansicht und zurück |
| `protokoll.js` | `?embed=1` und `postMessage`-Steuerung (z. B. „öffne bis Golgi“, „zeige Exozytose“) |

**Leistung am iPad:** Bloom nur, wenn das Gerät es schafft; Transparenz sparsam; automatische
einfachere Darstellung bei schwacher Grafik.

**Veröffentlichung:** `npm run build`, GitHub Pages; Repository anlegen und pushen nur nach Freigabe.

## 4. Prüfung und Bauschritte

**Fachprüfung:** Jeder Text und jede Zahl in `teile.js` mit Quelle (OpenStax, Alberts/Cooper
via NCBI, BioNumbers). Steckbrief vorab zur Freigabe. Unabhängiger Prüfdurchgang am Ende
(Größenverhältnisse, ER–Kernhülle, Golgi cis/trans, Zentriolen 9 × 3).

**Technische Tests** (`node --test`): Gesten, Öffnungsgrad, Stapelpositionen, Vollständigkeit
der Teileliste (jeder Modellknoten hat einen Eintrag), Protokoll. Browsertest im eingebauten
Browser (Desktop- und iPad-Format) mit Screenshots. Echter iPad-Test durch Stephan
(`npm run dev:tablet`).

**Bauschritte** (nach jedem ein sichtbares Zwischenergebnis)
1. Steckbrief → Freigabe
2. Grundgerüst: Viewer aus der Biene, Platzhalterformen; Stapel, Gesten, Schilder testbar
3. Blender-Modell Schicht für Schicht, Renderprobe zum Stilabgleich
4. Zytoskelett, Kleinteile, Material und Licht
5. Erklärtafeln und Namen
6. Bewegungsabläufe
7. Detailansichten Membran und Mitochondrium
8. Tests, Fachprüfung, Veröffentlichung nach Freigabe

**Nicht in der ersten Fassung:** Aufgaben/Arbeitsblatt, Mitose, Detailansichten Kernpore und
Golgi. Die Steuerung per `protokoll.js` und die Detailebene sind dafür vorbereitet.
