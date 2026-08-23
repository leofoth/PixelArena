/* ============================================================
   PIXEL ARENA — Die Figur
   ------------------------------------------------------------
   Eine Pose ist nur eine Liste von Winkeln (in Grad, 0 = nach
   unten). Aus den Winkeln wird das Skelett gerechnet, an das
   Skelett werden die gedrehten Pixelteile gehängt.

   Weil zwischen den Posen weich überblendet wird, entstehen aus
   wenigen Schlüsselbildern flüssige Bewegungen — und weil die
   Teile in festen 11,25°-Stufen vorgedreht sind, bleibt trotzdem
   alles pixelig.
   ============================================================ */

const FIGUR = (() => {

  const BREIT = 84, HOCH = 76;      // Arbeitsfläche je Figur
  const FUSS_X = 42, FUSS_Y = 64;   // wo die Füße stehen
  const HUEFT_HOEHE = 18;

  const grad = (d) => d * Math.PI / 180;

  /* Standardpose — alles andere überschreibt nur einzelne Winkel. */
  const P = (o) => Object.assign({
    rx: 0, ry: 0,          // Verschiebung der Hüfte
    rumpf: -3, kopf: 2,
    hH: 6, kH: -3,         // hinteres Bein (Hüfte / Knie)
    hV: -6, kV: 4,         // vorderes Bein
    sH: 12, eH: 20,        // hinterer Arm (Schulter / Ellbogen)
    sV: -10, eV: 15,       // vorderer Arm
    wf: 0,                 // Waffenwinkel, relativ zum Unterarm
    sc: 0,                 // Schildwinkel, relativ zum hinteren Unterarm
  }, o);

  const mischen = (a, b, t) => {
    const r = {};
    for (const k in a) r[k] = a[k] + (b[k] - a[k]) * t;
    return r;
  };
  const sanft = (t) => t * t * (3 - 2 * t);
  const klemm = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- Ruhe, Lauf, Sprung, Block, Treffer, Tod ---------- */

  /* Kampfhaltung je Griffart: die Waffe bleibt bereit, auch im Laufen.
     Ohne das stehen die Ritter da wie beim Appell. */
  const HALTUNG = {
    zweihand: { sV: -38, eV: 44, wf: -30, sH: -14, eH: 50 },
    stange:   { sV: -28, eV: 50, wf: -14, sH: -4,  eH: 46 },
    doppel:   { sV: -24, eV: 54, wf: -34, sH: -20, eH: 52 },
    schild:   { sV: -26, eV: 46, wf: -28, sH: -52, eH: 14 },
  };
  const haltungAuf = (pose, griff, nurVorn) => {
    const h = HALTUNG[griff];
    const r = Object.assign({}, pose, { sV: h.sV, eV: h.eV, wf: h.wf });
    if (!nurVorn || griff === 'schild') { r.sH = h.sH; r.eH = h.eH; }
    return r;
  };

  const STAND = [
    P({ ry: 1, rumpf: -5, kopf: 4, hH: 17, kH: -13, hV: -15, kV: 11 }),
    P({ ry: 2, rumpf: -3, kopf: 5, hH: 16, kH: -11, hV: -14, kV: 10 }),
  ];

  const LAUF = [
    P({ ry: -1, rumpf: -10, hH: -34, kH: 30, hV: 32, kV: 6,  sH: 34, eH: 14, sV: -34, eV: 22 }),
    P({ ry: 1,  rumpf: -8,  hH: -6,  kH: 12, hV: 12, kV: 34, sH: 16, eH: 18, sV: -18, eV: 24 }),
    P({ ry: -1, rumpf: -10, hH: 32,  kH: 6,  hV: -34, kV: 30, sH: -34, eH: 22, sV: 34, eV: 14 }),
    P({ ry: 1,  rumpf: -8,  hH: 12,  kH: 34, hV: -6, kV: 12, sH: -18, eH: 24, sV: 16, eV: 18 }),
  ];

  const SPRUNG_AUF = P({ ry: -1, rumpf: -12, hH: -28, kH: 46, hV: -14, kV: 26, sH: 46, eH: 30, sV: -44, eV: 34 });
  const SPRUNG_AB  = P({ ry: 1,  rumpf: -4,  hH: 16,  kH: 10, hV: -22, kV: 14, sH: 34, eH: 24, sV: -30, eV: 26 });

  const BLOCK = {
    schild:   P({ ry: 3, rumpf: -14, hH: 16, kH: -14, hV: -20, kV: 18, sH: -74, eH: -6, sc: 0, sV: 18, eV: 46, wf: -34 }),
    standard: P({ ry: 3, rumpf: -12, hH: 14, kH: -12, hV: -18, kV: 16, sH: -40, eH: 30, sV: -60, eV: 34, wf: -66 }),
  };

  const TREFFER = P({ rx: -2, ry: 2, rumpf: 14, kopf: 10, hH: 20, kH: -16, hV: -14, kV: 22, sH: 44, eH: 26, sV: 34, eV: 30 });
  const TAUMELN = P({ rx: -3, ry: 3, rumpf: 20, kopf: 14, hH: 26, kH: -20, hV: -20, kV: 26, sH: 56, eH: 34, sV: 48, eV: 38 });

  const TOT = P({ rx: 6, ry: 14, rumpf: 74, kopf: 20, hH: 96, kH: -30, hV: 74, kV: -40, sH: 108, eH: 20, sV: 84, eV: 16, wf: 40 });

  /* ---------- Angriffe je Griffart ----------
     Drei Schlüsselbilder: Ausholen → Treffer → Nachschwingen.     */

  const ANGRIFF = {
    zweihand: {
      leicht: {
        vor:  P({ rx: -2, rumpf: 12,  kopf: -2, sV: 152, eV: 26,  sH: 128, eH: 34, wf: -46, hH: 14, hV: -12 }),
        treff:P({ rx: 3,  rumpf: -16, kopf: 4,  sV: -76, eV: -18, sH: -54, eH: 10, wf: 14,  hH: -8, hV: 16 }),
        nach: P({ rx: 1,  rumpf: -6,  kopf: 2,  sV: -34, eV: 16,  sH: -20, eH: 26, wf: 34 }),
      },
      schwer: {
        vor:  P({ rx: -3, rumpf: 16,  kopf: -6, sV: 172, eV: 44,  sH: 158, eH: 48, wf: -74, hH: 18, hV: -16 }),
        treff:P({ rx: 4,  rumpf: -22, kopf: 8,  sV: -98, eV: -10, sH: -76, eH: 6,  wf: 26,  hH: -12, hV: 20 }),
        nach: P({ rx: 1,  rumpf: -4,  kopf: 4,  sV: -46, eV: 24,  sH: -28, eH: 30, wf: 62 }),
      },
    },
    stange: {
      leicht: {
        vor:  P({ rx: -3, rumpf: -6, sV: -46, eV: 66, sH: -18, eH: 54, wf: -26, hH: 16, hV: -14 }),
        treff:P({ rx: 4,  rumpf: -12, sV: -86, eV: -6, sH: -62, eH: 8, wf: 2,   hH: -10, hV: 18 }),
        nach: P({ rx: 0,  rumpf: -8, sV: -70, eV: 28, sH: -40, eH: 30, wf: -12 }),
      },
      schwer: {
        vor:  P({ rx: -5, rumpf: -4, sV: -38, eV: 78, sH: -12, eH: 62, wf: -34, hH: 24, hV: -20 }),
        treff:P({ rx: 6,  rumpf: -16, sV: -92, eV: -10, sH: -70, eH: 4, wf: 4,  hH: -16, hV: 24 }),
        nach: P({ rx: 1,  rumpf: -8, sV: -66, eV: 30, sH: -38, eH: 32, wf: -14 }),
      },
    },
    doppel: {
      leicht: {
        vor:  P({ rx: -2, rumpf: 6,  sV: -14, eV: 76, sH: -34, eH: 62, wf: -30 }),
        treff:P({ rx: 3,  rumpf: -14, sV: -96, eV: -26, sH: -66, eH: 18, wf: 12 }),
        nach: P({ rx: 1,  rumpf: -6, sV: -50, eV: 32, sH: -40, eH: 34, wf: 22 }),
      },
      schwer: {
        vor:  P({ rx: -3, rumpf: 14, sV: 128, eV: 40, sH: 96, eH: 44, wf: -54 }),
        treff:P({ rx: 4,  rumpf: -18, sV: -102, eV: -22, sH: -82, eH: 12, wf: 18 }),
        nach: P({ rx: 1,  rumpf: -6, sV: -46, eV: 34, sH: -36, eH: 36, wf: 26 }),
      },
    },
    schild: {
      leicht: {
        vor:  P({ rx: -2, rumpf: 8,  sV: 104, eV: 46, sH: -60, eH: 8, wf: -34 }),
        treff:P({ rx: 3,  rumpf: -14, sV: -82, eV: -12, sH: -48, eH: 14, wf: 18 }),
        nach: P({ rx: 1,  rumpf: -6, sV: -36, eV: 22, sH: -54, eH: 10, wf: 32 }),
      },
      schwer: {   // Schildstoß — der hintere Arm arbeitet
        vor:  P({ rx: -4, rumpf: 10, sH: 34,  eH: 44, sV: 20, eV: 40, wf: -20 }),
        treff:P({ rx: 5,  rumpf: -14, sH: -84, eH: -8, sV: 12, eV: 44, wf: -14 }),
        nach: P({ rx: 0,  rumpf: -6, sH: -44, eH: 18, sV: 0,  eV: 40, wf: -18 }),
      },
    },
  };

  /* ============================================================
     Welche Pose gehört zu diesem Zustand?
     ============================================================ */

  function poseFuer(f, w) {
    const griff = w.griff;

    if (f.st === 'tot') {
      const t = sanft(klemm(f.t / 26, 0, 1));
      return mischen(TREFFER, TOT, t);
    }
    if (f.st === 'angriff' && f.atk) {
      const A = ANGRIFF[griff][f.atk.typ];
      const a = f.atk;
      const bereit = haltungAuf(STAND[0], griff);
      if (a.phase === 'vor')   return mischen(bereit, A.vor, sanft(klemm(a.f / Math.max(1, a.dauerVor), 0, 1)));
      if (a.phase === 'aktiv') return mischen(A.vor, A.treff, sanft(klemm(a.f / Math.max(1, a.dauerAktiv), 0, 1)));
      return mischen(A.treff, A.nach, sanft(klemm(a.f / Math.max(1, a.dauerNach), 0, 1)));
    }
    if (f.st === 'taumeln') {
      const t = sanft(klemm(f.t / 8, 0, 1));
      return mischen(TREFFER, TAUMELN, t);
    }
    if (f.st === 'treffer') {
      const t = klemm(f.t / 10, 0, 1);
      return mischen(TREFFER, STAND[0], sanft(t));
    }
    if (f.st === 'block') {
      const z = griff === 'schild' ? BLOCK.schild : BLOCK.standard;
      return mischen(haltungAuf(STAND[0], griff), z, sanft(klemm(f.t / 5, 0, 1)));
    }
    if (!f.boden) {
      const t = klemm((f.vy + 6) / 12, 0, 1);
      return haltungAuf(mischen(SPRUNG_AUF, SPRUNG_AB, sanft(t)), griff, true);
    }
    if (Math.abs(f.vx) > 0.35) {
      const takt = f.laufT * 0.28;
      const i = Math.floor(takt) % 4, n = (i + 1) % 4;
      return haltungAuf(mischen(LAUF[i], LAUF[n], takt % 1), griff, true);
    }
    const at = (Math.sin(f.t * 0.045) + 1) / 2;
    return haltungAuf(mischen(STAND[0], STAND[1], at), griff);
  }

  /* ============================================================
     Skelett rechnen und Teile aufhängen
     ============================================================ */

  const richtung = (a) => [-Math.sin(a), Math.cos(a)];
  function versatz(x, y, winkel, ox, oy) {
    const c = Math.cos(winkel), s = Math.sin(winkel);
    return [x + ox * c - oy * s, y + ox * s + oy * c];
  }

  const arbeit = SPR ? null : null;   // wird beim ersten Aufruf angelegt
  let flaeche = null, fctx = null;

  function malen(zielCtx, f, waffeId, team, x, y, opts = {}) {
    if (!flaeche) { flaeche = SPR.leinwand(BREIT, HOCH); fctx = flaeche.getContext('2d'); }
    const S = SPR.teile[team];
    const w = WAFFEN[waffeId];
    const p = opts.pose || poseFuer(f, w);

    fctx.clearRect(0, 0, BREIT, HOCH);

    const rumpfW = grad(p.rumpf), kopfW = grad(p.kopf);
    const hueftX = FUSS_X + p.rx, hueftY = FUSS_Y - HUEFT_HOEHE + p.ry;

    // --- Beine ---
    const bein = (hW, kW, hueftOff) => {
      const [hx, hy] = versatz(hueftX, hueftY, rumpfW * 0.35, hueftOff[0], hueftOff[1]);
      const a1 = grad(hW), a2 = grad(kW) + a1 * 0.35;
      const d1 = richtung(a1);
      const kx = hx + d1[0] * SPR.T.oberschenkel.laenge, ky = hy + d1[1] * SPR.T.oberschenkel.laenge;
      const d2 = richtung(a2);
      const fx = kx + d2[0] * SPR.T.unterschenkel.laenge, fy = ky + d2[1] * SPR.T.unterschenkel.laenge;
      return { hx, hy, kx, ky, fx, fy, a1, a2 };
    };
    const bH = bein(p.hH, p.kH, [-2, 4]);
    const bV = bein(p.hV, p.kV, [2, 4]);

    const beinMalen = (b) => {
      SPR.teilMalen(fctx, S.oberschenkel, b.a1, b.hx, b.hy);
      SPR.teilMalen(fctx, S.unterschenkel, b.a2, b.kx, b.ky);
      SPR.teilMalen(fctx, S.stiefel, b.a2 * 0.25, b.fx, b.fy);
    };

    // --- Arme ---
    const arm = (sW, eW, schulterOff) => {
      const [sx, sy] = versatz(hueftX, hueftY, rumpfW, schulterOff[0], schulterOff[1]);
      const a1 = grad(sW) + rumpfW * 0.5, a2 = grad(eW) + a1;
      const d1 = richtung(a1);
      const ex = sx + d1[0] * SPR.T.oberarm.laenge, ey = sy + d1[1] * SPR.T.oberarm.laenge;
      const d2 = richtung(a2);
      const hx = ex + d2[0] * SPR.T.unterarm.laenge, hy = ey + d2[1] * SPR.T.unterarm.laenge;
      const d3 = richtung(a2);
      const gx = hx + d3[0] * SPR.T.hand.laenge, gy = hy + d3[1] * SPR.T.hand.laenge;
      return { sx, sy, ex, ey, hx, hy, gx, gy, a1, a2 };
    };
    const aH = arm(p.sH, p.eH, [-4, -9]);
    const aV = arm(p.sV, p.eV, [4, -9]);

    const armMalen = (a) => {
      SPR.teilMalen(fctx, S.oberarm, a.a1, a.sx, a.sy);
      SPR.teilMalen(fctx, S.unterarm, a.a2, a.ex, a.ey);
      SPR.teilMalen(fctx, S.hand, a.a2, a.hx, a.hy);
    };

    /* Reihenfolge: hinten → vorne */
    beinMalen(bH);
    armMalen(aH);

    // zweite Klinge des Dolchkämpfers in der hinteren Hand
    if (w.griff === 'doppel') {
      SPR.teilMalen(fctx, S.waffen.dolche, aH.a2 + Math.PI / 2 + grad(p.wf * 0.6), aH.gx, aH.gy);
    }

    // Rumpf und Kopf
    SPR.teilMalen(fctx, S.rumpf, rumpfW, hueftX, hueftY);
    const [nx, ny] = versatz(hueftX, hueftY, rumpfW, 0, -11);
    SPR.teilMalen(fctx, S.kopf, rumpfW + kopfW, nx, ny);

    beinMalen(bV);
    armMalen(aV);

    // Hauptwaffe in der vorderen Hand
    SPR.teilMalen(fctx, S.waffen[w.sprite], aV.a2 + Math.PI / 2 + grad(p.wf), aV.gx, aV.gy);

    // Schild ganz vorn, damit man ihn sieht
    if (w.griff === 'schild') {
      SPR.teilMalen(fctx, S.waffen.schild, aH.a2 + Math.PI / 2 + grad(p.sc), aH.gx, aH.gy);
    }

    // Aufblitzen bei Treffer / Unverwundbarkeit
    if (opts.blitz) {
      fctx.globalCompositeOperation = 'source-atop';
      fctx.fillStyle = opts.blitzFarbe || 'rgba(255,255,255,0.75)';
      fctx.fillRect(0, 0, BREIT, HOCH);
      fctx.globalCompositeOperation = 'source-over';
    }

    // aufs Spielfeld setzen (bei Blick nach links gespiegelt)
    const zx = Math.round(x), zy = Math.round(y);
    zielCtx.save();
    if (opts.alpha != null) zielCtx.globalAlpha = opts.alpha;
    if (f.blick < 0) {
      zielCtx.translate(zx, zy);
      zielCtx.scale(-1, 1);
      zielCtx.drawImage(flaeche, -FUSS_X, -FUSS_Y);
    } else {
      zielCtx.drawImage(flaeche, zx - FUSS_X, zy - FUSS_Y);
    }
    zielCtx.restore();
  }

  /* Standbild für die Waffenauswahl */
  function schaubild(zielCtx, waffeId, team, x, y, phase) {
    const w = WAFFEN[waffeId];
    const A = ANGRIFF[w.griff].leicht;
    const bereit = haltungAuf(STAND[0], w.griff);
    const t = (phase % 1);
    let pose;
    if (t < 0.45) pose = mischen(bereit, A.vor, sanft(t / 0.45));
    else if (t < 0.62) pose = mischen(A.vor, A.treff, sanft((t - 0.45) / 0.17));
    else pose = mischen(A.treff, bereit, sanft((t - 0.62) / 0.38));
    malen(zielCtx, { st: 'stand', t: 0, vx: 0, vy: 0, boden: true, blick: 1, laufT: 0 },
          waffeId, team, x, y, { pose });
  }

  return { malen, poseFuer, schaubild, BREIT, HOCH, FUSS_X, FUSS_Y, mischen, P, STAND };
})();
