/* ============================================================
   PIXEL ARENA — Die drei Kampfplätze
   ------------------------------------------------------------
   Jede Arena wird beim Start einmal Pixel für Pixel in eine
   Leinwand gemalt und danach nur noch kopiert. Bewegte Teile
   (Fackeln, Publikum, Staub) kommen jedes Bild frisch dazu.

   Der Boden liegt überall auf derselben Höhe und die Wände
   stehen überall gleich weit auseinander — nur die Podeste
   unterscheiden sich. So ist keine Arena von sich aus im Vorteil.
   ============================================================ */

const BREITE = 480, HOEHE = 270;
const BODEN = 222;
const WAND_L = 18, WAND_R = 462;

const ARENEN = (() => {

  /* Zufall mit festem Samen — die Arena sieht bei allen gleich aus. */
  function zufall(samen) {
    let a = samen >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const px = (c, f, x, y, b = 1, h = 1) => { c.fillStyle = f; c.fillRect(x | 0, y | 0, b | 0, h | 0); };

  /* Farbverlauf in harten Streifen — sieht pixeliger aus als ein weicher */
  function streifen(c, x, y, b, h, oben, unten, stufen = 7) {
    const zerlegen = (f) => [parseInt(f.substr(1, 2), 16), parseInt(f.substr(3, 2), 16), parseInt(f.substr(5, 2), 16)];
    const [r1, g1, b1] = zerlegen(oben), [r2, g2, b2] = zerlegen(unten);
    const sh = h / stufen;
    for (let i = 0; i < stufen; i++) {
      const t = i / (stufen - 1);
      const f = `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
      px(c, f, x, y + i * sh, b, Math.ceil(sh) + 1);
    }
  }

  /* Streumuster an der Kante zweier Flächen — der klassische Pixel-Trick */
  function sprenkeln(c, farbe, x, y, b, h, dichte, rnd) {
    for (let i = 0; i < b * h * dichte; i++) px(c, farbe, x + rnd() * b, y + rnd() * h);
  }

  function steinwand(c, x, y, b, h, dunkel, mittel, hell, fuge, rnd) {
    px(c, mittel, x, y, b, h);
    const sh = 9;
    for (let r = 0; r * sh < h; r++) {
      const versatz = (r % 2) * 11;
      px(c, fuge, x, y + r * sh, b, 1);
      for (let sx = x - versatz; sx < x + b; sx += 22) {
        const bx = Math.max(x, sx);
        px(c, fuge, bx, y + r * sh, 1, Math.min(sh, y + h - (y + r * sh)));
        // leichte Aufhellung / Abdunklung je Stein
        const t = rnd();
        if (t > 0.72) px(c, hell, bx + 1, y + r * sh + 1, Math.min(20, x + b - bx - 1), 2);
        else if (t < 0.24) px(c, dunkel, bx + 1, y + r * sh + sh - 3, Math.min(20, x + b - bx - 1), 2);
      }
    }
  }

  /* ============================================================
     1 — KOLOSSEUM
     ============================================================ */
  function kolosseum(c) {
    const rnd = zufall(1101);

    streifen(c, 0, 0, BREITE, 150, '#5aa8d8', '#bfe0ee', 9);            // Himmel
    px(c, '#f6e7a8', 0, 0, BREITE, 0);                                   // (Platzhalter)

    // Sonne
    for (let y = -9; y <= 9; y++) for (let x = -9; x <= 9; x++)
      if (x * x + y * y <= 81) px(c, (x * x + y * y > 56) ? '#f4de92' : '#fdf3c4', 392 + x, 40 + y);

    // Wolken
    const wolke = (wx, wy, s) => {
      for (let i = 0; i < 5; i++) {
        const bx = wx + i * s * 3, b = s * 6 - Math.abs(i - 2) * s;
        px(c, '#eef6fb', bx, wy - Math.abs(i - 2) * 2, b, s * 3);
        px(c, '#cfe2ee', bx, wy - Math.abs(i - 2) * 2 + s * 3, b, s);
      }
    };
    wolke(60, 36, 3); wolke(230, 22, 2); wolke(300, 58, 2);

    // Ränge mit Publikum
    px(c, '#8f7c5c', 0, 96, BREITE, 12);
    for (let r = 0; r < 4; r++) {
      const y = 100 + r * 11;
      px(c, r % 2 ? '#a08a63' : '#96805a', 0, y, BREITE, 11);
      px(c, '#6f5c40', 0, y + 10, BREITE, 1);
      for (let x = 4; x < BREITE; x += 6 + ((r * 3) % 3)) {
        const t = rnd();
        const f = t < 0.2 ? '#c1543f' : t < 0.4 ? '#4a6ea8' : t < 0.6 ? '#c8a24a' : t < 0.8 ? '#7a5a92' : '#d8cbb0';
        px(c, f, x + (r % 2), y + 2, 3, 5);
        px(c, '#3a2c22', x + (r % 2), y + 1, 3, 1);
      }
    }

    // Arkadenmauer
    const my = 144;
    steinwand(c, 0, my, BREITE, BODEN - my, '#7e6c4e', '#a8946c', '#c3b088', '#6a5940', rnd);
    for (let ax = 12; ax < BREITE; ax += 62) {
      const b = 34, h = 46, y = my + 16;
      px(c, '#3b3227', ax, y, b, h);
      for (let i = 0; i <= b / 2; i++) {           // Rundbogen
        const dy = Math.round(Math.sqrt(Math.max(0, (b / 2) ** 2 - (i - 0) ** 2)));
        px(c, '#3b3227', ax + b / 2 - i, y - dy, 1, dy + 1);
        px(c, '#3b3227', ax + b / 2 + i, y - dy, 1, dy + 1);
      }
      px(c, '#241d17', ax + 3, y + 4, b - 6, h - 4);
      px(c, '#c3b088', ax - 2, y + h - 2, b + 4, 3);
    }

    // Sandboden
    px(c, '#d6b87e', 0, BODEN, BREITE, HOEHE - BODEN);
    streifen(c, 0, BODEN, BREITE, 20, '#e0c68e', '#b9985f', 6);
    sprenkeln(c, '#c9a86e', 0, BODEN, BREITE, HOEHE - BODEN, 0.06, rnd);
    sprenkeln(c, '#eddaae', 0, BODEN, BREITE, HOEHE - BODEN, 0.04, rnd);
    px(c, '#8f7449', 0, BODEN, BREITE, 1);
    // Blutflecken im Sand — die Arena hat Geschichte
    for (let i = 0; i < 7; i++) {
      const bx = 40 + rnd() * 400, by = BODEN + 6 + rnd() * 30;
      for (let j = 0; j < 14; j++) px(c, '#8f4436', bx + rnd() * 16 - 8, by + rnd() * 6 - 3, 1 + (rnd() * 2 | 0), 1);
    }
  }

  /* ============================================================
     2 — BURGHOF
     ============================================================ */
  function burghof(c) {
    const rnd = zufall(2202);

    streifen(c, 0, 0, BREITE, 120, '#2c2c58', '#d9764a', 10);            // Abendhimmel
    streifen(c, 0, 100, BREITE, 40, '#d9764a', '#f0b070', 5);

    // Mond
    for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) {
      const d = x * x + y * y;
      if (d <= 64 && (x + 3) * (x + 3) + y * y > 52) px(c, d > 46 ? '#d8d2c0' : '#f2eede', 96 + x, 34 + y);
    }
    for (let i = 0; i < 60; i++) px(c, '#cfd6ea', rnd() * BREITE, rnd() * 84);

    // ferne Türme
    const turm = (tx, tb, th) => {
      px(c, '#2a2733', tx, 130 - th, tb, th);
      px(c, '#201e28', tx, 130 - th, tb, 2);
      for (let z = 0; z < tb; z += 8) px(c, '#2a2733', tx + z, 130 - th - 5, 5, 5);
      px(c, '#3a3444', tx + 1, 130 - th + 6, 2, th - 6);
      for (let f = 0; f < 3; f++) px(c, '#e8a44a', tx + tb / 2 - 1, 130 - th + 16 + f * 18, 3, 5);
    };
    turm(24, 26, 84); turm(400, 30, 96); turm(300, 20, 62);

    // Burgmauer im Rücken
    const my = 126;
    steinwand(c, 0, my, BREITE, BODEN - my, '#33313d', '#4c4a58', '#63616f', '#26242e', rnd);
    for (let z = 0; z < BREITE; z += 16) { px(c, '#4c4a58', z, my - 8, 10, 8); px(c, '#26242e', z, my - 8, 10, 1); }

    // Tor
    px(c, '#1a1720', 206, 158, 68, 64);
    for (let i = 0; i <= 34; i++) {
      const dy = Math.round(Math.sqrt(Math.max(0, 34 * 34 - i * i)));
      px(c, '#1a1720', 240 - i, 158 - dy, 1, dy + 1);
      px(c, '#1a1720', 240 + i, 158 - dy, 1, dy + 1);
    }
    px(c, '#4a3524', 210, 162, 60, 60);
    for (let z = 0; z < 60; z += 7) px(c, '#33251a', 210 + z, 162, 1, 60);
    for (const y of [172, 196, 214]) { px(c, '#6a6a76', 210, y, 60, 3); for (let z = 4; z < 60; z += 12) px(c, '#9a9aa6', 210 + z, y, 2, 3); }

    // Banner
    const banner = (bx, f1, f2) => {
      px(c, '#6a6a76', bx - 1, 140, 14, 2);
      px(c, f1, bx, 142, 12, 34);
      px(c, f2, bx + 4, 146, 4, 12);
      px(c, f2, bx + 2, 158, 8, 3);
      px(c, f1, bx, 176, 4, 4); px(c, f1, bx + 8, 176, 4, 4);
    };
    banner(64, '#8f2f2f', '#d9a441'); banner(390, '#2f4f8f', '#d9a441');
    banner(150, '#2f6f45', '#d9a441'); banner(320, '#6a2f8f', '#d9a441');

    // Hofpflaster
    px(c, '#54525e', 0, BODEN, BREITE, HOEHE - BODEN);
    for (let r = 0; r * 10 < HOEHE - BODEN + 10; r++) {
      const y = BODEN + r * 10, v = (r % 2) * 13;
      for (let x = -v; x < BREITE; x += 26) {
        const t = rnd();
        px(c, t > 0.7 ? '#605e6c' : t < 0.25 ? '#494753' : '#57555f', x, y, 25, 9);
        px(c, '#3b3945', x + 25, y, 1, 10);
      }
      px(c, '#3b3945', 0, y + 9, BREITE, 1);
    }
    px(c, '#2e2c38', 0, BODEN, BREITE, 1);
    // Moos in den Fugen
    sprenkeln(c, '#3c5a3a', 0, BODEN, BREITE, HOEHE - BODEN, 0.02, rnd);
  }

  /* ============================================================
     3 — KRYPTA
     ============================================================ */
  function krypta(c) {
    const rnd = zufall(3303);

    px(c, '#12101a', 0, 0, BREITE, HOEHE);
    streifen(c, 0, 0, BREITE, 130, '#1b1826', '#2a2436', 6);

    // Gewölbebögen an der Decke
    for (let ax = -20; ax < BREITE + 40; ax += 80) {
      for (let i = 0; i <= 40; i++) {
        const dy = Math.round(Math.sqrt(Math.max(0, 40 * 40 - i * i)) * 0.7);
        px(c, '#241f31', ax + 40 - i, 54 - dy, 1, 4);
        px(c, '#241f31', ax + 40 + i, 54 - dy, 1, 4);
      }
      px(c, '#2e2740', ax + 36, 0, 8, 26);
    }

    // Rückwand
    steinwand(c, 0, 60, BREITE, BODEN - 60, '#221e2c', '#332d42', '#413a52', '#191622', rnd);

    // Grabnischen
    for (let nx = 30; nx < BREITE - 40; nx += 96) {
      px(c, '#100e17', nx, 150, 40, 72);
      for (let i = 0; i <= 20; i++) {
        const dy = Math.round(Math.sqrt(Math.max(0, 400 - i * i)));
        px(c, '#100e17', nx + 20 - i, 150 - dy, 1, dy + 1);
        px(c, '#100e17', nx + 20 + i, 150 - dy, 1, dy + 1);
      }
      px(c, '#413a52', nx - 2, 150 - 22, 3, 94);
      px(c, '#413a52', nx + 39, 150 - 22, 3, 94);
      // Sarkophag in der Nische
      px(c, '#4a4358', nx + 6, 196, 28, 26);
      px(c, '#5d5570', nx + 6, 196, 28, 4);
      px(c, '#2b2637', nx + 12, 204, 16, 3);
      px(c, '#2b2637', nx + 18, 204, 4, 14);
    }

    // Säulen
    for (const sx of [122, 358]) {
      px(c, '#3d3650', sx, 40, 18, BODEN - 40);
      px(c, '#4c4462', sx + 1, 40, 5, BODEN - 40);
      px(c, '#282235', sx + 14, 40, 4, BODEN - 40);
      px(c, '#564d6e', sx - 3, 40, 24, 7);
      px(c, '#564d6e', sx - 3, BODEN - 9, 24, 9);
      px(c, '#2a2438', sx - 3, BODEN - 9, 24, 1);
    }

    // Boden aus großen Platten
    px(c, '#2b2637', 0, BODEN, BREITE, HOEHE - BODEN);
    for (let x = 0; x < BREITE; x += 40) {
      const t = rnd();
      px(c, t > 0.66 ? '#332d42' : t < 0.3 ? '#251f31' : '#2e2839', x, BODEN + 1, 39, HOEHE - BODEN);
      px(c, '#1b1724', x + 39, BODEN, 1, HOEHE - BODEN);
    }
    px(c, '#4a4260', 0, BODEN, BREITE, 1);
    px(c, '#1b1724', 0, BODEN + 1, BREITE, 1);

    // Knochen und Risse
    for (let i = 0; i < 12; i++) {
      const bx = 30 + rnd() * 420, by = BODEN + 12 + rnd() * 28;
      px(c, '#cdc7b4', bx, by, 7, 2);
      px(c, '#cdc7b4', bx - 1, by - 1, 2, 4); px(c, '#cdc7b4', bx + 6, by - 1, 2, 4);
    }
    for (let i = 0; i < 5; i++) {
      let cx = 40 + rnd() * 400, cy = BODEN + 4;
      for (let j = 0; j < 12; j++) { px(c, '#1b1724', cx, cy); cx += rnd() * 3 - 1.5; cy += rnd() * 2; }
    }
  }

  /* ============================================================
     Die Arenen selbst
     ============================================================ */

  const liste = [
    {
      id: 'kolosseum', name: 'Kolosseum', wo: 'im Kolosseum', untertitel: 'Sand, Sonne und zehntausend Zuschauer',
      malen: kolosseum, licht: '#f2dfa8',
      // Podeste: oben begehbar, von unten durchlässig
      podeste: [
        { x: 76,  y: 172, b: 62 },
        { x: 342, y: 172, b: 62 },
      ],
      fackeln: [],
      staub: { farbe: '#e8d5a6', anzahl: 26 },
    },
    {
      id: 'burghof', name: 'Burghof', wo: 'im Burghof', untertitel: 'Dämmerung über nassem Pflaster',
      malen: burghof, licht: '#e8a44a',
      podeste: [
        { x: 192, y: 168, b: 96 },
        { x: 46,  y: 190, b: 52 },
        { x: 382, y: 190, b: 52 },
      ],
      fackeln: [[26, 150], [454, 150]],
      staub: { farbe: '#f0b070', anzahl: 16 },
    },
    {
      id: 'krypta', name: 'Krypta', wo: 'in der Krypta', untertitel: 'Unter der Kapelle schläft niemand',
      malen: krypta, licht: '#6ad0a8',
      podeste: [
        { x: 52,  y: 176, b: 74 },
        { x: 354, y: 176, b: 74 },
        { x: 210, y: 134, b: 60 },
      ],
      fackeln: [[122, 96], [358, 96], [240, 120]],
      staub: { farbe: '#7fe0b4', anzahl: 20 },
    },
  ];

  const nach_id = {};
  liste.forEach(a => { nach_id[a.id] = a; });

  /* --- Einmal backen --------------------------------------- */
  let gebacken = false;
  function vorbereiten() {
    if (gebacken) return;
    for (const a of liste) {
      a.bild = SPR.leinwand(BREITE, HOEHE);
      const c = a.bild.getContext('2d');
      a.malen(c);
      // Podeste zeichnen
      for (const p of a.podeste) podestMalen(c, p, a.id);
      // kleines Vorschaubild für die Arena-Auswahl
      a.mini = SPR.leinwand(BREITE / 2, HOEHE / 2);
      const mc = a.mini.getContext('2d');
      mc.imageSmoothingEnabled = false;
      mc.drawImage(a.bild, 0, 0, BREITE / 2, HOEHE / 2);
    }
    gebacken = true;
  }

  function podestMalen(c, p, arena) {
    const h = 9;
    if (arena === 'kolosseum') {
      px(c, '#8f7449', p.x, p.y, p.b, h + 3);
      px(c, '#c3b088', p.x, p.y, p.b, 3);
      px(c, '#a8946c', p.x, p.y + 3, p.b, 4);
      px(c, '#6a5940', p.x, p.y + h + 1, p.b, 2);
      for (let z = 6; z < p.b; z += 14) px(c, '#6a5940', p.x + z, p.y + 3, 1, h - 1);
      // gebrochene Säulenstümpfe darunter
      px(c, '#a8946c', p.x + 8, p.y + h + 3, 12, BODEN - p.y - h - 3);
      px(c, '#8f7449', p.x + p.b - 20, p.y + h + 3, 12, BODEN - p.y - h - 3);
    } else if (arena === 'burghof') {
      px(c, '#3b3945', p.x, p.y, p.b, h + 3);
      px(c, '#6a6876', p.x, p.y, p.b, 3);
      px(c, '#54525e', p.x, p.y + 3, p.b, 5);
      for (let z = 0; z < p.b; z += 13) px(c, '#3b3945', p.x + z, p.y, 1, h);
      px(c, '#494753', p.x + 2, p.y + h + 2, p.b - 4, BODEN - p.y - h - 2);
      px(c, '#3b3945', p.x + 2, p.y + h + 2, 2, BODEN - p.y - h - 2);
    } else {
      px(c, '#1b1724', p.x, p.y, p.b, h + 3);
      px(c, '#564d6e', p.x, p.y, p.b, 3);
      px(c, '#3d3650', p.x, p.y + 3, p.b, 5);
      for (let z = 0; z < p.b; z += 16) px(c, '#282235', p.x + z, p.y, 1, h);
      px(c, '#332d42', p.x + 4, p.y + h + 2, 8, 30);
      px(c, '#332d42', p.x + p.b - 12, p.y + h + 2, 8, 30);
    }
  }

  /* --- Bewegtes: Fackeln, Staub, Publikum ------------------- */
  function beleben(ctx, arena, t) {
    // Fackeln
    for (const [fx, fy] of arena.fackeln) {
      px(ctx, '#4a3524', fx - 1, fy, 3, 12);
      const f = Math.sin(t * 0.19 + fx) * 0.5 + Math.sin(t * 0.41 + fx * 2) * 0.5;
      const h = 7 + f * 2;
      for (let i = 0; i < h; i++) {
        const w = Math.max(1, Math.round((h - i) * 0.5));
        const farbe = i < h * 0.35 ? '#fff0b4' : i < h * 0.7 ? '#f0a83c' : '#c04a24';
        px(ctx, farbe, fx - (w >> 1) + (i % 2 ? 0 : 1), fy - 2 - i, w, 1);
      }
      ctx.save();
      ctx.globalAlpha = 0.10 + Math.max(0, f) * 0.05;
      ctx.fillStyle = arena.licht;
      ctx.beginPath(); ctx.arc(fx, fy - 4, 34, 0, 7); ctx.fill();
      ctx.restore();
    }

    // Staub / Funken in der Luft
    const s = arena.staub;
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < s.anzahl; i++) {
      const sx = (i * 97 + t * (0.25 + (i % 5) * 0.08)) % BREITE;
      const sy = 40 + ((i * 53) % 170) + Math.sin(t * 0.02 + i) * 6;
      px(ctx, s.farbe, sx, sy);
    }
    ctx.globalAlpha = 1;

    // Publikum wogt
    if (arena.id === 'kolosseum') {
      for (let r = 0; r < 4; r++) {
        const y = 100 + r * 11;
        for (let x = 4; x < BREITE; x += 6) {
          const w = Math.sin((x * 0.06) + t * 0.05 - r * 0.4);
          if (w > 0.86) px(ctx, '#e8dcc0', x + (r % 2), y + 1, 3, 2);
        }
      }
    }
  }

  return { liste, nach_id, vorbereiten, beleben, BODEN, WAND_L, WAND_R };
})();
