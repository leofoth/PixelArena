# ⚔️ Pixel Arena

Ein pixeliger Zweikampf im Browser. Du schickst einem Freund über seine
**ID** eine Freundschaftsanfrage, forderst ihn zum Duell und schlägst dich
mit einer von fünf mittelalterlichen Waffen durch fünf Arenen.

Kein Build, kein Server, keine Abhängigkeiten — `index.html` im Browser
öffnen reicht. Alle Grafiken entstehen im Code; es gibt keine einzige
Bilddatei.

---

## Starten

Doppelklick auf `index.html`.

Es gibt zwei gleichwertige Fassungen:

| Datei | wofür |
|---|---|
| `index.html` + `css/` + `js/` | zum Weiterentwickeln — hier wird gearbeitet |
| `pixelarena-einzeldatei.html` | alles in **einer** Datei, zum Weitergeben und Hochladen |

Die Einzeldatei baut man nach jeder Änderung neu mit:

```bash
python3 bauen.py
```

Für das **Duell zu zweit** sollte die Seite über einen Webserver laufen
(WebRTC mag `file://` nicht überall). Am einfachsten:

```bash
python3 -m http.server 8123
```

Danach `http://localhost:8123` öffnen. Für ein Duell über das Internet
lade die Dateien irgendwo hoch, wo sie per `https://` erreichbar sind —
zum Beispiel GitHub Pages.

---

## Freunde und Duelle

Beim ersten Start bekommst du eine feste **ID** wie `K7QD-3M9F`. Sie
gehört zu deinem Browser und bleibt erhalten.

1. Gib deinem Freund deine ID (Knopf **KOPIEREN**).
2. Er trägt sie unter *Freunde* ein und schickt eine Anfrage.
3. Du nimmst an — ab jetzt kennt ihr euch dauerhaft und seht, wer online ist.
4. Wer auf **DUELL** drückt, ist **Gastgeber** und bestimmt **Modus und Arena**.

> Eine Freundschaftsanfrage erreicht nur jemanden, der Pixel Arena
> gerade offen hat. Löschst du deine Browserdaten, bekommst du eine neue ID.

Die Verbindung läuft direkt von Browser zu Browser (WebRTC über den
öffentlichen PeerJS-Vermittler). Der Gastgeber rechnet den Kampf und
schickt Momentaufnahmen, der Gast schickt seine Tasten — so können die
beiden Spiele nicht auseinanderlaufen.

Ohne Freund: **Übung gegen den Computer**.

---

## Die drei Modi

| Modus | Leben | Ablauf |
|---|---|---|
| **Wankel** | 500 je Kämpfer | Ein einziger Kampf auf der Arena des Gastgebers. Wer zuerst fällt, verliert. |
| **Knockout** | 150 je Runde | Bis zu drei Runden, **jede auf einer anderen Arena**. Wer zwei Runden holt, gewinnt (2:0 oder 2:1). |
| **Random-Duell** | 500 je Kämpfer | Waffe und Arena werden für beide **ausgelost**. Man erfährt erst beim Anpfiff, womit und wo man kämpft. Auch dieselbe Waffe auf beiden Seiten ist möglich. |

---

## Die fünf Arenen

Bei den ersten drei liegen Boden und Wände gleich — nur die Podeste
unterscheiden sich, damit keine von sich aus im Vorteil ist. Die letzten
beiden ändern bewusst die Regeln.

- **Kolosseum** — Sand, Sonne, zehntausend Zuschauer. Zwei Säulenstümpfe als Podeste.
- **Burghof** — Dämmerung über nassem Pflaster. Breites Podest in der Mitte, zwei Simse außen.
- **Krypta** — Fackeln, Sarkophage, drei Ebenen.
- **Mond** — nur 55 % Schwerkraft: Sprünge tragen **122 statt 65 Pixel** hoch, und
  man sinkt spürbar langsamer zurück. Lange Flugbahnen, viel Zeit in der Luft.
- **Air Fight** — eine Plattform über den Wolken, **kein Boden und keine Wände**.
  Wer heruntergestoßen wird, ist sofort tot. Rückstoß wird hier zur stärksten
  Waffe: Der Kriegshammer gewinnt Duelle, ohne die Lebensleiste anzurühren.

Podeste sind **nur von oben** begehbar — von unten springst du hindurch.

---

## Die fünf Waffen

Alle fünf sind ungefähr gleich stark; sie teilen ihren Schaden nur sehr
unterschiedlich aus.

| Waffe | Stärke | Schwäche |
|---|---|---|
| **Langschwert** | ausgewogen; schwerer Hieb durchdringt den halben Block | nirgends herausragend |
| **Kriegshammer** | höchster Einzelschaden, schleudert weit; schwerer Schlag ignoriert jede Deckung | langsamste Bewegung, sehr langes Ausholen |
| **Speer** | mit Abstand größte Reichweite, Satz nach vorn | toter Winkel: ganz nah trifft er gar nicht |
| **Zwei Dolche** | schnellste Schläge, Doppelsprung, Wunden bluten nach | winzige Reichweite, kaum Schaden je Treffer, blockt fast nicht |
| **Schwert & Schild** | hält 85 % ab, Parade macht den Gegner offen, Schildstoß betäubt | schwächster Angriff, langsam |

Nachgemessen mit `Bot gegen Bot`, 12 Durchgänge je Paarung und Richtung:
Siegquoten zwischen **46 % und 53 %** — die Waffen stehen sich also
tatsächlich in nichts nach. Im Air Fight gilt das nicht: Dort entscheidet
in rund zwei von drei Duellen ein Absturz, und schwerer Rückstoß schlägt
alles andere.

---

## Steuerung

| Taste | Wirkung |
|---|---|
| `A` `D` | gehen (auch Pfeiltasten) |
| `W` | springen — mit Dolchen zweimal |
| `J` | leichter Angriff — schnell, wenig Schaden |
| `K` | schwerer Angriff — langsam, hart |
| `L` | blocken (gedrückt halten) |
| `Leertaste` | weiter nach dem Kampf |
| `Esc` | Duell verlassen |

---

## Worauf es im Kampf ankommt

- **Ausdauer** (gelber Balken) zahlt jeden Angriff und jedes Blocken.
  Ist sie leer, fällt deine Deckung und du stehst offen da.
- **Blocken** wirkt nur in die Richtung, in die du schaust.
- **Parade:** Wer Schwert & Schild trägt und im richtigen Moment blockt,
  lässt den Gegner taumeln.
- **Zähigkeit:** Wer *schwer* ausholt, lässt sich nicht aus dem Schlag
  hacken — die Antwort darauf ist der Schildstoß.
- **Losreißen:** Nach dem dritten Treffer in Folge reißt man sich los und
  ist kurz unverwundbar. Niemand kann festgenagelt werden.
- **Blutungen** der Dolche wirken weiter, auch außer Reichweite.

---

## Dateien

| Datei | Zweck |
|---|---|
| `index.html` | Aufbau aller Menüs |
| `css/style.css` | Aussehen der Menüs |
| `js/sprites.js` | Pixelteile, Drehung, Pixelschrift |
| `js/figur.js` | Skelett, Posen, Animationen |
| `js/waffen.js` | die fünf Waffen — **hier stellst du die Balance ein** |
| `js/arenen.js` | die drei Arenen, komplett im Code gemalt |
| `js/kampf.js` | Kampfregeln (rechnet, zeichnet nichts) |
| `js/anzeige.js` | Darstellung, Funken, Anzeigen |
| `js/netz.js` | Freunde, IDs, Verbindung |
| `js/spiel.js` | Ablauf und Schleife |
| `bauen.py` | packt alles in `pixelarena-einzeldatei.html` |

Willst du etwas an der Balance ändern, brauchst du nur `js/waffen.js`.
Alle Zeiten dort sind Bilder bei 60 Bildern je Sekunde.
