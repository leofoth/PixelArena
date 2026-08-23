/* ============================================================
   PIXEL ARENA — Darstellung
   ------------------------------------------------------------
   Zeichnet ausschließlich. Alles, was hier passiert, ist bei
   Gastgeber und Gast unabhängig — es darf den Kampf nicht
   beeinflussen.
   ============================================================ */

const ANZEIGE = (() => {

  let teilchen = [];
  let zahlen = [];
  let ruck = 0, ruckX = 0, ruckY = 0;
  let blitzSchirm = 0;

  const zuf = (a, b) => a + Math.random() * (b - a);

  function zuruecksetzen() { teilchen = []; zahlen = []; ruck = 0; blitzSchirm = 0; }

  /* ---------- Teilchen aus Spielereignissen ---------- */

  function ereignis(ev, m) {
    if (ev.t === 'treffer') {
      const n = ev.geblockt ? 9 : 16;
      for (let i = 0; i < n; i++) {
        const a = zuf(-Math.PI, Math.PI);
        teilchen.push({
          x: ev.x, y: ev.y, vx: Math.cos(a) * zuf(0.6, 3.4) + ev.blick * 1.2, vy: Math.sin(a) * zuf(0.6, 2.6) - 0.6,
          leben: zuf(12, 26), max: 26, g: 0.16,
          farbe: ev.geblockt ? ['#fff0b4', '#f0c060', '#c8a24a'] : ['#f4f8ff', '#d8484a', '#9a2a2c'],
        });
      }
      zahlen.push({ x: ev.x, y: ev.y - 6, wert: ev.geblockt ? 'BLOCK' : Math.round(ev.kraft), leben: 44, geblockt: ev.geblockt });
      ruck = Math.min(7, ruck + (ev.geblockt ? 1.4 : 1.2 + ev.kraft * 0.055));
      if (!ev.geblockt && ev.kraft >= 40) blitzSchirm = 4;
    }
    if (ev.t === 'parade') {
      for (let i = 0; i < 22; i++) {
        const a = zuf(-Math.PI, Math.PI);
        teilchen.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * zuf(1, 4), vy: Math.sin(a) * zuf(1, 3), leben: zuf(14, 30), max: 30, g: 0.05, farbe: ['#ffffff', '#bfe0ee', '#5a90dd'] });
      }
      zahlen.push({ x: ev.x, y: ev.y - 8, wert: 'PARADE', leben: 54, gut: true });
      ruck = Math.min(8, ruck + 3);
      blitzSchirm = 3;
    }
    if (ev.t === 'bruch') {
      zahlen.push({ x: ev.x, y: ev.y - 8, wert: 'DECKUNG WEG', leben: 60, geblockt: true });
      for (let i = 0; i < 14; i++) teilchen.push({ x: ev.x, y: ev.y, vx: zuf(-2.5, 2.5), vy: zuf(-3, -0.4), leben: zuf(16, 30), max: 30, g: 0.2, farbe: ['#d9a441', '#a8946c'] });
    }
    if (ev.t === 'blut') {
      for (let i = 0; i < 4; i++) teilchen.push({ x: ev.x + zuf(-4, 4), y: ev.y, vx: zuf(-0.7, 0.7), vy: zuf(-0.4, 0.8), leben: zuf(20, 40), max: 40, g: 0.22, farbe: ['#a8342f', '#7a1f1c'] });
    }
    if (ev.t === 'staub') {
      for (let i = 0; i < 9; i++) teilchen.push({ x: ev.x + zuf(-6, 6), y: ev.y - 1, vx: zuf(-1.4, 1.4), vy: zuf(-1.1, -0.1), leben: zuf(10, 22), max: 22, g: 0.04, farbe: ['#d8d2c0', '#a8946c'] });
    }
    if (ev.t === 'luftsprung') {
      for (let i = 0; i < 12; i++) { const a = zuf(0, Math.PI); teilchen.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * 2, vy: Math.abs(Math.sin(a)) * 1.6, leben: zuf(8, 18), max: 18, g: 0.02, farbe: ['#e2e9f4', '#9aa3b5'] }); }
    }
    if (ev.t === 'sturz') {
      // Ins Nichts gefallen — ein Wisch nach unten statt einer Blutwolke
      for (let i = 0; i < 26; i++) {
        teilchen.push({
          x: ev.x + zuf(-8, 8), y: ev.y - zuf(0, 30),
          vx: zuf(-1.2, 1.2), vy: zuf(1.5, 5), leben: zuf(18, 40), max: 40, g: 0.1,
          farbe: ['#ffffff', '#cfe2ee', '#9aa3b5'],
        });
      }
      zahlen.push({ x: ev.x, y: ev.y - 40, wert: 'ABGESTUERZT', leben: 70, geblockt: true });
      ruck = 7; blitzSchirm = 4;
    }
    if (ev.t === 'losgerissen') {
      for (let i = 0; i < 16; i++) {
        const a = zuf(-Math.PI, Math.PI);
        teilchen.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * 3, vy: Math.sin(a) * 2.4, leben: zuf(10, 22), max: 22, g: 0.03, farbe: ['#ffffff', '#8fe0ff'] });
      }
      zahlen.push({ x: ev.x, y: ev.y - 8, wert: 'LOSGERISSEN', leben: 40, gut: true });
    }
    if (ev.t === 'tod') {
      for (let i = 0; i < 30; i++) { const a = zuf(-Math.PI, Math.PI); teilchen.push({ x: ev.x, y: ev.y, vx: Math.cos(a) * zuf(1, 4.5), vy: Math.sin(a) * zuf(1, 3.5) - 1, leben: zuf(24, 52), max: 52, g: 0.2, farbe: ['#d8484a', '#a8342f', '#f4f8ff'] }); }
      ruck = 9; blitzSchirm = 6;
    }
  }

  /* ---------- Teilchen bewegen ---------- */

  function takt() {
    for (const p of teilchen) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.985; p.leben--; }
    teilchen = teilchen.filter(p => p.leben > 0);
    for (const z of zahlen) { z.y -= 0.32; z.leben--; }
    zahlen = zahlen.filter(z => z.leben > 0);
    ruck *= 0.84;
    if (ruck < 0.15) ruck = 0;
    ruckX = (Math.random() - 0.5) * ruck * 2;
    ruckY = (Math.random() - 0.5) * ruck * 1.4;
    if (blitzSchirm > 0) blitzSchirm--;
  }

  /* ---------- Kämpfer mit Zubehör ---------- */

  /* Der Schatten fällt auf das, was unter der Figur liegt — beim
     Luftkampf also auf die Plattform und sonst nirgendwohin. */
  function schattenMalen(c, f, arena) {
    let boden = arena.abgrund ? null : BODEN;
    for (const p of arena.podeste) {
      if (f.x < p.x - 2 || f.x > p.x + p.b + 2) continue;
      if (p.y >= f.y - 2 && (boden === null || p.y < boden)) boden = p.y;
    }
    if (boden === null) return;
    c.globalAlpha = 0.26;
    c.fillStyle = '#000000';
    const b = 16 - Math.min(10, Math.max(0, (boden - f.y) * 0.06));
    c.fillRect(Math.round(f.x - b / 2), boden - 2, Math.round(b), 2);
    c.globalAlpha = 1;
  }

  function kaempferMalen(c, f, team, arena) {
    if (f.st !== 'tot') schattenMalen(c, f, arena);
    const opts = {};
    if (f.blitz > 0) { opts.blitz = true; opts.blitzFarbe = 'rgba(255,255,255,0.8)'; }
    if (f.betaeubt > 0 && f.blitz <= 0) { opts.blitz = true; opts.blitzFarbe = 'rgba(216,164,65,0.32)'; }
    FIGUR.malen(c, f, f.waffe, team, f.x, f.y, opts);

    // Sterne über dem Kopf, wenn betäubt
    if (f.betaeubt > 6 && f.st !== 'tot') {
      for (let i = 0; i < 3; i++) {
        const a = (f.t * 0.09) + i * (Math.PI * 2 / 3);
        const sx = Math.round(f.x + Math.cos(a) * 9), sy = Math.round(f.y - 50 + Math.sin(a) * 3);
        c.fillStyle = '#d9a441';
        c.fillRect(sx - 1, sy, 3, 1); c.fillRect(sx, sy - 1, 1, 3);
      }
    }
    // Blutstropfen bei offener Wunde
    if (f.bluten > 0 && f.st !== 'tot' && (f.t % 14) < 2) {
      teilchen.push({ x: f.x + (Math.random() - 0.5) * 8, y: f.y - 24, vx: 0, vy: 0.5, leben: 26, max: 26, g: 0.2, farbe: ['#a8342f'] });
    }
  }

  /* ---------- Anzeigebalken ---------- */

  function balken(c, x, y, b, h, anteil, farbe, dunkel, rechts) {
    c.fillStyle = '#0d0a12'; c.fillRect(x - 1, y - 1, b + 2, h + 2);
    c.fillStyle = dunkel; c.fillRect(x, y, b, h);
    const w = Math.round(b * Math.max(0, Math.min(1, anteil)));
    c.fillStyle = farbe;
    if (rechts) c.fillRect(x + b - w, y, w, h); else c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(255,255,255,0.22)';
    if (rechts) c.fillRect(x + b - w, y, w, 2); else c.fillRect(x, y, w, 2);
  }

  function hud(c, m, namen) {
    const A = m.kaempfer[0], B = m.kaempfer[1];
    const hp0 = A.hp / m.maxHp, hp1 = B.hp / m.maxHp;

    // Namen
    SPR.text(c, namen[0].slice(0, 12), 12, 8, '#e2e9f4');
    const t1 = namen[1].slice(0, 12);
    SPR.text(c, t1, BREITE - 12 - SPR.textBreite(t1), 8, '#e2e9f4');

    balken(c, 12, 18, 190, 9, hp0, '#4fbf6a', '#3a2020', false);
    balken(c, BREITE - 202, 18, 190, 9, hp1, '#4fbf6a', '#3a2020', true);
    balken(c, 12, 29, 190, 3, A.ausd / KAMPF.MAX_AUSD, '#d9a441', '#2b2318', false);
    balken(c, BREITE - 202, 29, 190, 3, B.ausd / KAMPF.MAX_AUSD, '#d9a441', '#2b2318', true);

    // Lebenspunkte und Waffe
    const l0 = SPR.text(c, Math.ceil(A.hp), 12, 35, '#9aa3b5');
    SPR.text(c, WAFFEN[A.waffe].kurz, l0 + 6, 35, '#5d637a');
    const s1 = String(Math.ceil(B.hp)), k1 = WAFFEN[B.waffe].kurz;
    const r0 = BREITE - 12 - SPR.textBreite(s1);
    SPR.text(c, s1, r0, 35, '#9aa3b5');
    SPR.text(c, k1, r0 - 6 - SPR.textBreite(k1), 35, '#5d637a');

    // Uhr
    const sek = Math.ceil(m.uhr / 60);
    SPR.textMitte(c, sek < 10 ? '0' + sek : sek, BREITE / 2, 8, sek <= 10 ? '#d8484a' : '#e2e9f4');

    // Runden-Punkte im K.-o.-Modus
    if (m.modus === 'knockout') {
      for (let i = 0; i < 2; i++) {
        c.fillStyle = m.punkte[0] > i ? '#d9a441' : '#3a3644';
        c.fillRect(BREITE / 2 - 9 - i * 7, 19, 5, 5);
        c.fillStyle = m.punkte[1] > i ? '#d9a441' : '#3a3644';
        c.fillRect(BREITE / 2 + 5 + i * 7, 19, 5, 5);
      }
      SPR.textMitte(c, 'RUNDE ' + m.runde, BREITE / 2, 29, '#7d8494');
    }
  }

  /* ---------- Großer Text in der Mitte ---------- */

  function grossText(c, t, y, farbe, gr = 3, mitBalken = true) {
    const b = SPR.textBreite(t) * gr;
    if (mitBalken) {                               // dunkler Streifen, damit die Schrift trägt
      c.globalAlpha = 0.62;
      c.fillStyle = '#0d0a12';
      c.fillRect(0, y - 5, BREITE, 7 * gr + 10);
      c.globalAlpha = 1;
      c.fillStyle = '#d9a441';
      c.fillRect(0, y - 5, BREITE, 1);
      c.fillRect(0, y + 7 * gr + 4, BREITE, 1);
    }
    c.save();
    c.translate(Math.round(BREITE / 2 - b / 2), y);
    c.scale(gr, gr);
    SPR.text(c, t, 1, 1, '#0d0a12');
    SPR.text(c, t, 0, 0, farbe);
    c.restore();
  }

  /* ---------- Gesamtbild ---------- */

  function malen(c, m, namen, meineNr) {
    const arena = ARENEN.nach_id[m.arenaId];
    c.save();
    c.translate(Math.round(ruckX), Math.round(ruckY));

    c.drawImage(arena.bild, 0, 0);
    ARENEN.beleben(c, arena, m.schritt || performance.now() / 16);

    // Teilchen hinter den Kämpfern
    for (const p of teilchen) {
      if (p.vy > 0 && p.leben < p.max * 0.4) {
        c.fillStyle = p.farbe[p.leben % p.farbe.length];
        c.fillRect(p.x | 0, p.y | 0, 1, 1);
      }
    }

    // Kämpfer — der Tote zuerst, damit der Sieger davor steht
    const reihen = m.kaempfer.map((f, i) => ({ f, team: i === 0 ? 'blau' : 'rot' }))
      .sort((a, b) => (a.f.st === 'tot' ? 0 : 1) - (b.f.st === 'tot' ? 0 : 1));
    for (const r of reihen) kaempferMalen(c, r.f, r.team, arena);

    // Teilchen davor
    for (const p of teilchen) {
      if (!(p.vy > 0 && p.leben < p.max * 0.4)) {
        c.fillStyle = p.farbe[p.leben % p.farbe.length];
        const gr = p.leben > p.max * 0.6 ? 2 : 1;
        c.fillRect(p.x | 0, p.y | 0, gr, gr);
      }
    }

    // Schadenszahlen
    for (const z of zahlen) {
      const a = Math.min(1, z.leben / 14);
      c.globalAlpha = a;
      const f = z.gut ? '#8fe0ff' : z.geblockt ? '#d9a441' : '#ffffff';
      SPR.textMitte(c, z.wert, z.x, z.y, '#0d0a12');
      SPR.textMitte(c, z.wert, z.x, z.y - 1, f);
      c.globalAlpha = 1;
    }

    // Wer bin ich? Kleiner Pfeil über der eigenen Figur.
    if (meineNr >= 0 && m.kaempfer[meineNr].st !== 'tot') {
      const f = m.kaempfer[meineNr];
      const hy = Math.round(f.y - 56 + Math.sin((m.schritt || 0) * 0.09) * 2);
      c.fillStyle = '#d9a441';
      for (let i = 0; i < 4; i++) c.fillRect(Math.round(f.x) - 3 + i, hy + i, 7 - i * 2, 1);
    }

    c.restore();

    // Blitz bei harten Treffern
    if (blitzSchirm > 0) {
      c.globalAlpha = blitzSchirm * 0.07;
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, BREITE, HOEHE);
      c.globalAlpha = 1;
    }

    hud(c, m, namen);

    // Phasentexte
    if (m.phase === 'countdown') {
      const rest = 186 - m.phaseT;
      const arenaTitel = arena.name.toUpperCase();
      if (rest > 120) {
        // Ein durchgehender Streifen — sonst geht die Schrift im Hintergrund unter
        const extra = (m.modus === 'random') ? 26 : (m.modus === 'knockout') ? 14 : 0;
        c.globalAlpha = 0.66;
        c.fillStyle = '#0d0a12';
        c.fillRect(0, 88, BREITE, 46 + extra);
        c.globalAlpha = 1;
        c.fillStyle = '#d9a441';
        c.fillRect(0, 88, BREITE, 1);
        c.fillRect(0, 133 + extra, BREITE, 1);

        grossText(c, arenaTitel, 94, '#d9a441', 3, false);
        SPR.textMitte(c, arena.untertitel.toUpperCase(), BREITE / 2, 120, '#9aa3b5');
        if (m.modus === 'knockout') SPR.textMitte(c, 'RUNDE ' + m.runde + ' VON 3', BREITE / 2, 132, '#7d8494');
        if (m.modus === 'random') {
          SPR.textMitte(c, 'AUSGELOST', BREITE / 2, 132, '#7d8494');
          SPR.textMitte(c, WAFFEN[m.kaempfer[0].waffe].kurz + '  GEGEN  ' + WAFFEN[m.kaempfer[1].waffe].kurz,
                        BREITE / 2, 145, '#d9a441');
        }
      } else {
        const z = Math.ceil(rest / 40);
        grossText(c, z > 0 ? String(Math.min(3, z)) : 'KAEMPFT', 100, z > 0 ? '#e2e9f4' : '#d8484a', z > 0 ? 5 : 4, false);
      }
    }
    if (m.phase === 'rundenende') {
      const g = m.letzterRundenSieger;
      grossText(c, g < 0 ? 'UNENTSCHIEDEN' : 'K O', 96, '#d8484a', 4);
      if (g >= 0) SPR.textMitte(c, namen[g].toUpperCase() + ' GEWINNT DIE RUNDE', BREITE / 2, 136, '#e2e9f4');
      if (m.modus === 'knockout' && !(m.punkte[0] >= 2 || m.punkte[1] >= 2 || m.runde >= 3))
        SPR.textMitte(c, 'NAECHSTE RUNDE: ' + ARENEN.nach_id[m.arenaFolge[m.runde % m.arenaFolge.length]].name.toUpperCase(), BREITE / 2, 150, '#7d8494');
    }
    if (m.phase === 'ende') {
      c.globalAlpha = Math.min(0.72, m.phaseT / 60 * 0.72);
      c.fillStyle = '#0d0a12'; c.fillRect(0, 0, BREITE, HOEHE);
      c.globalAlpha = 1;
      const s = m.sieger;
      grossText(c, s < 0 ? 'UNENTSCHIEDEN' : 'SIEG', 82, s < 0 ? '#9aa3b5' : '#d9a441', 4, false);
      if (s >= 0) grossText(c, namen[s].toUpperCase(), 118, '#e2e9f4', 2, false);
      if (m.modus === 'knockout') SPR.textMitte(c, m.punkte[0] + ' : ' + m.punkte[1], BREITE / 2, 144, '#9aa3b5');
      SPR.textMitte(c, 'WEITER MIT LEERTASTE', BREITE / 2, 168, '#7d8494');
    }
  }

  return { malen, ereignis, takt, zuruecksetzen, kaempferMalen, balken, grossText };
})();
