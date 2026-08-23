/* ============================================================
   PIXEL ARENA — Freunde und Verbindung
   ------------------------------------------------------------
   Es gibt keinen eigenen Server. Jeder Spieler hat eine feste ID,
   die im Browser gespeichert bleibt. Über den öffentlichen
   PeerJS-Vermittler finden sich zwei Browser anhand dieser ID;
   danach laufen alle Spieldaten direkt zwischen ihnen.

   Wichtig zu wissen: Eine Freundschaftsanfrage erreicht nur
   jemanden, der Pixel Arena gerade offen hat. Ist die Anfrage
   einmal angenommen, kennen sich beide Seiten dauerhaft.
   ============================================================ */

const NETZ = (() => {

  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const VORSATZ = 'pxlarena1-';
  const SP_ICH = 'pixelarena_ich_v1';
  const SP_FREUNDE = 'pixelarena_freunde_v1';

  const peerId = (code) => VORSATZ + code.toLowerCase();

  /* ---------- eigene Kennung ---------- */

  function codeErzeugen() {
    let s = '';
    for (let i = 0; i < 8; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    return s;
  }
  const huebsch = (code) => code.slice(0, 4) + '-' + code.slice(4);
  const roh = (t) => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '');

  function ichLaden() {
    try {
      const g = JSON.parse(localStorage.getItem(SP_ICH));
      if (g && g.code && g.code.length === 8) return g;
    } catch (e) {}
    const neu = { code: codeErzeugen(), name: 'RITTER ' + Math.floor(Math.random() * 90 + 10) };
    localStorage.setItem(SP_ICH, JSON.stringify(neu));
    return neu;
  }

  function ichSpeichern() { localStorage.setItem(SP_ICH, JSON.stringify(N.ich)); }

  function freundeLaden() {
    try { const f = JSON.parse(localStorage.getItem(SP_FREUNDE)); if (Array.isArray(f)) return f; } catch (e) {}
    return [];
  }
  function freundeSpeichern() { localStorage.setItem(SP_FREUNDE, JSON.stringify(N.freunde)); }

  /* ---------- Zustand ---------- */

  const N = {
    ich: null,
    freunde: [],            // [{code, name}]
    verb: {},               // code -> DataConnection
    online: {},             // code -> true
    peer: null,
    bereit: false,
    fehler: '',
    offeneAnfragen: [],     // eingehende Freundschaftsanfragen [{code, name}]
    gegner: null,           // code des aktuellen Duellpartners
    rolle: 'aus',           // aus | gastgeber | gast
    beim: {},               // Rückrufe, von der Oberfläche gesetzt
  };

  const melden = (name, ...a) => { if (typeof N.beim[name] === 'function') N.beim[name](...a); };
  const istFreund = (code) => N.freunde.some(f => f.code === code);
  const freund = (code) => N.freunde.find(f => f.code === code);

  /* ---------- Start ---------- */

  function starten() {
    N.ich = ichLaden();
    N.freunde = freundeLaden();
    if (typeof Peer === 'undefined') { N.fehler = 'Verbindungsteil nicht geladen'; melden('status'); return; }

    N.peer = new Peer(peerId(N.ich.code), { debug: 0 });

    N.peer.on('open', () => {
      N.bereit = true; N.fehler = '';
      melden('status');
      alleFreundeRufen();
    });

    N.peer.on('connection', (c) => annehmen(c));

    N.peer.on('error', (e) => {
      const art = e && e.type;
      if (art === 'peer-unavailable') return;              // Freund ist offline, nicht schlimm
      if (art === 'unavailable-id') {
        // sehr selten: die ID ist beim Vermittler noch belegt — neue nehmen
        N.ich.code = codeErzeugen(); ichSpeichern();
        setTimeout(() => { try { N.peer.destroy(); } catch (x) {} starten(); }, 400);
        return;
      }
      N.fehler = 'Verbindungsfehler: ' + (art || e.message || e);
      N.bereit = false;
      melden('status');
    });

    N.peer.on('disconnected', () => { N.bereit = false; melden('status'); try { N.peer.reconnect(); } catch (e) {} });

    setInterval(pflegen, 6000);
  }

  /* ---------- Verbindungen ---------- */

  function verbinden(code, zweck) {
    if (!N.peer || !N.bereit) return null;
    const alt = N.verb[code];
    if (alt && alt.open) return alt;
    const c = N.peer.connect(peerId(code), {
      reliable: true, serialization: 'json',
      metadata: { code: N.ich.code, name: N.ich.name, zweck: zweck || 'freund' },
    });
    if (c) einrichten(c, code);
    return c;
  }

  function annehmen(c) {
    const meta = c.metadata || {};
    const code = roh(meta.code || '');
    if (!code) { try { c.close(); } catch (e) {} return; }
    einrichten(c, code, meta);
  }

  function einrichten(c, code, meta) {
    const alt = N.verb[code];
    if (alt && alt !== c && alt.open) { try { alt.close(); } catch (e) {} }
    N.verb[code] = c;
    c.pxCode = code;

    c.on('open', () => {
      N.online[code] = true;
      senden(code, { t: 'hallo', code: N.ich.code, name: N.ich.name });
      if (meta && meta.zweck === 'anfrage' && !istFreund(code)) {
        // wird gleich als Anfrage-Nachricht bestätigt
      }
      melden('freunde');
    });

    c.on('data', (m) => empfangen(code, m, c));

    c.on('close', () => {
      if (N.verb[code] === c) { delete N.verb[code]; N.online[code] = false; }
      if (N.gegner === code) melden('gegnerWeg');
      melden('freunde');
    });

    c.on('error', () => { N.online[code] = false; melden('freunde'); });
  }

  function senden(code, obj) {
    const c = N.verb[code];
    if (c && c.open) { try { c.send(obj); return true; } catch (e) {} }
    return false;
  }

  const anGegner = (obj) => N.gegner ? senden(N.gegner, obj) : false;

  function alleFreundeRufen() {
    for (const f of N.freunde) if (!N.verb[f.code] || !N.verb[f.code].open) verbinden(f.code, 'freund');
  }

  function pflegen() {
    if (!N.bereit) return;
    alleFreundeRufen();
    for (const code in N.verb) if (N.verb[code] && N.verb[code].open) senden(code, { t: 'puls' });
  }

  /* ---------- Nachrichten ---------- */

  function empfangen(code, m, c) {
    if (!m || !m.t) return;
    N.online[code] = true;

    switch (m.t) {
      case 'hallo': {
        const f = freund(code);
        if (f && m.name && f.name !== m.name) { f.name = m.name; freundeSpeichern(); }
        melden('freunde');
        break;
      }
      case 'puls': break;

      case 'freundAnfrage': {
        if (istFreund(code)) { senden(code, { t: 'freundAntwort', ok: true, name: N.ich.name }); break; }
        if (!N.offeneAnfragen.some(a => a.code === code)) {
          N.offeneAnfragen.push({ code, name: m.name || huebsch(code) });
          melden('anfrage', { code, name: m.name || huebsch(code) });
        }
        break;
      }
      case 'freundAntwort': {
        if (m.ok) {
          if (!istFreund(code)) { N.freunde.push({ code, name: m.name || huebsch(code) }); freundeSpeichern(); }
          melden('hinweis', (m.name || huebsch(code)) + ' ist jetzt dein Freund.');
        } else {
          melden('hinweis', 'Deine Anfrage wurde abgelehnt.');
        }
        melden('freunde');
        break;
      }
      case 'freundWeg': {
        N.freunde = N.freunde.filter(f => f.code !== code); freundeSpeichern(); melden('freunde');
        break;
      }

      case 'einladung': {
        if (!istFreund(code)) break;
        melden('einladung', { code, name: (freund(code) || {}).name || huebsch(code), plan: m.plan });
        break;
      }
      case 'einladungAntwort': melden('einladungAntwort', { code, ok: m.ok, grund: m.grund }); break;
      case 'waffe':           melden('gegnerWaffe', m.waffe); break;
      case 'bereit':          melden('gegnerBereit', m.wert, m.waffe); break;
      case 'start':           melden('start', m.cfg); break;
      case 'eingabe':         melden('eingabe', m.e, m.n); break;
      case 'bild':            melden('bild', m); break;
      case 'verlassen':       melden('gegnerWeg'); break;
      case 'nochmal':         melden('nochmal'); break;
    }
  }

  /* ---------- Öffentliche Handlungen ---------- */

  function nameSetzen(name) {
    N.ich.name = (name || '').toUpperCase().slice(0, 12) || 'RITTER';
    ichSpeichern();
    for (const code in N.verb) senden(code, { t: 'hallo', code: N.ich.code, name: N.ich.name });
  }

  function freundAnfragen(eingabe, rueck) {
    const code = roh(eingabe);
    if (code.length !== 8) return rueck('Die ID besteht aus 8 Zeichen, zum Beispiel K7QD-3M9F.');
    if (code === N.ich.code) return rueck('Das ist deine eigene ID.');
    if (istFreund(code)) return rueck('Ihr seid bereits Freunde.');
    if (!N.bereit) return rueck('Noch nicht mit dem Vermittler verbunden.');

    const c = verbinden(code, 'anfrage');
    if (!c) return rueck('Verbindung nicht möglich.');
    let beantwortet = false;
    const schicken = () => { beantwortet = true; senden(code, { t: 'freundAnfrage', code: N.ich.code, name: N.ich.name }); rueck(null, 'Anfrage an ' + huebsch(code) + ' verschickt.'); };
    if (c.open) schicken(); else c.on('open', schicken);
    setTimeout(() => { if (!beantwortet) rueck(huebsch(code) + ' ist gerade nicht erreichbar. Beide müssen das Spiel offen haben.'); }, 6000);
  }

  function anfrageBeantworten(code, ja) {
    N.offeneAnfragen = N.offeneAnfragen.filter(a => a.code !== code);
    if (ja && !istFreund(code)) {
      const c = N.verb[code];
      const name = (c && c.metadata && c.metadata.name) || huebsch(code);
      N.freunde.push({ code, name }); freundeSpeichern();
    }
    senden(code, { t: 'freundAntwort', ok: !!ja, name: N.ich.name });
    melden('freunde');
  }

  function freundEntfernen(code) {
    senden(code, { t: 'freundWeg' });
    N.freunde = N.freunde.filter(f => f.code !== code);
    freundeSpeichern();
    const c = N.verb[code];
    if (c) { try { c.close(); } catch (e) {} delete N.verb[code]; }
    melden('freunde');
  }

  function einladen(code, plan) {
    N.gegner = code; N.rolle = 'gastgeber';
    return senden(code, { t: 'einladung', plan });
  }

  function einladungBeantworten(code, ja, grund) {
    if (ja) { N.gegner = code; N.rolle = 'gast'; }
    senden(code, { t: 'einladungAntwort', ok: !!ja, grund });
  }

  function duellVerlassen() {
    if (N.gegner) senden(N.gegner, { t: 'verlassen' });
    N.gegner = null; N.rolle = 'aus';
  }

  return {
    N, starten, nameSetzen, freundAnfragen, anfrageBeantworten, freundEntfernen,
    einladen, einladungBeantworten, duellVerlassen, senden, anGegner, verbinden,
    huebsch, roh, istFreund, freund, alleFreundeRufen,
  };
})();
