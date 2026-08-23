/* ============================================================
   PIXEL ARENA — Die Kampfregeln
   ------------------------------------------------------------
   Diese Datei rechnet das Spiel, sie zeichnet nichts. Sie läuft
   nur beim Gastgeber. Der Gast schickt seine Tasten hierher und
   bekommt fertige Momentaufnahmen zurück. So kann das Spiel bei
   beiden nicht auseinanderlaufen.

   Feste 60 Schritte je Sekunde.
   ============================================================ */

const KAMPF = (() => {

  const SCHWERKRAFT = 0.62;
  const SPRUNG      = -9.3;
  const BESCHL      = 0.55;
  const TEMPO_BASIS = 2.5;
  const REIBUNG     = 0.74;
  const LUFTHALT    = 0.94;
  const HALB        = 8;      // halbe Breite der Figur
  const KOPF        = 42;     // Höhe der Figur

  const MAX_AUSD    = 100;
  const AUSD_REGEN  = 0.42;
  const BLOCK_KOSTEN = 0.22;
  const STURZ_TIEFE = 320;   // wer tiefer fällt, ist verloren

  const klemm = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------- Aufbau ---------- */

  function kaempferNeu(nr, waffe, x, maxHp, y) {
    return {
      nr, waffe, x, y: (y == null ? BODEN : y), vx: 0, vy: 0, blick: nr === 0 ? 1 : -1,
      boden: true, spruenge: 0,
      hp: maxHp, maxHp, ausd: MAX_AUSD,
      st: 'stand', t: 0, laufT: 0,
      atk: null,
      blockT: 0, paradeT: 0, betaeubt: 0,
      bluten: 0, blutT: 0,
      unverwundbar: 0, blitz: 0,
      trefferZaehler: 0, schadenGesamt: 0,
    };
  }

  /* Wo die beiden zu Rundenbeginn stehen. Beim Luftkampf muss das
     auf der Plattform sein, sonst fallen beide sofort ins Nichts. */
  function startPlaetze(arenaId) {
    const a = ARENEN.nach_id[arenaId];
    return (a && a.start) ? a.start : [130, 350];
  }

  /* Auf welcher Höhe steht man an dieser Stelle? Ohne Boden ist das
     das oberste Podest unter einem. */
  function startHoehe(arenaId, x) {
    const a = ARENEN.nach_id[arenaId];
    if (!a || !a.abgrund) return BODEN;
    let y = null;
    for (const pd of a.podeste) {
      if (x < pd.x || x > pd.x + pd.b) continue;
      if (y === null || pd.y > y) y = pd.y;      // das tiefste tragende Podest
    }
    return y === null ? BODEN : y;
  }

  /* Mischt die übrigen Arenen fest anhand des Samens, damit Gast und
     Gastgeber dieselbe Reihenfolge bekommen. */
  function mischArenen(erste, samen) {
    const rest = ARENEN.liste.map(a => a.id).filter(id => id !== erste);
    let z = (samen >>> 0) || 1;
    const wuerfeln = () => (z = (Math.imul(z, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(wuerfeln() * (i + 1));
      const h = rest[i]; rest[i] = rest[j]; rest[j] = h;
    }
    return [erste, rest[0], rest[1]];
  }

  function neu(cfg) {
    // cfg: {modus, arenaId, waffen:[a,b], namen:[a,b], samen}
    const modus = cfg.modus;
    const maxHp = modus === 'knockout' ? 150 : 500;
    const folge = modus === 'knockout' ? mischArenen(cfg.arenaId, cfg.samen || 1) : [cfg.arenaId];
    const sp = startPlaetze(folge[0]);
    const m = {
      modus, arenaFolge: folge, arenaId: folge[0],
      runde: 1, punkte: [0, 0], siegeNoetig: modus === 'knockout' ? 2 : 1,
      phase: 'countdown', phaseT: 0, uhr: 99 * 60,
      maxHp, sieger: -1,
      namen: cfg.namen || ['SPIELER 1', 'SPIELER 2'],
      kaempfer: [
        kaempferNeu(0, cfg.waffen[0], sp[0], maxHp, startHoehe(folge[0], sp[0])),
        kaempferNeu(1, cfg.waffen[1], sp[1], maxHp, startHoehe(folge[0], sp[1])),
      ],
      ereignisse: [],
      schritt: 0,
    };
    return m;
  }

  function rundeAufbauen(m) {
    m.arenaId = m.arenaFolge[(m.runde - 1) % m.arenaFolge.length];
    const w = [m.kaempfer[0].waffe, m.kaempfer[1].waffe];
    const sp = startPlaetze(m.arenaId);
    m.kaempfer = [kaempferNeu(0, w[0], sp[0], m.maxHp, startHoehe(m.arenaId, sp[0])),
                  kaempferNeu(1, w[1], sp[1], m.maxHp, startHoehe(m.arenaId, sp[1]))];
    m.phase = 'countdown'; m.phaseT = 0; m.uhr = 99 * 60;
  }

  /* ---------- Trefferflächen ---------- */

  const koerper = (f) => ({ x1: f.x - HALB, y1: f.y - KOPF, x2: f.x + HALB, y2: f.y });

  /* Die Trefferfläche beginnt erst hinter `mindest` — beim Speer bleibt
     dadurch ein toter Winkel direkt vor der Nase. */
  function schlagFlaeche(f, a) {
    const vorn = 6 + (a.mindest || 0);
    const laenge = a.weite - (a.mindest || 0);
    const x1 = f.blick > 0 ? f.x + vorn : f.x - vorn - laenge;
    const mitte = f.y - 26;
    return { x1, y1: mitte - a.hoehe / 2, x2: x1 + laenge, y2: mitte + a.hoehe / 2 };
  }

  const ueberlappt = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;

  /* Trägt der Untergrund bei dieser Stelle? Der Übungsgegner fragt das,
     bevor er einen Schritt über die Kante macht. */
  function traegtBoden(arena, x, y) {
    if (!arena.abgrund) return true;
    for (const p of arena.podeste) {
      if (x >= p.x - 2 && x <= p.x + p.b + 2 && p.y >= y - 4) return true;
    }
    return false;
  }

  /* ---------- Boden und Podeste ---------- */

  function bodenUnter(arena, x, yAlt, yNeu) {
    // Ohne Boden gibt es nur die Podeste — darunter das Nichts
    let ziel = arena.abgrund ? Infinity : BODEN, art = 'boden';
    for (const p of arena.podeste) {
      if (x + HALB * 0.6 < p.x || x - HALB * 0.6 > p.x + p.b) continue;
      // nur von oben begehbar
      if (yAlt <= p.y + 1 && yNeu >= p.y) { if (p.y < ziel) { ziel = p.y; art = 'podest'; } }
    }
    return { y: ziel, art };
  }

  /* ---------- Angriff auslösen ---------- */

  function angriffStarten(f, typ) {
    const w = WAFFEN[f.waffe], a = w[typ];
    if (f.ausd < a.ausdauer) return false;
    f.ausd -= a.ausdauer;
    f.st = 'angriff'; f.t = 0;
    f.atk = {
      typ, phase: 'vor', f: 0,
      dauerVor: a.vor, dauerAktiv: a.aktiv, dauerNach: a.nach,
      getroffen: false,
    };
    f.blockT = 0;
    return true;
  }

  /* ---------- Schaden ---------- */

  function treffen(m, ang, ziel, a, w) {
    const arena = ARENEN.nach_id[m.arenaId];
    let schaden = a.schaden;
    let geblockt = false, pariert = false;

    const zeigtHin = Math.sign(ang.x - ziel.x) === ziel.blick;

    if (ziel.st === 'block' && zeigtHin && ziel.betaeubt <= 0) {
      const zw = WAFFEN[ziel.waffe];
      if (zw.parade && ziel.paradeT > 0) {
        pariert = true;
      } else {
        const durch = a.durchschlag || 0;
        const wirkung = zw.block * (1 - durch);
        schaden = Math.round(schaden * (1 - wirkung));
        geblockt = true;
        ziel.ausd -= (10 + a.schaden * 0.22) * (1 - zw.block * 0.45);
      }
    }

    if (pariert) {
      // Der Angreifer taumelt und ist offen
      ang.st = 'taumeln'; ang.t = 0; ang.atk = null;
      ang.betaeubt = WAFFEN[ziel.waffe].paradeStrafe;
      ang.vx = -ang.blick * 2.2;
      ziel.ausd = Math.min(MAX_AUSD, ziel.ausd + 18);
      m.ereignisse.push({ t: 'parade', x: (ang.x + ziel.x) / 2, y: ziel.y - 26 });
      return;
    }

    /* Zähigkeit: Wer gerade schwer ausholt, lässt sich nicht aus dem
       Schlag hacken. Sonst hätte die schnellste Waffe immer recht — sie
       würde jeden langsameren Angriff kaputtschlagen, bevor er landet.
       Der Schildstoß ist die Ausnahme; er bricht die Zähigkeit. */
    const zaeh = !geblockt && ziel.st === 'angriff' && ziel.atk &&
                 ziel.atk.typ === 'schwer' && ziel.atk.phase !== 'nach' && !a.betaeubt;
    if (zaeh) schaden = Math.round(schaden * 0.8);

    ziel.hp = Math.max(0, ziel.hp - schaden);
    ang.schadenGesamt += schaden;
    ang.trefferZaehler++;

    // Rückstoß
    const richtung = Math.sign(ziel.x - ang.x) || ang.blick;
    ziel.vx += richtung * a.rueck * (geblockt ? 0.45 : zaeh ? 0.25 : 1);
    if (!geblockt && !zaeh && a.rueck > 3) { ziel.vy -= a.rueck * 0.32; ziel.boden = false; }

    // Blutung
    if (a.bluten && !geblockt) ziel.bluten += a.bluten;

    // Betäubung (Schildstoß)
    if (a.betaeubt && !geblockt) { ziel.betaeubt = a.betaeubt; ziel.st = 'taumeln'; ziel.t = 0; ziel.atk = null; }

    // Ausdauer bricht → offene Deckung
    if (geblockt && ziel.ausd <= 0) {
      ziel.ausd = 0; ziel.betaeubt = 46; ziel.st = 'taumeln'; ziel.t = 0; ziel.blockT = 0;
      m.ereignisse.push({ t: 'bruch', x: ziel.x, y: ziel.y - 26 });
    }

    if (ziel.hp <= 0) {
      ziel.st = 'tot'; ziel.t = 0; ziel.atk = null;
      m.ereignisse.push({ t: 'tod', x: ziel.x, y: ziel.y - 22 });
    } else if (!geblockt && !zaeh && ziel.betaeubt <= 0) {
      /* Trefferkette: Wer aus der Starre heraus gleich wieder getroffen
         wird, taumelt kürzer — und nach dem dritten Mal reißt er sich
         los. Ohne das könnte eine schnelle Waffe jemanden festnageln,
         bis er tot ist. */
      ziel.kette = (ziel.st === 'treffer') ? (ziel.kette || 0) + 1 : 0;
      ziel.st = 'treffer'; ziel.t = 0; ziel.atk = null;
      ziel.hitStun = Math.max(3, Math.round((6 + a.rueck * 1.5) / (1 + ziel.kette * 0.5)));
      if (ziel.kette >= 3) {
        ziel.kette = 0; ziel.unverwundbar = 26; ziel.hitStun = 4;
        m.ereignisse.push({ t: 'losgerissen', x: ziel.x, y: ziel.y - 26 });
      }
    }

    ziel.blitz = 5;
    m.ereignisse.push({
      t: 'treffer', x: ang.x + ang.blick * (a.weite * 0.6 + 6), y: ziel.y - 26,
      kraft: schaden, geblockt: geblockt ? 1 : 0, blick: ang.blick, zaeh: zaeh ? 1 : 0,
    });
  }

  /* ---------- Ein Schritt für einen Kämpfer ---------- */

  function kaempferSchritt(m, f, e, gegner, kampfLaeuft) {
    const w = WAFFEN[f.waffe];
    const arena = ARENEN.nach_id[m.arenaId];
    f.t++; f.blitz = Math.max(0, f.blitz - 1);

    const schwere = SCHWERKRAFT * (arena.schwerkraft || 1);

    if (f.st === 'tot') {
      f.vx *= REIBUNG;
      f.x += f.vx;
      if (!f.boden) {
        f.vy += schwere; f.y += f.vy;
        if (!arena.abgrund && f.y >= BODEN) { f.y = BODEN; f.vy = 0; f.boden = true; }
        // Wer abgestürzt ist, fällt nicht endlos weiter — irgendwo ist Schluss
        if (arena.abgrund && f.y > STURZ_TIEFE + 120) { f.y = STURZ_TIEFE + 120; f.vy = 0; }
      }
      return;
    }

    // Blutende Wunde
    if (f.bluten > 0) {
      f.blutT++;
      if (f.blutT >= 9) {
        f.blutT = 0;
        const s = Math.min(2, f.bluten);
        f.bluten -= s; f.hp = Math.max(0, f.hp - s);
        m.ereignisse.push({ t: 'blut', x: f.x, y: f.y - 24 });
        if (f.hp <= 0) { f.st = 'tot'; f.t = 0; m.ereignisse.push({ t: 'tod', x: f.x, y: f.y - 22 }); return; }
      }
    }

    if (f.betaeubt > 0) f.betaeubt--;

    const frei = kampfLaeuft && f.betaeubt <= 0 &&
                 f.st !== 'treffer' && f.st !== 'taumeln' && f.st !== 'angriff';

    /* --- Blicken --- */
    if (frei || f.st === 'block') {
      const d = Math.sign(gegner.x - f.x);
      if (d !== 0 && Math.abs(gegner.x - f.x) > 6) f.blick = d;
    }

    /* --- Angriff läuft --- */
    if (f.st === 'angriff' && f.atk) {
      const a = w[f.atk.typ];
      f.atk.f++;
      if (f.atk.phase === 'vor') {
        if (f.atk.f >= f.atk.dauerVor) {
          f.atk.phase = 'aktiv'; f.atk.f = 0;
          if (a.satz) { f.vx = f.blick * a.satz; }        // Satz nach vorn beim Speer
        }
      } else if (f.atk.phase === 'aktiv') {
        if (!f.atk.getroffen && gegner.st !== 'tot' && gegner.unverwundbar <= 0) {
          if (ueberlappt(schlagFlaeche(f, a), koerper(gegner))) {
            f.atk.getroffen = true;
            treffen(m, f, gegner, a, w);
          }
        }
        // Eine Parade bricht den Angriff mitten im Schlag ab — dann gibt es kein atk mehr.
        if (!f.atk) return;
        if (f.atk.f >= f.atk.dauerAktiv) { f.atk.phase = 'nach'; f.atk.f = 0; }
      } else {
        if (f.atk.f >= f.atk.dauerNach) { f.atk = null; f.st = 'stand'; f.t = 0; }
      }
    }

    /* --- Treffer-Starre --- */
    if (f.st === 'treffer' && f.t >= (f.hitStun || 8)) { f.st = 'stand'; f.t = 0; }
    if (f.st === 'taumeln' && f.betaeubt <= 0) { f.st = 'stand'; f.t = 0; }

    /* --- Steuerung --- */
    let willBlock = false;
    if (frei) {
      willBlock = !!e.bl && f.boden && f.ausd > 2;
      if (willBlock) {
        if (f.st !== 'block') { f.st = 'block'; f.t = 0; f.paradeT = w.parade || 0; }
      } else if (f.st === 'block') { f.st = 'stand'; f.t = 0; f.paradeT = 0; }

      if (!willBlock) {
        if (e.a1) angriffStarten(f, 'leicht');
        else if (e.a2) angriffStarten(f, 'schwer');
      }
    } else if (f.st === 'block') {
      f.st = 'stand'; f.t = 0;
    }

    if (f.st === 'block') {
      f.paradeT = Math.max(0, f.paradeT - 1);
      f.ausd -= BLOCK_KOSTEN;
      if (f.ausd <= 0) { f.ausd = 0; f.st = 'taumeln'; f.betaeubt = 40; f.t = 0; }
    }

    /* --- Bewegung --- */
    const darfLaufen = kampfLaeuft && f.betaeubt <= 0 && f.st !== 'treffer' && f.st !== 'taumeln';
    const imAngriff = f.st === 'angriff';
    let tempoF = w.tempo;
    if (f.st === 'block') tempoF *= 0.34;
    if (imAngriff) tempoF *= 0.0;

    if (darfLaufen && !imAngriff) {
      const richtung = (e.re ? 1 : 0) - (e.li ? 1 : 0);
      const maxT = TEMPO_BASIS * tempoF;
      if (richtung !== 0) {
        const b = BESCHL * (f.boden ? 1 : 0.55) * w.tempo;
        f.vx = klemm(f.vx + richtung * b, -maxT, maxT);
        if (f.st === 'stand') f.laufT++;
      } else if (f.boden) {
        f.vx *= REIBUNG;
        if (Math.abs(f.vx) < 0.08) f.vx = 0;
      }
      // Springen
      if (e.sp && !f.sprungGedrueckt) {
        if (f.boden) { f.vy = SPRUNG * w.sprungKraft; f.boden = false; f.spruenge = 1; m.ereignisse.push({ t: 'staub', x: f.x, y: f.y }); }
        else if (f.spruenge < w.spruenge) { f.vy = SPRUNG * w.sprungKraft * 0.92; f.spruenge++; m.ereignisse.push({ t: 'luftsprung', x: f.x, y: f.y - 10 }); }
      }
    } else if (f.boden) {
      f.vx *= imAngriff ? 0.86 : REIBUNG;
    }
    f.sprungGedrueckt = !!e.sp;

    if (!f.boden) f.vx *= LUFTHALT;

    /* --- Schwerkraft und Boden --- */
    const yAlt = f.y;
    f.vy += schwere;
    const maxFall = arena.maxFall || 12;
    if (f.vy > maxFall) f.vy = maxFall;
    f.y += f.vy;
    f.x += f.vx;

    const b = bodenUnter(arena, f.x, yAlt, f.y);
    if (f.y >= b.y && f.vy >= 0) {
      if (!f.boden && f.vy > 4) m.ereignisse.push({ t: 'staub', x: f.x, y: b.y });
      f.y = b.y; f.vy = 0; f.boden = true; f.spruenge = 0;
    } else if (f.y < b.y - 0.5) {
      f.boden = false;
    }

    // Wände — beim Luftkampf gibt es keine, man soll ja herunterfallen können
    if (arena.abgrund) {
      f.x = klemm(f.x, -60, BREITE + 60);
      if (f.y > STURZ_TIEFE) {
        f.hp = 0; f.st = 'tot'; f.t = 0; f.atk = null; f.vx *= 0.4;
        m.ereignisse.push({ t: 'sturz', x: f.x, y: HOEHE - 10 });
        return;
      }
    } else {
      if (f.x < WAND_L + HALB) { f.x = WAND_L + HALB; if (f.vx < 0) f.vx *= -0.2; }
      if (f.x > WAND_R - HALB) { f.x = WAND_R - HALB; if (f.vx > 0) f.vx *= -0.2; }
    }

    /* --- Ausdauer --- */
    if (f.st !== 'block' && f.st !== 'angriff') {
      f.ausd = Math.min(MAX_AUSD, f.ausd + AUSD_REGEN * (f.st === 'stand' && Math.abs(f.vx) < 0.3 ? 1.5 : 1));
    }
    if (f.unverwundbar > 0) f.unverwundbar--;
  }

  /* ---------- Ein Schritt für das ganze Duell ---------- */

  function schritt(m, eingaben) {
    m.schritt++;
    const leer = { li: 0, re: 0, sp: 0, a1: 0, a2: 0, bl: 0 };
    const e0 = eingaben[0] || leer, e1 = eingaben[1] || leer;
    const kampfLaeuft = m.phase === 'kampf';

    if (m.phase === 'countdown') {
      m.phaseT++;
      if (m.phaseT >= 186) { m.phase = 'kampf'; m.phaseT = 0; }
    } else if (m.phase === 'kampf') {
      m.uhr = Math.max(0, m.uhr - 1);
      if (m.uhr === 0) rundeBeenden(m, m.kaempfer[0].hp === m.kaempfer[1].hp ? -1 : (m.kaempfer[0].hp > m.kaempfer[1].hp ? 0 : 1));
    } else if (m.phase === 'rundenende') {
      m.phaseT++;
      if (m.phaseT >= 168) {
        if (m.punkte[0] >= m.siegeNoetig || m.punkte[1] >= m.siegeNoetig || m.runde >= 3) {
          m.phase = 'ende'; m.phaseT = 0;
          m.sieger = m.punkte[0] === m.punkte[1] ? -1 : (m.punkte[0] > m.punkte[1] ? 0 : 1);
        } else {
          m.runde++;
          rundeAufbauen(m);
        }
      }
    } else if (m.phase === 'ende') {
      m.phaseT++;
    }

    kaempferSchritt(m, m.kaempfer[0], e0, m.kaempfer[1], kampfLaeuft);
    kaempferSchritt(m, m.kaempfer[1], e1, m.kaempfer[0], kampfLaeuft);

    // Figuren dürfen nicht ineinander stehen
    const [A, B] = m.kaempfer;
    const abstand = B.x - A.x, mindest = HALB * 1.7;
    if (Math.abs(abstand) < mindest && A.st !== 'tot' && B.st !== 'tot') {
      const schub = (mindest - Math.abs(abstand)) / 2 * Math.sign(abstand || 1);
      A.x -= schub; B.x += schub;
    }

    if (m.phase === 'kampf') {
      if (A.st === 'tot' && A.t > 30) rundeBeenden(m, 1);
      else if (B.st === 'tot' && B.t > 30) rundeBeenden(m, 0);
    }
    return m;
  }

  function rundeBeenden(m, gewinner) {
    if (m.phase !== 'kampf') return;
    m.phase = 'rundenende'; m.phaseT = 0; m.letzterRundenSieger = gewinner;
    if (gewinner >= 0) m.punkte[gewinner]++;
    m.ereignisse.push({ t: 'runde', gewinner });
  }

  /* ============================================================
     Momentaufnahme für den Gast — so knapp wie möglich
     ============================================================ */

  const r1 = (v) => Math.round(v * 10) / 10;

  function packen(m) {
    const k = m.kaempfer.map(f => [
      r1(f.x), r1(f.y), r1(f.vx), r1(f.vy), f.blick, f.boden ? 1 : 0,
      Math.round(f.hp), Math.round(f.ausd), f.st, Math.min(999, f.t), Math.round(f.laufT),
      f.atk ? [f.atk.typ === 'schwer' ? 1 : 0, f.atk.phase, f.atk.f, f.atk.dauerVor, f.atk.dauerAktiv, f.atk.dauerNach] : 0,
      f.blitz, Math.round(f.bluten), f.betaeubt,
    ]);
    const s = {
      t: 'bild', p: m.phase, pt: m.phaseT, u: m.uhr, rd: m.runde, pk: m.punkte,
      ar: m.arenaId, sg: m.sieger, k,
    };
    if (m.ereignisse.length) { s.ev = m.ereignisse; m.ereignisse = []; }
    return s;
  }

  function auspacken(m, s) {
    m.phase = s.p; m.phaseT = s.pt; m.uhr = s.u; m.runde = s.rd; m.punkte = s.pk;
    m.arenaId = s.ar; m.sieger = s.sg;
    s.k.forEach((d, i) => {
      const f = m.kaempfer[i];
      f.x = d[0]; f.y = d[1]; f.vx = d[2]; f.vy = d[3]; f.blick = d[4]; f.boden = !!d[5];
      f.hp = d[6]; f.ausd = d[7]; f.st = d[8]; f.t = d[9]; f.laufT = d[10];
      f.atk = d[11] ? {
        typ: d[11][0] ? 'schwer' : 'leicht', phase: d[11][1], f: d[11][2],
        dauerVor: d[11][3], dauerAktiv: d[11][4], dauerNach: d[11][5],
      } : null;
      f.blitz = d[12]; f.bluten = d[13]; f.betaeubt = d[14];
    });
    return s.ev || [];
  }

  /* ============================================================
     Übungsgegner — kein Meister, aber ein ernstzunehmender Sparring
     ============================================================ */

  function bot(m, ich, gegner, staerke = 1) {
    const e = { li: 0, re: 0, sp: 0, a1: 0, a2: 0, bl: 0 };
    if (m.phase !== 'kampf' || ich.st === 'tot' || gegner.st === 'tot') return e;

    const w = WAFFEN[ich.waffe], gw = WAFFEN[gegner.waffe];
    const arena = ARENEN.nach_id[m.arenaId];
    const dx = gegner.x - ich.x, ab = Math.abs(dx), hin = Math.sign(dx) || 1;
    const bot_t = m.schritt + ich.nr * 37;

    /* Über dem Abgrund zählt nur eins: wieder Boden unter die Füße.
       Alles andere wird nachrangig, sonst schlägt er im Fallen zu. */
    if (arena.abgrund && !ich.boden && !traegtBoden(arena, ich.x, ich.y)) {
      const gross = arena.podeste.reduce((a, b) => (b.b > a.b ? b : a), arena.podeste[0]);
      const mitte = gross.x + gross.b / 2;
      if (mitte > ich.x) e.re = 1; else e.li = 1;
      if (ich.spruenge < w.spruenge && ich.vy > 0) e.sp = 1;   // Doppelsprung als Rettung
      return e;
    }

    const gegnerHolzAus  = gegner.st === 'angriff' && gegner.atk && gegner.atk.phase === 'vor';
    const gegnerSchwer   = gegnerHolzAus && gegner.atk.typ === 'schwer';
    const gegnerOffen    = (gegner.st === 'angriff' && gegner.atk && gegner.atk.phase === 'nach') ||
                           gegner.st === 'taumeln' || gegner.betaeubt > 0;
    const ichSchneller   = w.leicht.vor + w.leicht.nach < gw.leicht.vor + gw.leicht.nach;

    // Lieblingsabstand: knapp in der eigenen Reichweite. Wer weiter
    // reicht als der andere, bleibt genau dort, wo er nicht erreicht wird.
    let wunsch = (w.leicht.mindest || 0) + (w.leicht.weite - (w.leicht.mindest || 0)) * 0.78;
    // Vor einem schweren Schlag lieber ausweichen als tauschen
    const weichtAus = gegnerSchwer && ichSchneller && ab < gw.schwer.weite + 10;
    if (weichtAus) wunsch = gw.schwer.weite + 22;

    if (ab > wunsch + 6) { if (hin > 0) e.re = 1; else e.li = 1; }
    else if (ab < wunsch - 10) { if (hin > 0) e.li = 1; else e.re = 1; }

    // Höhenunterschied ausgleichen
    if (gegner.y < ich.y - 18 && ich.boden && (bot_t % 44) < 3) e.sp = 1;

    // Deckung, wenn der Gegner ausholt und nah genug ist
    if (!weichtAus && gegnerHolzAus && ab < gw.leicht.weite + 14 && ich.ausd > 26) {
      if (w.parade) { if ((bot_t % 60) < 34 * staerke) e.bl = 1; }
      else if ((bot_t % 100) < 52 * staerke) e.bl = 1;
    }

    // Zuschlagen — nur, wenn es auch trifft
    const mindest = w.leicht.mindest || 0;
    if (!e.bl && !weichtAus && ab < w.leicht.weite && ab > mindest && ich.ausd > w.leicht.ausdauer + 6) {
      const schwerLohnt = gegnerOffen && ich.ausd > w.schwer.ausdauer + 10 && ab < w.schwer.weite && ab > (w.schwer.mindest || 0);
      if (schwerLohnt && (bot_t % 7) === 0) e.a2 = 1;
      else if ((bot_t % Math.max(5, Math.round(w.leicht.vor + w.leicht.nach) - 4 * staerke)) === 0) e.a1 = 1;
    }

    // gelegentlich ausweichen, damit es nicht zum Stillstand kommt
    if (ab < 22 && (bot_t % 150) < 12) { if (hin > 0) e.li = 1; else e.re = 1; }

    // Nicht über die Kante laufen
    if (arena.abgrund && ich.boden) {
      const richtungGeht = (e.re ? 1 : 0) - (e.li ? 1 : 0);
      if (richtungGeht !== 0 && !traegtBoden(arena, ich.x + richtungGeht * 18, ich.y)) {
        e.li = 0; e.re = 0;
      }
    }

    return e;
  }

  return { neu, schritt, packen, auspacken, bot, rundeAufbauen, MAX_AUSD, HALB, KOPF, koerper, schlagFlaeche };
})();
