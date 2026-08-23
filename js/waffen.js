/* ============================================================
   PIXEL ARENA — Die fünf mittelalterlichen Waffen
   ------------------------------------------------------------
   Alle Zeitangaben sind Bilder bei 60 Bildern je Sekunde.

     vor    = Ausholen (in dieser Zeit ist man verwundbar)
     aktiv  = Bilder, in denen die Waffe trifft
     nach   = Nachschwingen (man kann nichts tun)

   Grob gerechnet ergibt jede Waffe ähnlich viel Schaden je
   Sekunde. Der Unterschied liegt darin, WIE man ihn austeilt:

     Langschwert  ausgewogen, verzeiht Fehler
     Kriegshammer wenige, sehr harte Treffer — bricht Blocks
     Speer        hält auf Abstand, trifft aber schwach
     Dolche       viele Treffer, blutet nach, muss ganz nah ran
     Schwert+Schild schwächster Angriff, dafür echter Block und Parade

   ============================================================ */

const WAFFEN = {

  langschwert: {
    id: 'langschwert', name: 'Langschwert', kurz: 'SCHWERT',
    griff: 'zweihand', sprite: 'langschwert',
    tempo: 1.00, sprungKraft: 1.00, spruenge: 1,
    block: 0.35,            // so viel Schaden wird beim Blocken abgehalten
    farbe: '#9aa3b5',
    text: 'Der Allrounder. Mittlere Reichweite, mittleres Tempo, keine Schwäche. ' +
          'Der schwere Schlag von oben bricht die Hälfte jeder Deckung.',
    staerken: ['Ausgewogen', 'Schwerer Hieb durchdringt Block'],
    schwaechen: ['Nirgends herausragend'],
    leicht: { schaden: 26, vor: 8,  aktiv: 4, nach: 11, weite: 30, hoehe: 22, rueck: 2.6, ausdauer: 12 },
    schwer: { schaden: 48, vor: 18, aktiv: 5, nach: 20, weite: 33, hoehe: 30, rueck: 4.5, ausdauer: 26, durchschlag: 0.5 },
  },

  kriegshammer: {
    id: 'kriegshammer', name: 'Kriegshammer', kurz: 'HAMMER',
    griff: 'zweihand', sprite: 'kriegshammer',
    tempo: 0.82, sprungKraft: 0.92, spruenge: 1,
    block: 0.30,
    farbe: '#b0763a',
    text: 'Langsam und schwerfällig — aber zwei saubere Treffer entscheiden ' +
          'ein Duell. Der schwere Schlag ignoriert jede Deckung.',
    staerken: ['Höchster Einzelschaden', 'Schleudert weit zurück', 'Schwerer Schlag ignoriert Block'],
    schwaechen: ['Langsamste Bewegung', 'Sehr langes Ausholen'],
    leicht: { schaden: 42, vor: 13, aktiv: 5, nach: 16, weite: 30, hoehe: 26, rueck: 5.0, ausdauer: 20 },
    schwer: { schaden: 72, vor: 26, aktiv: 6, nach: 26, weite: 32, hoehe: 34, rueck: 8.0, ausdauer: 38, durchschlag: 1.0 },
  },

  speer: {
    id: 'speer', name: 'Speer', kurz: 'SPEER',
    griff: 'stange', sprite: 'speer',
    tempo: 0.95, sprungKraft: 1.00, spruenge: 1,
    block: 0.30,
    farbe: '#8f6a42',
    text: 'Fast doppelte Reichweite. Wer den Abstand hält, wird nie berührt — ' +
          'wer ihn verliert, hat verloren. Der schwere Stoß ist ein Satz nach vorn.',
    staerken: ['Weitaus größte Reichweite', 'Schneller Stich', 'Satz nach vorn'],
    schwaechen: ['Toter Winkel: ganz nah trifft der Speer nicht', 'Langsamer Stich'],
    leicht: { schaden: 26, vor: 10, aktiv: 4, nach: 13, weite: 52, hoehe: 14, rueck: 2.9, ausdauer: 12, mindest: 13 },
    schwer: { schaden: 48, vor: 16, aktiv: 6, nach: 22, weite: 58, hoehe: 16, rueck: 4.6, ausdauer: 26, satz: 5.5, mindest: 13 },
  },

  dolche: {
    id: 'dolche', name: 'Zwei Dolche', kurz: 'DOLCHE',
    griff: 'doppel', sprite: 'dolche',
    tempo: 1.10, sprungKraft: 1.06, spruenge: 2,
    block: 0.20,
    farbe: '#d65454',
    text: 'Der schnellste Kämpfer der Arena, dazu ein zweiter Sprung. ' +
          'Jeder Treffer setzt eine Wunde, die weiterblutet.',
    staerken: ['Schnellste Angriffe und Schritte', 'Doppelsprung', 'Wunden bluten nach'],
    schwaechen: ['Winzige Reichweite', 'Kaum Schaden je Treffer', 'Blockt fast nicht'],
    leicht: { schaden: 12, vor: 4,  aktiv: 3, nach: 8,  weite: 20, hoehe: 18, rueck: 1.2, ausdauer: 11, bluten: 5 },
    schwer: { schaden: 24, vor: 10, aktiv: 4, nach: 14, weite: 22, hoehe: 20, rueck: 2.0, ausdauer: 18, bluten: 14 },
  },

  schildschwert: {
    id: 'schildschwert', name: 'Schwert & Schild', kurz: 'SCHILD',
    griff: 'schild', sprite: 'kurzschwert',
    tempo: 0.90, sprungKraft: 0.95, spruenge: 1,
    block: 0.85, parade: 10, paradeStrafe: 42,
    farbe: '#5a90dd',
    text: 'Hält 85 % des Schadens ab. In den ersten Bildern des Blocks gelingt ' +
          'eine Parade — der Gegner taumelt und ist offen. Schwerer Schlag = Schildstoß.',
    staerken: ['Bester Block', 'Parade macht den Gegner offen', 'Schildstoß betäubt'],
    schwaechen: ['Schwächster Angriff', 'Langsam'],
    leicht: { schaden: 24, vor: 8,  aktiv: 4, nach: 11, weite: 27, hoehe: 20, rueck: 2.4, ausdauer: 11 },
    schwer: { schaden: 14, vor: 10, aktiv: 4, nach: 16, weite: 24, hoehe: 22, rueck: 6.5, ausdauer: 20, betaeubt: 34 },
  },
};

const WAFFEN_LISTE = ['langschwert', 'kriegshammer', 'speer', 'dolche', 'schildschwert'];
