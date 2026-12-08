/* Einwilligungsverwaltung (DSGVO, 25 TDDDG) fuer Google Analytics (ueber den Google Tag Manager)
   und das Meta-Pixel. Der Tag Manager wird ausschliesslich geladen, wenn statistics === true
   gespeichert ist, das Pixel ausschliesslich bei marketing === true. */
(function () {
  'use strict';

  var KEY = 'b3-consent';
  var OLD_KEY = 'b3-consent-meta';
  var VERSION = 2;
  var MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
  var PIXEL_ID = '1425340759735335';
  var PIXEL_SRC = 'https://connect.facebook.net/en_US/fbevents.js';
  var GTM_ID = 'GTM-W3P8XPMJ';
  var GTM_SRC = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
  var META_COOKIES = ['_fbp', '_fbc'];

  var state = null;        // gespeicherte Entscheidung oder null
  var pixelLoaded = false;
  var gtmLoaded = false;
  var gtmMarketing = false; // Marketing-Stand, mit dem der Tag Manager zuletzt versorgt wurde
  var reloading = false;
  var root = null;
  var opener = null;
  var view = 'main';

  /* ---------- Speicher ---------- */

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }

  function valid(o) {
    if (!o || typeof o !== 'object' || o.v !== VERSION ||
        typeof o.statistics !== 'boolean' || typeof o.marketing !== 'boolean') return false;
    var t = Date.parse(o.ts);
    if (isNaN(t)) return false;
    var age = Date.now() - t;
    return age < MAX_AGE_MS && age > -86400000;
  }

  function readState() {
    // Der alte Schluessel gilt nie als Einwilligung, es gibt ja eine neue Kategorie.
    if (lsGet(OLD_KEY) !== null) lsDel(OLD_KEY);
    var raw = lsGet(KEY);
    if (raw) {
      try {
        var o = JSON.parse(raw);
        if (valid(o)) return { v: VERSION, statistics: o.statistics, marketing: o.marketing, ts: o.ts };
      } catch (e) {}
      lsDel(KEY);
    }
    return null;
  }

  function saveState(statistics, marketing) {
    var s = { v: VERSION, statistics: !!statistics, marketing: !!marketing, ts: new Date().toISOString() };
    lsSet(KEY, JSON.stringify(s));
    return s;
  }

  /* ---------- Pixel und Cookies ---------- */

  function loadPixel() {
    if (pixelLoaded || window.fbq) { pixelLoaded = true; return; }
    pixelLoaded = true;
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, 'script', PIXEL_SRC);
    window.fbq('init', PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  function gtag() { window.dataLayer.push(arguments); }

  function loadGtm() {
    if (gtmLoaded) return;
    gtmLoaded = true;
    gtmMarketing = !!(state && state.marketing);
    var m = gtmMarketing ? 'granted' : 'denied';
    window.dataLayer = window.dataLayer || [];
    gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: m, ad_user_data: m, ad_personalization: m
    });
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
    var t = document.createElement('script');
    t.async = true;
    t.src = GTM_SRC;
    var first = document.getElementsByTagName('script')[0];
    if (first && first.parentNode) first.parentNode.insertBefore(t, first);
    else document.head.appendChild(t);
  }

  function updateGtmMarketing() {
    if (!gtmLoaded || gtmMarketing) return;
    gtmMarketing = true;
    gtag('consent', 'update', {
      ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted'
    });
  }

  function analyticsCookieNames() {
    var out = [];
    document.cookie.split(';').forEach(function (part) {
      var name = part.split('=')[0].replace(/^\s+|\s+$/g, '');
      if (name === '_ga' || name === '_gid' || name === '_gat' ||
          name.indexOf('_ga_') === 0 || name.indexOf('_gat_') === 0) out.push(name);
    });
    return out;
  }

  function deleteCookies(meta, analytics) {
    var names = [];
    if (meta) names = names.concat(META_COOKIES);
    if (analytics) names = names.concat(analyticsCookieNames());
    if (!names.length) return;
    var host = window.location.hostname;
    var parts = host.split('.');
    var domains = [null];
    if (parts.length > 1 && !/^[\d.]+$/.test(host)) {
      for (var i = 0; i < parts.length - 1; i++) {
        var d = parts.slice(i).join('.');
        domains.push(d, '.' + d);
      }
    }
    names.forEach(function (name) {
      domains.forEach(function (dom) {
        document.cookie = name + '=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' +
          (dom ? '; domain=' + dom : '');
      });
    });
  }

  function reload() {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  }

  // Laedt die Skripte aller erlaubten Kategorien.
  function applyState() {
    if (!state) return;
    if (state.statistics) loadGtm();
    if (state.marketing) {
      loadPixel();
      updateGtmMarketing();
    }
  }

  /* ---------- Oberflaeche ---------- */

  function el(tag, attrs) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }

  function build() {
    root = el('div', {
      'class': 'b3c', id: 'b3-consent', role: 'dialog', tabindex: '-1',
      'aria-labelledby': 'b3c-t1', 'aria-describedby': 'b3c-d1'
    });
    root.hidden = true;
    root.innerHTML =
      '<div class="b3c-inner">' +
        '<div class="b3c-main" id="b3c-main">' +
          '<div class="b3c-text">' +
            '<h2 class="b3c-title" id="b3c-t1">Ihre Privatsphäre</h2>' +
            '<p id="b3c-d1">Wir möchten mit Google Analytics verstehen, wie unsere Website genutzt wird, ' +
            'und mit dem Meta-Pixel die Wirkung unserer Anzeigen auf Facebook und Instagram messen und verbessern. ' +
            'Dabei werden Cookies gesetzt und Daten an Google und Meta übermittelt, auch in die USA und andere Drittländer. ' +
            'Meta kann die Daten mit Ihrem Profil verknüpfen und für eigene Werbezwecke nutzen. ' +
            'Das geschieht nur mit Ihrer Einwilligung. Sie können sie jederzeit über „Cookie-Einstellungen“ im Fußbereich ändern oder widerrufen. ' +
            'Mehr dazu in der <a href="/datenschutz/">Datenschutzerklärung</a> und im <a href="/impressum/">Impressum</a>.</p>' +
          '</div>' +
          '<div class="b3c-acts">' +
            '<button type="button" class="b3c-btn" data-act="deny">Ablehnen</button>' +
            '<button type="button" class="b3c-btn b3c-ghost" data-act="settings">Einstellungen</button>' +
            '<button type="button" class="b3c-btn" data-act="accept">Akzeptieren</button>' +
          '</div>' +
        '</div>' +
        '<div class="b3c-set" id="b3c-set" hidden>' +
          '<div class="b3c-head">' +
            '<h2 class="b3c-title" id="b3c-t2">Cookie-Einstellungen</h2>' +
            '<button type="button" class="b3c-btn b3c-ghost b3c-close" id="b3c-close" data-act="close" aria-label="Schließen" hidden>Schließen</button>' +
          '</div>' +
          '<p class="b3c-intro" id="b3c-d2">Hier legen Sie fest, welche Kategorien Sie zulassen. Ihre Auswahl gilt zwölf Monate und lässt sich jederzeit über „Cookie-Einstellungen“ im Fußbereich ändern. ' +
          'Mehr dazu in der <a href="/datenschutz/">Datenschutzerklärung</a> und im <a href="/impressum/">Impressum</a>.</p>' +
          '<div class="b3c-cats">' +
            '<section class="b3c-cat" aria-labelledby="b3c-n1">' +
              '<div class="b3c-cat-head">' +
                '<span class="b3c-cat-name" id="b3c-n1">Notwendig</span>' +
                '<label class="b3c-sw"><span class="b3c-sw-state">Immer aktiv</span>' +
                '<input type="checkbox" id="b3c-necessary" checked disabled aria-labelledby="b3c-n1"></label>' +
              '</div>' +
              '<p>Speichert Ihre Auswahl im lokalen Speicher Ihres Browsers (Eintrag <code>b3-consent</code>). Es werden dafür keine Cookies gesetzt.</p>' +
            '</section>' +
            '<section class="b3c-cat" aria-labelledby="b3c-n2">' +
              '<div class="b3c-cat-head">' +
                '<span class="b3c-cat-name" id="b3c-n2">Statistik</span>' +
                '<label class="b3c-sw"><span class="b3c-sw-state" id="b3c-sstate" aria-hidden="true">Aus</span>' +
                '<input type="checkbox" id="b3c-statistics" aria-labelledby="b3c-n2"></label>' +
              '</div>' +
              '<dl class="b3c-dl">' +
                '<dt>Dienst</dt><dd>Google Analytics (eingebunden über den Google Tag Manager)</dd>' +
                '<dt>Anbieter</dt><dd>Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland</dd>' +
                '<dt>Zweck</dt><dd>Auswertung der Nutzung der Website (z. B. Seitenaufrufe, Verweildauer, Herkunft)</dd>' +
                '<dt>Cookies</dt><dd><code>_ga</code>, <code>_ga_*</code></dd>' +
                '<dt>Drittland</dt><dd>Daten können an Google in die USA übermittelt werden.</dd>' +
                '<dt>Rechtsgrundlage</dt><dd>Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG)</dd>' +
                '<dt>Mehr</dt><dd><a href="/datenschutz/">Datenschutzerklärung</a></dd>' +
              '</dl>' +
            '</section>' +
            '<section class="b3c-cat" aria-labelledby="b3c-n3">' +
              '<div class="b3c-cat-head">' +
                '<span class="b3c-cat-name" id="b3c-n3">Marketing</span>' +
                '<label class="b3c-sw"><span class="b3c-sw-state" id="b3c-mstate" aria-hidden="true">Aus</span>' +
                '<input type="checkbox" id="b3c-marketing" aria-labelledby="b3c-n3"></label>' +
              '</div>' +
              '<dl class="b3c-dl">' +
                '<dt>Dienst</dt><dd>Meta-Pixel</dd>' +
                '<dt>Anbieter</dt><dd>Meta Platforms Ireland Limited, Merrion Road, Dublin 4, Irland</dd>' +
                '<dt>Zweck</dt><dd>Messung und Verbesserung der Wirkung von Anzeigen auf Facebook und Instagram. Meta kann die Daten mit Ihrem Profil verknüpfen und für eigene Werbezwecke nutzen.</dd>' +
                '<dt>Cookies</dt><dd><code>_fbp</code>, <code>_fbc</code></dd>' +
                '<dt>Drittland</dt><dd>USA und andere Drittländer</dd>' +
                '<dt>Rechtsgrundlage</dt><dd>Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG)</dd>' +
                '<dt>Mehr</dt><dd><a href="/datenschutz/">Datenschutzerklärung</a></dd>' +
              '</dl>' +
            '</section>' +
          '</div>' +
          '<div class="b3c-acts">' +
            '<button type="button" class="b3c-btn" data-act="save">Auswahl speichern</button>' +
            '<button type="button" class="b3c-btn" data-act="deny">Alle ablehnen</button>' +
            '<button type="button" class="b3c-btn" data-act="accept">Alle akzeptieren</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);

    root.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'settings') showView('settings');
      else if (act === 'accept') decide(true, true);
      else if (act === 'deny') decide(false, false);
      else if (act === 'close') { if (state) close(); }
      else if (act === 'save') {
        decide(document.getElementById('b3c-statistics').checked, document.getElementById('b3c-marketing').checked);
      }
    });

    document.getElementById('b3c-statistics').addEventListener('change', syncSwitchText);
    document.getElementById('b3c-marketing').addEventListener('change', syncSwitchText);

    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state) { e.preventDefault(); close(); }
    });
  }

  function syncSwitchText() {
    var s = document.getElementById('b3c-statistics');
    var m = document.getElementById('b3c-marketing');
    document.getElementById('b3c-sstate').textContent = s.checked ? 'An' : 'Aus';
    document.getElementById('b3c-mstate').textContent = m.checked ? 'An' : 'Aus';
  }

  function fillSwitches() {
    document.getElementById('b3c-statistics').checked = !!(state && state.statistics);
    document.getElementById('b3c-marketing').checked = !!(state && state.marketing);
    syncSwitchText();
  }

  function updatePad() {
    var de = document.documentElement;
    if (!root || root.hidden || view !== 'main') {
      de.classList.remove('b3c-pad');
      return;
    }
    de.style.setProperty('--b3c-h', root.offsetHeight + 'px');
    de.classList.add('b3c-pad');
  }

  function showView(v) {
    view = v;
    var main = document.getElementById('b3c-main');
    var set = document.getElementById('b3c-set');
    main.hidden = v !== 'main';
    set.hidden = v !== 'settings';
    root.classList.toggle('b3c-is-set', v === 'settings');
    document.getElementById('b3c-close').hidden = !state;
    if (v === 'settings') {
      fillSwitches();
      root.setAttribute('aria-labelledby', 'b3c-t2');
      root.setAttribute('aria-describedby', 'b3c-d2');
    } else {
      root.setAttribute('aria-labelledby', 'b3c-t1');
      root.setAttribute('aria-describedby', 'b3c-d1');
    }
    updatePad();
    focusDialog();
  }

  function focusDialog() {
    try { root.focus({ preventScroll: true }); } catch (e) { root.focus(); }
  }

  function open(v, from) {
    if (!root) build();
    opener = from || null;
    root.hidden = false;
    root.classList.remove('b3c-anim');
    void root.offsetWidth;
    root.classList.add('b3c-anim');
    showView(v);
  }

  function close() {
    if (!root) return;
    root.hidden = true;
    document.documentElement.classList.remove('b3c-pad');
    var back = opener && document.contains(opener) ? opener : null;
    opener = null;
    if (back) { try { back.focus(); } catch (e) {} }
  }

  function decide(statistics, marketing) {
    var prev = state;
    var hadStatistics = gtmLoaded || !!(prev && prev.statistics);
    var hadMarketing = pixelLoaded || (gtmLoaded && gtmMarketing) || !!(prev && prev.marketing);
    state = saveState(statistics, marketing);
    var revoked = (hadStatistics && !statistics) || (hadMarketing && !marketing);
    if (hadMarketing && !marketing && typeof window.fbq === 'function') {
      try { window.fbq('consent', 'revoke'); } catch (e) {}
    }
    deleteCookies(!marketing, !statistics);
    if (revoked) {
      reload();
      return;
    }
    applyState();
    close();
  }

  // Zustand neu lesen (anderer Tab, Seite aus dem Zurueck-Cache). Laedt erlaubte Skripte nach
  // und laedt neu, wenn ein bereits geladenes Skript nicht mehr erlaubt ist.
  function sync() {
    if (reloading) return;
    state = readState();
    if ((gtmLoaded && !(state && state.statistics)) ||
        (pixelLoaded && !(state && state.marketing)) ||
        (gtmLoaded && gtmMarketing && !(state && state.marketing))) {
      reload();
      return;
    }
    if (state) {
      deleteCookies(!state.marketing, !state.statistics);
      applyState();
      if (root && !root.hidden) {
        if (view === 'main') close();
        else { fillSwitches(); document.getElementById('b3c-close').hidden = false; }
      }
    } else {
      deleteCookies(true, true);
      if (!root || root.hidden) open('main', null);
    }
  }

  /* ---------- Start ---------- */

  function init() {
    state = readState();
    if (state) {
      deleteCookies(!state.marketing, !state.statistics);
      applyState();
    } else {
      deleteCookies(true, true);
    }

    var links = document.querySelectorAll('#consent-reopen');
    for (var i = 0; i < links.length; i++) {
      links[i].addEventListener('click', function (e) {
        e.preventDefault();
        open('settings', e.currentTarget);
      });
    }

    if (!state) open('main', null);

    window.addEventListener('resize', updatePad);
    window.addEventListener('storage', function (e) {
      if (e.key === null || e.key === KEY) sync();
    });
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) sync();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
