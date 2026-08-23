/* ============================================================
   PIXEL ARENA — Ablauf
   ------------------------------------------------------------
   Hier hängt alles zusammen: Menüs, Freundesliste, Waffenwahl
   und die Schleife, die den Kampf antreibt.

   Rollenverteilung im Duell:
     Der Gastgeber rechnet den Kampf und schickt Momentaufnahmen.
     Der Gast schickt nur seine Tasten und zeichnet, was ankommt.
   ============================================================ */

(() => {

  const $  = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const schirm = $('#schirm');
  const ctx = schirm.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  /* ============================================================
     Zustand
     ============================================================ */

  const S = {
    lage: 'menu',              // menu | waffen | kampf
    art: 'aus',                // uebung | netz
    rolle: 'aus',              // gastgeber | gast | uebung
    plan: { modus: 'wankel', arenaId: 'kolosseum' },
    gegnerCode: null,
    gegnerName: 'GEGNER',
    meineWaffe: 'langschwert',
    gegnerWaffe: null,
    meinBereit: false,
    gegnerBereit: false,
    m: null,
    meineNr: 0,
    eingabe: { li: 0, re: 0, sp: 0, a1: 0, a2: 0, bl: 0 },
    gastEingabe: { li: 0, re: 0, sp: 0, a1: 0, a2: 0, bl: 0 },
    letzteGesendet: '',
    namen: ['', ''],
  };

  /* ============================================================
     Bildgröße
     ============================================================ */

  function anpassen() {
    const b = window.innerWidth, h = window.innerHeight;
    const s = Math.max(1, Math.floor(Math.min(b / BREITE, h / HOEHE) * 100) / 100);
    schirm.style.width = Math.floor(BREITE * s) + 'px';
    schirm.style.height = Math.floor(HOEHE * s) + 'px';
  }
  window.addEventListener('resize', anpassen);

  /* ============================================================
     Schirme und Meldungen
     ============================================================ */

  function zeige(id) {
    $$('.schirm').forEach(e => e.classList.toggle('an', e.id === id));
    $('#kopf').classList.toggle('weg', id === null);
    if (id === 's-waffen') waffenSchirmAuffrischen();
  }

  let toastUhr = null;
  function toast(text, dauer = 3400) {
    const t = $('#toast');
    t.textContent = text; t.classList.remove('weg');
    clearTimeout(toastUhr);
    toastUhr = setTimeout(() => t.classList.add('weg'), dauer);
  }

  function melden(titel, text, knoepfe) {
    $('#melde-titel').textContent = titel;
    $('#melde-text').textContent = text;
    const k = $('#melde-knoepfe');
    k.innerHTML = '';
    for (const b of knoepfe) {
      const el = document.createElement('button');
      el.textContent = b.text;
      if (b.haupt) el.className = 'haupt';
      el.onclick = () => { $('#melde-schicht').classList.add('weg'); if (b.tun) b.tun(); };
      k.appendChild(el);
    }
    $('#melde-schicht').classList.remove('weg');
  }
  const meldungZu = () => $('#melde-schicht').classList.add('weg');

  /* ============================================================
     Menü: eigene Angaben
     ============================================================ */

  function ichAuffrischen() {
    const id = NETZ.huebsch(NETZ.N.ich.code);
    $('#meine-id').textContent = id;
    $('#meine-id-2').textContent = id;
    $('#name-feld').value = NETZ.N.ich.name;
  }

  function statusAuffrischen() {
    const an = NETZ.N.bereit;
    const s = $('#kopf-status');
    s.querySelector('.punkt').classList.toggle('an', an);
    s.querySelector('span:last-child').textContent =
      an ? 'verbunden' : (NETZ.N.fehler || 'verbinde …');
  }

  /* ============================================================
     Menü: Freundesliste
     ============================================================ */

  function freundeAuffrischen() {
    const liste = $('#freunde-liste');
    liste.innerHTML = '';
    if (!NETZ.N.freunde.length) {
      liste.innerHTML = '<div class="leer">Noch keine Freunde. Füge oben jemanden über seine ID hinzu.</div>';
    }
    for (const f of NETZ.N.freunde) {
      const an = !!NETZ.N.online[f.code];
      const z = document.createElement('div');
      z.className = 'zeile';
      z.innerHTML =
        `<i class="lampe ${an ? 'an' : ''}"></i>` +
        `<span class="nam">${escape(f.name)}</span>` +
        `<span class="kod">${NETZ.huebsch(f.code)}</span>`;

      const kd = document.createElement('button');
      kd.textContent = an ? 'DUELL' : 'OFFLINE';
      kd.disabled = !an;
      kd.onclick = () => duellVorbereiten(f);
      z.appendChild(kd);

      const kw = document.createElement('button');
      kw.textContent = '×';
      kw.title = 'Freund entfernen';
      kw.onclick = () => melden('Freund entfernen?',
        `${f.name} wird aus deiner Liste gelöscht.`,
        [{ text: 'ENTFERNEN', haupt: true, tun: () => NETZ.freundEntfernen(f.code) }, { text: 'ABBRECHEN' }]);
      z.appendChild(kw);

      liste.appendChild(z);
    }

    // Offene Anfragen
    const ab = $('#anfragen-block'), al = $('#anfragen-liste');
    al.innerHTML = '';
    ab.classList.toggle('weg', NETZ.N.offeneAnfragen.length === 0);
    for (const a of NETZ.N.offeneAnfragen) {
      const z = document.createElement('div');
      z.className = 'zeile';
      z.innerHTML = `<i class="lampe an"></i><span class="nam">${escape(a.name)}</span>` +
                    `<span class="kod">${NETZ.huebsch(a.code)}</span>`;
      const ja = document.createElement('button'); ja.textContent = 'ANNEHMEN'; ja.className = 'haupt';
      ja.onclick = () => { NETZ.anfrageBeantworten(a.code, true); toast(a.name + ' ist jetzt dein Freund.'); };
      const nein = document.createElement('button'); nein.textContent = 'ABLEHNEN';
      nein.onclick = () => NETZ.anfrageBeantworten(a.code, false);
      z.appendChild(ja); z.appendChild(nein);
      al.appendChild(z);
    }
  }

  const escape = (t) => String(t).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

  /* ============================================================
     Arena- und Moduswahl
     ============================================================ */

  function arenenBauen(behaelter, beiWahl) {
    behaelter.innerHTML = '';
    for (const a of ARENEN.liste) {
      const k = document.createElement('button');
      k.className = 'arena' + (a.id === S.plan.arenaId ? ' gewaehlt' : '');
      k.dataset.arena = a.id;
      const c = document.createElement('canvas');
      c.width = a.mini.width; c.height = a.mini.height;
      c.getContext('2d').drawImage(a.mini, 0, 0);
      k.appendChild(c);
      const t = document.createElement('div');
      t.className = 'txt';
      t.innerHTML = `<b>${a.name.toUpperCase()}</b><em>${a.untertitel}</em>`;
      k.appendChild(t);
      k.onclick = () => {
        S.plan.arenaId = a.id;
        Array.from(behaelter.children).forEach(e => e.classList.toggle('gewaehlt', e.dataset.arena === a.id));
        if (beiWahl) beiWahl(a.id);
      };
      behaelter.appendChild(k);
    }
  }

  function modusBauen(behaelter, beiWahl) {
    Array.from(behaelter.children).forEach(k => {
      k.onclick = () => {
        S.plan.modus = k.dataset.modus;
        Array.from(behaelter.children).forEach(e => e.classList.toggle('gewaehlt', e === k));
        if (beiWahl) beiWahl(S.plan.modus);
      };
    });
  }

  const zufaellig = (liste) => liste[Math.floor(Math.random() * liste.length)];
  const istZufall = () => S.plan.modus === 'random';

  /* Im Random-Duell würfelt der Gastgeber Arena und beide Waffen aus. */
  function auslosen() {
    return {
      arenaId: zufaellig(ARENEN.liste).id,
      waffen: [zufaellig(WAFFEN_LISTE), zufaellig(WAFFEN_LISTE)],
    };
  }

  function arenaHinweisSetzen() {
    const h = $('#arena-hinweis');
    const zufall = istZufall();
    if (h) {
      h.textContent = zufall
        ? '— wird ausgelost, deine Auswahl zählt hier nicht'
        : (S.plan.modus === 'knockout'
            ? '— Runde 1; die weiteren Runden laufen auf zwei anderen Arenen'
            : '');
    }
    $$('#arena-wahl .arena').forEach(e => e.classList.toggle('gesperrt', zufall));
    $$('#u-arena-wahl .arena').forEach(e => e.classList.toggle('gesperrt', zufall));
  }

  /* ============================================================
     Duell einrichten (Gastgeber)
     ============================================================ */

  function duellVorbereiten(f) {
    S.gegnerCode = f.code; S.gegnerName = f.name;
    S.rolle = 'gastgeber'; S.art = 'netz';
    $('#duell-gegner').textContent = f.name;
    $('#duell-hinweis').textContent = '';
    $('#k-einladen').disabled = false;
    arenaHinweisSetzen();
    zeige('s-duell');
  }

  function einladungSenden() {
    if (!S.gegnerCode) return;
    const ok = NETZ.einladen(S.gegnerCode, { modus: S.plan.modus, arenaId: S.plan.arenaId });
    if (!ok) { $('#duell-hinweis').textContent = 'Verbindung verloren — ist dein Freund noch online?'; return; }
    $('#k-einladen').disabled = true;
    $('#duell-hinweis').textContent = 'Einladung verschickt — warte auf Antwort …';
  }

  /* ============================================================
     Waffenwahl
     ============================================================ */

  const waffenBilder = {};   // id -> {leinwand, ctx}

  function waffenBauen() {
    const b = $('#waffen-wahl');
    b.innerHTML = '';
    for (const id of WAFFEN_LISTE) {
      const w = WAFFEN[id];
      const k = document.createElement('button');
      k.className = 'waffe' + (id === S.meineWaffe ? ' gewaehlt' : '');
      k.dataset.waffe = id;

      const c = document.createElement('canvas');
      c.width = FIGUR.BREIT; c.height = FIGUR.HOCH;
      k.appendChild(c);
      waffenBilder[id] = c.getContext('2d');
      waffenBilder[id].imageSmoothingEnabled = false;

      const t = document.createElement('b'); t.textContent = w.name.toUpperCase();
      k.appendChild(t);

      const werte = document.createElement('div');
      werte.className = 'werte';
      const messen = [
        ['WUCHT', Math.min(1, w.leicht.schaden / 40)],
        ['TEMPO', (w.tempo - 0.78) / 0.5],
        ['WEITE', (w.leicht.weite - 16) / 44],
        ['DECKUNG', w.block],
      ];
      for (const [n, v] of messen) {
        const z = document.createElement('div');
        z.className = 'balken-zeile';
        z.innerHTML = `<span>${n}</span><span class="sp"><i style="width:${Math.round(Math.max(.06, Math.min(1, v)) * 100)}%"></i></span>`;
        werte.appendChild(z);
      }
      k.appendChild(werte);

      k.onclick = () => waffeWaehlen(id);
      b.appendChild(k);
    }

    const t = document.createElement('div');
    t.className = 'waffen-text'; t.id = 'waffen-text';
    b.parentNode.insertBefore(t, b.nextSibling);
  }

  function waffeWaehlen(id) {
    if (S.meinBereit) return;
    S.meineWaffe = id;
    $$('#waffen-wahl .waffe').forEach(e => e.classList.toggle('gewaehlt', e.dataset.waffe === id));
    waffenTextSetzen(id);
    if (S.art === 'netz') NETZ.anGegner({ t: 'waffe', waffe: id });
  }

  function waffenTextSetzen(id) {
    const w = WAFFEN[id];
    const el = $('#waffen-text');
    if (!el) return;
    el.innerHTML =
      `<b>${w.name.toUpperCase()}</b> — ${escape(w.text)}<br>` +
      `<span class="gut">+ ${w.staerken.join(' · ')}</span><br>` +
      `<span class="schlecht">− ${w.schwaechen.join(' · ')}</span>`;
  }

  function waffenSchirmAuffrischen() {
    const a = ARENEN.nach_id[S.plan.arenaId];
    const modusText = S.plan.modus === 'wankel' ? 'WANKEL — 500 Leben, ein Kampf'
      : S.plan.modus === 'knockout' ? 'KNOCKOUT — drei Runden, drei Arenen'
      : 'RANDOM-DUELL — 500 Leben, Waffe und Arena ausgelost';
    const wo = S.plan.modus === 'random' ? 'Arena: wird ausgelost'
      : S.plan.modus === 'knockout' ? 'Start ' + a.wo : 'Arena: ' + a.name;
    $('#waffen-unter').textContent =
      modusText + ' · ' + wo + (S.art === 'uebung' ? ' · Übung' : ' · gegen ' + S.gegnerName);
    $('#gegner-name').textContent = S.art === 'uebung' ? 'ÜBUNGSGEGNER' : S.gegnerName.toUpperCase();
    gegnerStandSetzen();

    const zufall = istZufall();
    $('#waffen-wahl').classList.toggle('weg', zufall);
    $('#waffen-los').classList.toggle('weg', !zufall);
    const wt = $('#waffen-text');
    if (wt) wt.classList.toggle('weg', zufall);
    $('#s-waffen').querySelector('h2').textContent = zufall ? 'BEREIT MACHEN' : 'WAFFE WÄHLEN';

    if (!zufall) {
      waffenTextSetzen(S.meineWaffe);
      $$('#waffen-wahl .waffe').forEach(e => e.classList.toggle('gewaehlt', e.dataset.waffe === S.meineWaffe));
    }
    $('#k-bereit').textContent = S.meinBereit ? 'WARTE …' : 'BEREIT';
    $('#k-bereit').disabled = S.meinBereit;
  }

  function gegnerStandSetzen() {
    const el = $('#gegner-stand');
    if (istZufall()) {
      el.textContent = S.gegnerBereit ? 'bereit' : 'macht sich bereit …';
      el.className = S.gegnerBereit ? 'fertig' : 'wartet';
      return;
    }
    if (S.art === 'uebung') { el.textContent = 'wählt zufällig'; el.className = 'wartet'; return; }
    if (S.gegnerBereit) {
      el.textContent = 'bereit' + (S.gegnerWaffe ? ' — ' + WAFFEN[S.gegnerWaffe].name : '');
      el.className = 'fertig';
    } else {
      el.textContent = S.gegnerWaffe ? 'wählt ' + WAFFEN[S.gegnerWaffe].name + ' …' : 'wählt noch …';
      el.className = 'wartet';
    }
  }

  function bereitDruecken() {
    if (S.meinBereit) return;
    S.meinBereit = true;
    $('#k-bereit').textContent = 'WARTE …';
    $('#k-bereit').disabled = true;

    if (S.art === 'uebung') {
      let arenaId = S.plan.arenaId, meine = S.meineWaffe;
      if (istZufall()) {
        const los = auslosen();
        arenaId = los.arenaId; meine = los.waffen[0]; S.gegnerWaffe = los.waffen[1];
      } else {
        const rest = WAFFEN_LISTE.filter(w => w !== S.meineWaffe);
        S.gegnerWaffe = rest[Math.floor(Math.random() * rest.length)];
      }
      kampfStarten({
        modus: S.plan.modus, arenaId,
        waffen: [meine, S.gegnerWaffe],
        namen: [NETZ.N.ich.name, 'ÜBUNGSGEGNER'],
        samen: Math.floor(Math.random() * 1000),
      }, 'uebung', 0);
      return;
    }

    // Die Waffe reist mit: Wer nie eine anklickt, bleibt bei der
    // Voreinstellung — der Gastgeber darf darauf nicht ewig warten.
    NETZ.anGegner({ t: 'bereit', wert: true, waffe: S.meineWaffe });
    pruefeStart();
  }

  /* Beim Betreten des Waffenbildschirms die eigene Voreinstellung melden,
     damit der andere von Anfang an sieht, womit man antritt. */
  function waffenSchirmBetreten() {
    S.meinBereit = false; S.gegnerBereit = false;
    S.lage = 'waffen';
    zeige('s-waffen');
    if (S.art === 'netz') NETZ.anGegner({ t: 'waffe', waffe: S.meineWaffe });
  }

  function pruefeStart() {
    if (S.rolle !== 'gastgeber') return;
    if (!(S.meinBereit && S.gegnerBereit)) return;
    const los = istZufall() ? auslosen() : null;
    const cfg = {
      modus: S.plan.modus,
      arenaId: los ? los.arenaId : S.plan.arenaId,
      waffen: los ? los.waffen : [S.meineWaffe, S.gegnerWaffe || 'langschwert'],
      namen: [NETZ.N.ich.name, S.gegnerName],
      samen: Math.floor(Math.random() * 1000),
    };
    NETZ.anGegner({ t: 'start', cfg });
    kampfStarten(cfg, 'gastgeber', 0);
  }

  /* --- kleine Vorschau-Animation in der Waffenwahl --- */
  let vorschauUhr = 0;
  function waffenVorschau(dt) {
    vorschauUhr += dt;
    for (const id of WAFFEN_LISTE) {
      const c = waffenBilder[id];
      if (!c) continue;
      c.clearRect(0, 0, FIGUR.BREIT, FIGUR.HOCH);
      const team = id === S.meineWaffe ? 'blau' : 'rot';
      FIGUR.schaubild(c, id, id === S.meineWaffe ? 'blau' : 'blau',
        FIGUR.FUSS_X, FIGUR.FUSS_Y + 8, (vorschauUhr / 2000) + WAFFEN_LISTE.indexOf(id) * 0.13);
    }
  }

  /* ============================================================
     Kampf
     ============================================================ */

  function kampfStarten(cfg, rolle, meineNr) {
    S.rolle = rolle;
    S.meineNr = meineNr;
    S.namen = cfg.namen;
    S.m = KAMPF.neu(cfg);
    S.m.namen = cfg.namen;
    ANZEIGE.zuruecksetzen();
    S.eingabe = { li: 0, re: 0, sp: 0, a1: 0, a2: 0, bl: 0 };
    S.gastEingabe = { li: 0, re: 0, sp: 0, a1: 0, a2: 0, bl: 0 };
    for (const f of S.m.kaempfer) { f.zx = f.x; f.zy = f.y; }
    S.lage = 'kampf';
    zeige(null);
    meldungZu();
    anpassen();
  }

  function kampfBeenden(zurueckZu) {
    S.lage = 'menu';
    S.m = null;
    S.meinBereit = S.gegnerBereit = false;
    S.gegnerWaffe = null;
    zeige(zurueckZu || 's-menu');
  }

  function duellAbbrechen() {
    if (S.art === 'netz') NETZ.duellVerlassen();
    S.art = 'aus'; S.rolle = 'aus'; S.gegnerCode = null;
    kampfBeenden('s-freunde');
  }

  function nochmal() {
    S.m = null;
    waffenSchirmBetreten();
  }

  /* ============================================================
     Tasten
     ============================================================ */

  const TASTEN = {
    KeyA: 'li', ArrowLeft: 'li',
    KeyD: 're', ArrowRight: 're',
    KeyW: 'sp', ArrowUp: 'sp',
    KeyJ: 'a1', KeyF: 'a1',
    KeyK: 'a2', KeyG: 'a2',
    KeyL: 'bl', ShiftLeft: 'bl', ShiftRight: 'bl',
  };

  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;

    if (e.code === 'Escape' && S.lage === 'kampf') {
      melden('Kampf verlassen?', 'Das Duell wird für beide beendet.',
        [{ text: 'VERLASSEN', haupt: true, tun: duellAbbrechen }, { text: 'WEITERKÄMPFEN' }]);
      return;
    }
    if (e.code === 'Space' && S.lage === 'kampf' && S.m && S.m.phase === 'ende' && S.m.phaseT > 40) {
      e.preventDefault();
      if (S.art === 'uebung') nochmal();
      else { NETZ.anGegner({ t: 'nochmal' }); nochmal(); }
      return;
    }
    const k = TASTEN[e.code];
    if (k) { S.eingabe[k] = 1; if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault(); }
  });

  window.addEventListener('keyup', (e) => {
    const k = TASTEN[e.code];
    if (k) S.eingabe[k] = 0;
  });

  window.addEventListener('blur', () => { for (const k in S.eingabe) S.eingabe[k] = 0; });

  /* ============================================================
     Schleife
     ============================================================ */

  const SCHRITT_MS = 1000 / 60;
  let letzteZeit = performance.now(), speicher = 0;

  function schleife(jetzt) {
    requestAnimationFrame(schleife);
    let dt = jetzt - letzteZeit;
    letzteZeit = jetzt;
    if (dt > 250) dt = 250;

    if (S.lage === 'waffen') waffenVorschau(dt);

    if (S.lage !== 'kampf' || !S.m) return;

    speicher += dt;
    let schritte = 0;
    while (speicher >= SCHRITT_MS && schritte < 5) {
      speicher -= SCHRITT_MS;
      schritte++;
      kampfSchritt();
    }
    ANZEIGE.takt();
    zeichnen();
  }

  function kampfSchritt() {
    const m = S.m;

    if (S.rolle === 'gastgeber' || S.rolle === 'uebung') {
      const eig = [null, null];
      eig[S.meineNr] = S.eingabe;
      if (S.rolle === 'uebung') {
        eig[1] = KAMPF.bot(m, m.kaempfer[1], m.kaempfer[0]);
      } else {
        eig[1] = S.gastEingabe;
      }
      KAMPF.schritt(m, eig);

      // Ereignisse zuerst selbst auswerten, dann verschicken
      const ev = m.ereignisse.slice();
      for (const e of ev) ANZEIGE.ereignis(e, m);

      if (S.rolle === 'gastgeber') NETZ.anGegner(KAMPF.packen(m));
      else m.ereignisse = [];

      for (const f of m.kaempfer) { f.zx = f.x; f.zy = f.y; }

    } else {
      // Gast: Tasten schicken, Bild weich nachziehen
      m.schritt++;
      const jetzt = JSON.stringify(S.eingabe);
      if (jetzt !== S.letzteGesendet) {
        S.letzteGesendet = jetzt;
        NETZ.anGegner({ t: 'eingabe', e: S.eingabe });
      }
      for (const f of m.kaempfer) {
        f.zx += (f.x - f.zx) * 0.5;
        f.zy += (f.y - f.zy) * 0.5;
        if (Math.abs(f.x - f.zx) > 40) { f.zx = f.x; f.zy = f.y; }
      }
      for (const f of m.kaempfer) f.t++;
    }
  }

  function zeichnen() {
    const m = S.m;
    // Beim Gast wird die geglättete Stellung gezeichnet
    const echt = m.kaempfer.map(f => [f.x, f.y]);
    if (S.rolle === 'gast') m.kaempfer.forEach(f => { f.x = f.zx; f.y = f.zy; });
    ANZEIGE.malen(ctx, m, m.namen || S.namen, S.meineNr);
    if (S.rolle === 'gast') m.kaempfer.forEach((f, i) => { f.x = echt[i][0]; f.y = echt[i][1]; });
  }

  /* ============================================================
     Netzwerk-Rückrufe
     ============================================================ */

  NETZ.N.beim.status = () => { statusAuffrischen(); freundeAuffrischen(); };
  NETZ.N.beim.freunde = () => freundeAuffrischen();
  NETZ.N.beim.hinweis = (t) => { toast(t); freundeAuffrischen(); };

  NETZ.N.beim.anfrage = (a) => {
    freundeAuffrischen();
    melden('Freundschaftsanfrage', `${a.name} (${NETZ.huebsch(a.code)}) möchte dich als Freund hinzufügen.`, [
      { text: 'ANNEHMEN', haupt: true, tun: () => { NETZ.anfrageBeantworten(a.code, true); toast(a.name + ' ist jetzt dein Freund.'); } },
      { text: 'ABLEHNEN', tun: () => NETZ.anfrageBeantworten(a.code, false) },
    ]);
  };

  NETZ.N.beim.einladung = (e) => {
    if (S.lage === 'kampf') { NETZ.senden(e.code, { t: 'einladungAntwort', ok: false, grund: 'kämpft gerade' }); return; }
    const a = ARENEN.nach_id[e.plan.arenaId] || ARENEN.liste[0];
    const modus = e.plan.modus === 'wankel' ? 'WANKEL — 500 Leben, ein Kampf'
      : e.plan.modus === 'knockout' ? 'KNOCKOUT — drei Runden auf drei Arenen'
      : 'RANDOM-DUELL — Waffe und Arena werden ausgelost';
    const arenaZeile = e.plan.modus === 'random' ? 'Arena: wird ausgelost' : `Arena: ${a.name} — ${a.untertitel}`;
    melden('Duell-Einladung', `${e.name} fordert dich heraus.\n\nModus: ${modus}\n${arenaZeile}`, [
      {
        text: 'ANNEHMEN', haupt: true, tun: () => {
          S.art = 'netz'; S.rolle = 'gast';
          S.gegnerCode = e.code; S.gegnerName = e.name;
          S.plan = { modus: e.plan.modus, arenaId: e.plan.arenaId };
          S.meineNr = 1; S.gegnerWaffe = null;
          NETZ.einladungBeantworten(e.code, true);
          waffenSchirmBetreten();
        },
      },
      { text: 'ABLEHNEN', tun: () => NETZ.einladungBeantworten(e.code, false, 'abgelehnt') },
    ]);
  };

  NETZ.N.beim.einladungAntwort = (a) => {
    if (a.ok) {
      S.gegnerWaffe = null;
      waffenSchirmBetreten();
    } else {
      $('#k-einladen').disabled = false;
      $('#duell-hinweis').textContent = S.gegnerName + ' hat abgelehnt' + (a.grund ? ' (' + a.grund + ')' : '') + '.';
    }
  };

  NETZ.N.beim.gegnerWaffe = (w) => { S.gegnerWaffe = w; gegnerStandSetzen(); pruefeStart(); };
  NETZ.N.beim.gegnerBereit = (wert, waffe) => {
    S.gegnerBereit = wert !== false;
    if (waffe) S.gegnerWaffe = waffe;
    gegnerStandSetzen(); pruefeStart();
  };

  NETZ.N.beim.start = (cfg) => {
    S.plan = { modus: cfg.modus, arenaId: cfg.arenaId };
    S.meineWaffe = cfg.waffen[1]; S.gegnerWaffe = cfg.waffen[0];
    kampfStarten(cfg, 'gast', 1);
  };

  NETZ.N.beim.eingabe = (e) => { if (S.rolle === 'gastgeber') S.gastEingabe = e; };

  NETZ.N.beim.bild = (s) => {
    if (S.rolle !== 'gast' || !S.m) return;
    const ev = KAMPF.auspacken(S.m, s);
    for (const e of ev) ANZEIGE.ereignis(e, S.m);
  };

  NETZ.N.beim.nochmal = () => { if (S.lage === 'kampf' || S.lage === 'waffen') nochmal(); };

  NETZ.N.beim.gegnerWeg = () => {
    if (S.lage === 'kampf' || S.lage === 'waffen') {
      S.art = 'aus'; S.rolle = 'aus';
      kampfBeenden('s-freunde');
      melden('Duell beendet', 'Dein Gegner hat das Duell verlassen.', [{ text: 'ALLES KLAR', haupt: true }]);
    }
    freundeAuffrischen();
  };

  /* ============================================================
     Knöpfe verdrahten
     ============================================================ */

  $('#k-freunde').onclick = () => { freundeAuffrischen(); zeige('s-freunde'); };
  $('#k-hilfe').onclick = () => zeige('s-hilfe');
  $('#k-uebung').onclick = () => {
    S.art = 'uebung'; S.rolle = 'uebung'; S.gegnerName = 'ÜBUNGSGEGNER';
    zeige('s-uebung');
  };
  $$('.zurueck').forEach(b => b.onclick = () => zeige(b.dataset.ziel));

  // Beim Tippen nur merken — erst beim Verlassen des Feldes säubern,
  // damit man den Namen auch löschen und neu schreiben kann.
  $('#name-feld').oninput = (e) => NETZ.nameSetzen(e.target.value);
  $('#name-feld').onblur = (e) => { e.target.value = NETZ.N.ich.name; };

  $('#id-kopieren').onclick = async () => {
    const id = NETZ.huebsch(NETZ.N.ich.code);
    try { await navigator.clipboard.writeText(id); toast('ID kopiert: ' + id); }
    catch (e) { toast('Deine ID: ' + id); }
  };

  $('#k-anfragen').onclick = () => {
    const f = $('#freund-feld');
    const h = $('#freund-hinweis');
    h.className = 'hinweis';
    NETZ.freundAnfragen(f.value, (fehler, gut) => {
      if (fehler) { h.textContent = fehler; h.className = 'hinweis schlecht'; }
      else { h.textContent = gut; h.className = 'hinweis gut'; f.value = ''; }
    });
  };
  $('#freund-feld').addEventListener('keydown', e => { if (e.key === 'Enter') $('#k-anfragen').click(); });

  $('#k-einladen').onclick = einladungSenden;
  $('#k-bereit').onclick = bereitDruecken;
  $('#k-duell-ab').onclick = () => {
    if (S.art === 'uebung') { S.art = 'aus'; kampfBeenden('s-menu'); }
    else duellAbbrechen();
  };

  $('#k-uebung-start').onclick = () => {
    S.gegnerWaffe = null;
    waffenSchirmBetreten();
  };

  /* ============================================================
     Los geht's
     ============================================================ */

  SPR.vorbereiten();
  ARENEN.vorbereiten();

  modusBauen($('#modus-wahl'), arenaHinweisSetzen);
  modusBauen($('#u-modus-wahl'), arenaHinweisSetzen);
  arenenBauen($('#arena-wahl'));
  arenenBauen($('#u-arena-wahl'));
  waffenBauen();

  NETZ.starten();
  ichAuffrischen();
  statusAuffrischen();
  freundeAuffrischen();
  anpassen();
  requestAnimationFrame(schleife);

  // Für die Fehlersuche in der Konsole
  window.PA = { S, NETZ, KAMPF, ARENEN, WAFFEN, zeige, kampfStarten };
})();
