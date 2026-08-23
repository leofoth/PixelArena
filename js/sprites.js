/* ============================================================
   PIXEL ARENA — Sprite-Werkstatt
   ------------------------------------------------------------
   Alle Grafiken entstehen hier im Code. Es gibt keine Bilddateien.

   Jedes Körperteil ist ein kleines Pixelraster aus Zeichen. Beim
   Start wird jedes Teil in 32 Drehstufen vorgerendert (Pixel für
   Pixel, ohne Weichzeichnen). Eine Figur wird dann Bild für Bild
   aus diesen gedrehten Teilen zusammengesetzt — wie eine
   Gliederpuppe. Dadurch bleiben die Kanten hart und die Bewegung
   sieht trotzdem echt aus.
   ============================================================ */

const SPR = (() => {

  const DREHSTUFEN = 32;                       // 11,25° je Stufe
  const SCHRITT = (Math.PI * 2) / DREHSTUFEN;

  /* --- Farbtafeln ------------------------------------------------ */
  const GRUND = {
    o: '#100b12',  // Umriss
    d: '#454b5c',  // Metall dunkel
    m: '#6f7789',  // Metall mittel
    M: '#9aa3b5',  // Metall hell
    h: '#e2e9f4',  // Glanz
    s: '#d8a273',  // Haut
    S: '#a9744d',  // Haut Schatten
    l: '#43301f',  // Leder dunkel
    L: '#6b4c30',  // Leder hell
    w: '#6b4a2c',  // Holz
    W: '#916b41',  // Holz hell
    g: '#d9a441',  // Gold
    r: '#a8342f',  // Rot
    b: '#2b1a10',  // sehr dunkles Braun
  };

  const TEAMS = {
    blau: { c: '#2f5fa8', C: '#5a90dd', k: '#1b3a6b' },
    rot:  { c: '#a8322f', C: '#dd5a54', k: '#631b1b' },
  };

  const farbtafel = (team) => Object.assign({}, GRUND, TEAMS[team] || TEAMS.blau);

  /* --- Hilfsmittel ----------------------------------------------- */

  // Macht alle Zeilen gleich lang, damit man beim Zeichnen nicht zählen muss.
  function raster(zeilen) {
    const breite = zeilen.reduce((b, z) => Math.max(b, z.length), 0);
    return zeilen.map(z => z.padEnd(breite, '.'));
  }

  function leinwand(b, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, b | 0); c.height = Math.max(1, h | 0);
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return c;
  }

  /* Dreht ein Zeichenraster um seinen Angelpunkt und malt es Pixel
     für Pixel in eine Leinwand. Für jedes Zielpixel wird zurück-
     gerechnet, welches Quellpixel dort liegt — so entstehen keine
     weichen Ränder. */
  function drehen(zeilen, tafel, ax, ay, winkel) {
    const h = zeilen.length, b = zeilen[0].length;
    const diag = Math.ceil(Math.hypot(b, h)) + 2;
    const c = leinwand(diag, diag);
    const ctx = c.getContext('2d');
    const bild = ctx.createImageData(diag, diag);
    const daten = bild.data;
    const zx = diag / 2, zy = diag / 2;
    const co = Math.cos(-winkel), si = Math.sin(-winkel);

    for (let y = 0; y < diag; y++) {
      for (let x = 0; x < diag; x++) {
        const dx = x - zx + 0.5, dy = y - zy + 0.5;
        const qx = Math.floor(dx * co - dy * si + ax + 0.5);
        const qy = Math.floor(dx * si + dy * co + ay + 0.5);
        if (qx < 0 || qy < 0 || qx >= b || qy >= h) continue;
        const z = zeilen[qy][qx];
        if (z === '.' || z === ' ') continue;
        const f = tafel[z];
        if (!f) continue;
        const i = (y * diag + x) * 4;
        daten[i]     = parseInt(f.substr(1, 2), 16);
        daten[i + 1] = parseInt(f.substr(3, 2), 16);
        daten[i + 2] = parseInt(f.substr(5, 2), 16);
        daten[i + 3] = 255;
      }
    }
    ctx.putImageData(bild, 0, 0);
    return { bild: c, ax: zx, ay: zy };   // Angelpunkt liegt in der Mitte
  }

  /* Backt ein Teil in alle Drehstufen. */
  function backen(zeilen, tafel, ax, ay) {
    const stufen = [];
    for (let i = 0; i < DREHSTUFEN; i++) stufen.push(drehen(zeilen, tafel, ax, ay, i * SCHRITT));
    return stufen;
  }

  const stufeVon = (winkel) => ((Math.round(winkel / SCHRITT) % DREHSTUFEN) + DREHSTUFEN) % DREHSTUFEN;

  function teilMalen(ctx, teil, winkel, x, y) {
    const s = teil[stufeVon(winkel)];
    ctx.drawImage(s.bild, Math.round(x - s.ax), Math.round(y - s.ay));
  }

  /* ============================================================
     Körperteile — alle nach UNTEN gezeichnet, Angelpunkt oben mitte
     ============================================================ */

  const T = {};

  T.kopf = {                                     // Angelpunkt: Hals unten
    z: raster([
      '..oCo',
      '.oCCco',
      '.oCcco',
      '.occco',
      '..ooooo',
      '.oMMMMMo',
      'oMhMMMMMo',
      'oMhMMMMdo',
      'oMMoooddo',
      'oMMMMMddo',
      'oMMMMMdMo',
      '.oMMMMMo',
      '..ooooo',
    ]), ax: 4, ay: 12,
  };

  T.rumpf = {                                    // Angelpunkt: Hüfte unten mitte
    z: raster([
      '.ooooooooo',
      'oMMMMMMMMMo',
      'oMhMMMMMMdo',
      'oMhMMMMMMdo',
      'oMMMMMMMMdo',
      'oMdMMMMMddo',
      'oMMMMMMMMdo',
      '.oMMMMMMdo',
      '.oMcccccdo',
      '.ocCcccdo',
      '..occccco',
      '..occcco',
    ]), ax: 5, ay: 11,
    hals: [5, 0], schulterH: [1, 2], schulterV: [9, 2],
  };

  T.becken = {
    z: raster([
      '.ooooooo',
      'olLLLLLlo',
      'olLllLLlo',
      '.olLLLlo',
      '..ooooo',
    ]), ax: 4, ay: 0,
    hueftH: [2, 4], hueftV: [6, 4],
  };

  T.oberschenkel = { z: raster(['.ooo', 'oMMMo', 'oMMdo', 'oMMdo', 'oMMdo', 'oMMdo', 'oMMdo', '.oMdo', '.oooo']), ax: 2, ay: 0, laenge: 8 };
  T.unterschenkel = { z: raster(['oMdo', 'oMdo', 'oMdo', 'oMdo', 'olLo', 'olLo', 'olLo', '.oo']), ax: 1, ay: 0, laenge: 7 };
  T.stiefel = { z: raster(['.oldo', 'olLLdo', 'olLLLdo', '.ooooo']), ax: 2, ay: 0 };

  T.oberarm = { z: raster(['oMMo', 'oMdo', 'oMdo', 'oMdo', 'oMdo', 'oMdo', '.oo']), ax: 1, ay: 0, laenge: 6 };
  T.unterarm = { z: raster(['oMMo', 'oMdo', 'olLo', 'olLo', 'olLo', '.oo']), ax: 1, ay: 0, laenge: 5 };
  T.hand = { z: raster(['oMMo', 'oMdo', '.oo']), ax: 1, ay: 0, laenge: 2 };

  /* ============================================================
     Waffen — nach RECHTS gezeichnet, Angelpunkt am Griff
     ============================================================ */

  const W = {};

  W.langschwert = {
    z: raster([
      '.......o',
      '.......o..ooooooooooooooo',
      '.gwwwggoooMMMMMMMMMMMMMMho',
      '.gwwwggohMMMMMMMMMMMMMMMMMo',
      '.gwwwggoooMMMMMMMMMMMMMMho',
      '.......o..ooooooooooooooo',
      '.......o',
    ]), ax: 4, ay: 3,
  };

  W.kriegshammer = {
    z: raster([
      '..............oooooo',
      '..............odddddo',
      '.wwwwwwwwwwwwodMMMMMdo',
      '.WwwwwwwwwwwwodMhMMMdo',
      '.wwwwwwwwwwwwodMMMMMdo',
      '..............odddddo',
      '..............oooooo',
    ]), ax: 2, ay: 3,
  };

  W.speer = {
    z: raster([
      '..............................o',
      '...........................ooMo',
      '.wwwwwwwwwwwwwwwwwwwwwwwwwoMMMMo',
      '.WwwwwwwwwwwwwwwwwwwwwwwwoMMhMMMo',
      '.wwwwwwwwwwwwwwwwwwwwwwwwwoMMMMo',
      '...........................ooMo',
      '..............................o',
    ]), ax: 3, ay: 3,
  };

  W.dolche = {
    z: raster([
      '....o',
      '.llogoooooooo',
      '.lLogMMMMMMMho',
      '.llogoooooooo',
      '....o',
    ]), ax: 2, ay: 2,
  };

  W.kurzschwert = {
    z: raster([
      '.....o',
      '.....o.oooooooooo',
      '.lllgoMMMMMMMMMho',
      '.lLlgohMMMMMMMMMMo',
      '.lllgoMMMMMMMMMho',
      '.....o.oooooooooo',
      '.....o',
    ]), ax: 3, ay: 3,
  };

  /* Schild — hängt am Nebenarm, Angelpunkt am Griff (Mitte) */
  W.schild = {
    z: raster([
      '..ooooo',
      '.odddddo',
      'odcccccdo',
      'odcCCCcdo',
      'odcCgCcdo',
      'odcCgCcdo',
      'odcCCCcdo',
      'odcccccdo',
      '.odcccdo',
      '..odddo',
      '...ooo',
    ]), ax: 4, ay: 5,
  };

  /* ============================================================
     Gebackene Teile je Team
     ============================================================ */

  const teile = {};   // teile[team].kopf, .waffen[id] …

  function teamBacken(team) {
    const tafel = farbtafel(team);
    const s = { waffen: {} };
    for (const k in T) s[k] = backen(T[k].z, tafel, T[k].ax, T[k].ay);
    for (const k in W) s.waffen[k] = backen(W[k].z, tafel, W[k].ax, W[k].ay);
    teile[team] = s;
  }

  /* ============================================================
     Winzige Pixelschrift (5×7) für Anzeigen im Bild
     ============================================================ */
  const SCHRIFT = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    B: ['11110', '10001', '11110', '10001', '10001', '10001', '11110'],
    C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '11110', '10000', '10000', '10000', '11111'],
    F: ['11111', '10000', '11110', '10000', '10000', '10000', '10000'],
    G: ['01111', '10000', '10000', '10011', '10001', '10001', '01111'],
    H: ['10001', '10001', '11111', '10001', '10001', '10001', '10001'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
    K: ['10001', '10010', '11100', '10010', '10010', '10001', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    S: ['01111', '10000', '01110', '00001', '00001', '10001', '01110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
    W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
    X: ['10001', '01010', '00100', '00100', '00100', '01010', '10001'],
    Y: ['10001', '01010', '00100', '00100', '00100', '00100', '00100'],
    Z: ['11111', '00010', '00100', '00100', '01000', '10000', '11111'],
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
    7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '01110', '10001', '10001', '10001', '01110'],
    9: ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ',': ['00000', '00000', '00000', '00000', '01100', '01100', '01000'],
    ';': ['00000', '01100', '01100', '00000', '01100', '01100', '01000'],
    ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
    ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
    "'": ['00100', '00100', '00000', '00000', '00000', '00000', '00000'],
    '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
    '&': ['01100', '10010', '01100', '01101', '10010', '10010', '01101'],
    '*': ['00000', '01010', '00100', '11111', '00100', '01010', '00000'],
    '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
    '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
    '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    '?': ['01110', '10001', '00010', '00100', '00100', '00000', '00100'],
    '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
    'Ä': ['01010', '01110', '10001', '11111', '10001', '10001', '10001'],
    'Ö': ['01010', '01110', '10001', '10001', '10001', '10001', '01110'],
    'Ü': ['01010', '00000', '10001', '10001', '10001', '10001', '01110'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  };

  function textBreite(t, abst = 1) { return t.length * (5 + abst) - abst; }

  /* Zeichen, für die es kein eigenes Muster gibt, auf ein vorhandenes
     abbilden — sonst erscheint überall ein Fragezeichen. */
  const ERSATZ = { '—': '-', '–': '-', '·': '.', '„': '"', '“': '"', '”': '"', '‚': ',', '’': "'", '‘': "'", 'ß': 'S' };

  function text(ctx, t, x, y, farbe = '#e2e9f4', abst = 1) {
    t = String(t).replace(/[—–·„“”‚’‘ß]/g, (z) => ERSATZ[z]).toUpperCase();
    ctx.fillStyle = farbe;
    let px = Math.round(x);
    for (const zeichen of t) {
      const g = SCHRIFT[zeichen] || SCHRIFT['?'];
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 5; c++)
          if (g[r][c] === '1') ctx.fillRect(px + c, Math.round(y) + r, 1, 1);
      px += 5 + abst;
    }
    return px;
  }

  function textMitte(ctx, t, mx, y, farbe, abst = 1) {
    text(ctx, t, Math.round(mx - textBreite(String(t), abst) / 2), y, farbe, abst);
  }

  /* ============================================================
     Öffentliche Schnittstelle
     ============================================================ */

  let bereit = false;
  function vorbereiten() {
    if (bereit) return;
    teamBacken('blau');
    teamBacken('rot');
    bereit = true;
  }

  return {
    vorbereiten, teile, teilMalen, T, W, backen, drehen, raster, leinwand,
    farbtafel, text, textMitte, textBreite, GRUND, TEAMS,
  };
})();
