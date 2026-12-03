'use strict';
/* Tonfunk Lab: Schnellsprung (ab v79.199). Aus jedem Lab mit Strg+K (Mac: Cmd+K) oder dem Lupenknopf in der Kopfzeile eine Suche über alle Labs,
   Lab-Reiter, Lernhefte und Aufgaben öffnen und direkt dorthin springen, ohne Umweg über die Startseite.
   Ohne Eingabe zeigt sie die zuletzt bearbeiteten Aufgaben (lm4.when) und feste Abkürzungen.
   Die Suchlogik kommt unverändert von der Startseite (home-search.js, window.HomeSearchCore), wird erst beim ersten Öffnen nachgeladen.
   Liest nur lm4.when, schreibt nichts. Offline, ohne Bibliothek. Aufgerufen von labrahmen.js, alles in try/catch. */
(function (root) {
  var doc = root.document;
  var ABK = [['index.html', 'Startseite'], ['meinstand.html', 'Mein Stand'], ['wiederholen.html', 'Wiederholen'], ['wiki.html', 'Wiki'], ['formelheft.html', 'Formelheft']];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var lsGet = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k) || ''); return v == null ? d : v; } catch (e) { return d; } };

  /* ---------- reine Logik (in Node testbar, ohne Browser) ---------- */
  /* Labs für den Suchindex: je Lab-Eintrag Name, Kurzname und Dateiname als Suchtext */
  function labEintraege(REG) {
    return Object.keys(REG || {}).filter(function (k) { return REG[k] && REG[k].file; }).map(function (k) {
      var R = REG[k]; return { key: k, name: R.name, text: R.name + ' ' + (R.short || '') + ' ' + R.file.replace(/\.html$/, ''), href: R.file };
    });
  }
  /* Zuletzt bearbeitete Aufgaben: lm4.when = { aufgabeId: ms }, neueste zuerst, höchstens n, nur Aufgaben mit bekanntem Lab */
  function zuletzt(when, ROWS, REG, n) {
    var byId = {}; (ROWS || []).forEach(function (r) { byId[r[0]] = r; });
    var w = when && typeof when === 'object' && !Array.isArray(when) ? when : {};
    return Object.keys(w).filter(function (id) { var r = byId[id]; return r && REG && REG[r[1]] && isFinite(+w[id]); })
      .sort(function (a, b) { return +w[b] - +w[a]; }).slice(0, n || 6)
      .map(function (id) { var r = byId[id], R = REG[r[1]]; return { name: r[3], lab: R.short || R.name, href: R.file + '?aufgabe=' + id, t: +w[id] }; });
  }
  var API = { labEintraege: labEintraege, zuletzt: zuletzt };
  if (typeof module === 'object' && module.exports) module.exports = API;
  if (!doc) return;
  if (root.Sprung) return;

  /* ---------- Oberfläche ---------- */
  var css = '.sp-bd{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,.45);display:flex;justify-content:center;align-items:flex-start;padding:max(8px,env(safe-area-inset-top)) 8px 8px}' +
    '.sp-bd[hidden]{display:none!important}' +
    '.sp-box{width:min(640px,100%);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);display:flex;flex-direction:column;background:var(--panel,#fff);color:var(--fg,#111);border:1px solid var(--line,#ccc);border-radius:12px;box-shadow:0 12px 32px rgba(0,0,0,.4);font:15px/1.4 -apple-system,system-ui,"Segoe UI",Roboto,sans-serif;overflow:hidden}' +
    '.sp-top{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;border-bottom:1px solid var(--line,#ccc)}' +
    '.sp-in{flex:1;min-width:0;height:44px;border:0;background:none;color:inherit;font:inherit;font-size:17px;outline:0;-webkit-appearance:none;appearance:none}' +
    '.sp-in::-webkit-search-cancel-button{display:none}' +
    '.sp-x{flex:none;width:44px;height:44px;border:0;border-radius:8px;background:none;color:var(--mute,#666);font-size:22px;line-height:1;cursor:pointer}' +
    '.sp-liste{overflow-y:auto;overscroll-behavior:contain;padding:4px 0 8px}' +
    '.sp-kopf{margin:8px 14px 2px;font-size:12px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--mute,#666)}' +
    '.sp-z{display:flex;flex-direction:column;justify-content:center;min-height:44px;padding:6px 14px;color:inherit;text-decoration:none;border-left:3px solid transparent}' +
    '.sp-z b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.sp-z small{color:var(--mute,#666);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.sp-z.sp-an,.sp-z:hover{background:var(--accent-bg,#1a73e8);color:var(--on-accent,#fff);border-left-color:var(--on-accent,#fff)}' +
    '.sp-z.sp-an small,.sp-z:hover small{color:inherit;opacity:.85}' +
    '.sp-chips{display:flex;flex-wrap:wrap;gap:8px;padding:6px 14px 4px}' +
    '.sp-chips a{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border:1px solid var(--line,#ccc);border-radius:22px;color:var(--accent,#1a73e8);text-decoration:none;font-weight:600}' +
    '.sp-leer{margin:12px 14px;color:var(--mute,#666)}' +
    '.sp-hilfe{margin:0;padding:8px 14px;border-top:1px solid var(--line,#ccc);font-size:12px;color:var(--mute,#666)}' +
    '@media(hover:none){.sp-hilfe{display:none}}' +
    '.sp-z:focus-visible,.sp-chips a:focus-visible,.sp-x:focus-visible{outline:3px solid var(--accent,#1a73e8);outline-offset:-3px}';

  var bd = null, inp = null, list = null, act = -1, rows = [], core = null, idx = null, vorher = null, coreP = null;

  function ladeCore() {
    if (root.HomeSearchCore) return Promise.resolve(root.HomeSearchCore);
    if (coreP) return coreP;
    coreP = new Promise(function (res) { var s = doc.createElement('script'); s.src = 'home-search.js'; s.async = true; s.onload = function () { res(root.HomeSearchCore || null); }; s.onerror = function () { res(null); }; doc.head.appendChild(s); });
    return coreP;
  }
  function zeile(h, t, s) { return '<a class="sp-z" role="option" id="sp' + rows.push(h) + '" href="' + esc(h) + '"><b>' + esc(t) + '</b>' + (s ? '<small>' + esc(s) + '</small>' : '') + '</a>'; }
  function kopf(t) { return '<div class="sp-kopf" role="presentation">' + esc(t) + '</div>'; }

  function startAnsicht() {
    rows = []; var REG = root.LAB_REG || {}, ROWS = root.AUFGABEN || [], h = '';
    var z = zuletzt(lsGet('lm4.when', {}), ROWS, REG, 6);
    if (z.length) h += kopf('Zuletzt bearbeitet') + z.map(function (x) { return zeile(x.href, x.name, x.lab); }).join('');
    h += kopf('Abkürzungen') + '<div class="sp-chips">' + ABK.map(function (a) { return '<a href="' + a[0] + '">' + esc(a[1]) + '</a>'; }).join('') + '</div>';
    h += '<p class="sp-leer">Tippe ein Wort, zum Beispiel „Pt100“, „Netzteil“ oder „Lötbrücke“.</p>';
    return h;
  }
  function suchAnsicht(q) {
    rows = []; var r = core.search(idx, q), h = '';
    if (!r.active) return '<p class="sp-leer">Tippe mindestens zwei Zeichen.</p>';
    var grp = function (titel, arr, fn) { if (arr.length) h += kopf(titel) + arr.map(fn).join(''); };
    grp('Labs', r.labs.slice(0, 6), function (e) { return zeile(e.href, e.name, 'Lab'); });
    grp('Reiter in Labs', r.orte, function (e) { return zeile(e.href, e.name, ''); });
    grp('Lernhefte', r.hefte, function (e) { return zeile(e.href, e.name, e.ty === 'Plan' ? 'Plan' : 'Lernheft'); });
    grp('Aufgaben', r.aufg, function (e) { return zeile(e.href, e.name, e.lab + (e.thema ? ' · ' + e.thema : '')); });
    return h || '<p class="sp-leer">Nichts gefunden. Probiere ein kürzeres oder anderes Wort.</p>';
  }
  function setze(i) {
    var els = list.querySelectorAll('.sp-z'); if (!els.length) { act = -1; inp.removeAttribute('aria-activedescendant'); return; }
    act = (i + els.length) % els.length;
    for (var k = 0; k < els.length; k++) els[k].classList.toggle('sp-an', k === act);
    inp.setAttribute('aria-activedescendant', els[act].id); els[act].scrollIntoView({ block: 'nearest' });
  }
  function zeichne() {
    var q = inp.value.trim();
    list.innerHTML = !q ? startAnsicht() : (core && idx ? suchAnsicht(q) : '<p class="sp-leer">Suche wird geladen …</p>');
    act = -1; inp.removeAttribute('aria-activedescendant');
    if (q && list.querySelector('.sp-z')) setze(0);
  }
  function bauen() {
    if (!doc.getElementById('spCss')) { var st = doc.createElement('style'); st.id = 'spCss'; st.textContent = css; doc.head.appendChild(st); }
    bd = doc.createElement('div'); bd.className = 'sp-bd'; bd.hidden = true;
    bd.innerHTML = '<div class="sp-box" role="dialog" aria-modal="true" aria-label="Schnellsprung"><div class="sp-top"><input class="sp-in" type="search" placeholder="Lab, Aufgabe oder Heft suchen" aria-label="Lab, Aufgabe oder Heft suchen" role="combobox" aria-expanded="true" aria-controls="spListe" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"><button type="button" class="sp-x" aria-label="Schließen">&times;</button></div><div class="sp-liste" id="spListe" role="listbox" aria-label="Treffer"></div><p class="sp-hilfe">Pfeil auf und ab wählt, Enter öffnet, Esc schließt.</p></div>';
    doc.body.appendChild(bd);
    inp = bd.querySelector('.sp-in'); list = bd.querySelector('.sp-liste');
    inp.addEventListener('input', zeichne);
    bd.addEventListener('mousedown', function (e) { if (e.target === bd) schliessen(); });
    bd.querySelector('.sp-x').addEventListener('click', schliessen);
    list.addEventListener('mousemove', function (e) { var a = e.target.closest && e.target.closest('.sp-z'); if (!a) return; var els = list.querySelectorAll('.sp-z'); for (var k = 0; k < els.length; k++) if (els[k] === a && k !== act) { setze(k); break; } });
    bd.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); schliessen(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); setze(act + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setze(act < 0 ? -1 : act - 1); }
      else if (e.key === 'Enter') { var a = list.querySelectorAll('.sp-z')[act]; if (a) { e.preventDefault(); a.click(); } }
      else if (e.key === 'Tab') { var f = Array.prototype.slice.call(bd.querySelectorAll('input,button,a[href]')); if (!f.length) return; var i = f.indexOf(doc.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    });
  }
  function schliessen() {
    if (!bd || bd.hidden) return; bd.hidden = true;
    try { if (vorher && vorher.focus) vorher.focus(); } catch (e) {} vorher = null;
  }
  function oeffnen() {
    try {
      if (!bd) bauen();
      if (!bd.hidden) { schliessen(); return; }
      vorher = doc.activeElement; inp.value = ''; bd.hidden = false; zeichne(); inp.focus();
      if (!core) ladeCore().then(function (c) {
        if (!c) { list.innerHTML = '<p class="sp-leer">Die Suche konnte nicht geladen werden. Du kommst über „Start“ zu allen Labs.</p>'; return; }
        core = c; idx = c.buildIndex(root.LAB_REG || {}, root.AUFGABEN || [], labEintraege(root.LAB_REG)); if (!bd.hidden) zeichne();
      }); else if (!idx) idx = core.buildIndex(root.LAB_REG || {}, root.AUFGABEN || [], labEintraege(root.LAB_REG));
    } catch (e) {}
  }
  root.Sprung = { open: oeffnen, close: schliessen, labEintraege: labEintraege, zuletzt: zuletzt };
})(typeof window !== 'undefined' ? window : globalThis);
