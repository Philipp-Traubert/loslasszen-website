(() => {
  'use strict';
  const key = 'loslasszen.google-consent.v3';
  const maxAge = 180 * 24 * 60 * 60 * 1000;
  const paths = ['/', '/kennenlernen', '/sitzung', '/zehn-schritte', '/gutscheine', '/weihnachtsangebot'];
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const hostnameAllowed = location.hostname === 'www.loslasszen.de';
  let choice;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (typeof saved?.analytics === 'boolean' && typeof saved.ads === 'boolean'
      && typeof saved.timestamp === 'number' && saved.timestamp <= Date.now()
      && Date.now() - saved.timestamp < maxAge) choice = saved;
  } catch { /* No tracking when browser storage is unavailable. */ }

  function startGoogle() {
    if (!hostnameAllowed || !paths.includes(path) || navigator.doNotTrack === '1' || !choice
      || (!choice.analytics && !choice.ads)) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: choice.analytics ? 'granted' : 'denied',
      ad_storage: choice.ads ? 'granted' : 'denied',
      ad_user_data: choice.ads ? 'granted' : 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    const safeUrl = new URL(location.origin + path);
    const clickId = new URLSearchParams(location.search).get('gclid');
    if (choice.ads && clickId && /^[a-zA-Z0-9_-]{1,200}$/.test(clickId)) safeUrl.searchParams.set('gclid', clickId);
    const pageLocation = safeUrl.href;
    if (choice.analytics) {
      window.gtag('config', 'G-TR5XTJZSQ5', {
        send_page_view: false, page_location: pageLocation,
        page_referrer: document.referrer ? new URL(document.referrer).origin : '',
        allow_google_signals: false, allow_ad_personalization_signals: false,
      });
      window.gtag('event', 'page_view', { send_to: 'G-TR5XTJZSQ5', page_location: pageLocation });
    }
    if (choice.ads) window.gtag('config', 'AW-18565652966', {
      send_page_view: false, page_location: pageLocation, page_referrer: '',
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id='
      + (choice.analytics ? 'G-TR5XTJZSQ5' : 'AW-18565652966');
    document.head.appendChild(script);
  }

  function eraseCookies() {
    for (const cookie of document.cookie.split(';')) {
      const name = cookie.trim().split('=')[0];
      if (name === '_ga' || name.startsWith('_ga_') || name.startsWith('_gcl_')) {
        for (const domain of ['', '; domain=.loslasszen.de', '; domain=www.loslasszen.de']) {
          document.cookie = name + '=; Max-Age=0; path=/' + domain;
        }
      }
    }
  }

  const root = document.createElement('div');
  root.id = 'google-consent-root';
  document.body.appendChild(root);
  function draw(open) {
    root.replaceChildren();
    if (!open) {
      const button = document.createElement('button');
      button.className = 'consent-reopen';
      button.type = 'button';
      button.textContent = '>';
      button.setAttribute('aria-label', 'Cookie-Einstellungen öffnen');
      button.title = 'Cookie-Einstellungen öffnen';
      button.addEventListener('click', () => draw(true));
      root.appendChild(button);
      return;
    }
    const panel = document.createElement('aside');
    panel.className = 'consent-panel';
    panel.setAttribute('aria-labelledby', 'consent-title');
    panel.innerHTML = '<h2 id="consent-title">Darf ich Statistik und Werbung messen?</h2>'
      + '<p>Mit deiner Einwilligung nutze ich Google Analytics für Seitenaufrufe und Google Ads zur Anzeigenmessung. '
      + 'Google verarbeitet Nutzungsdaten und kann Cookies setzen. Daten können in die USA übertragen werden. '
      + 'Du kannst deine Auswahl jederzeit unter „Cookie-Einstellungen“ ändern.</p>'
      + '<p><a href="/datenschutz">Datenschutzerklärung</a> · <a href="https://business.safety.google/privacy/">Wie Google Daten verarbeitet</a></p>'
      + '<div class="consent-options"><label><input type="checkbox" name="analytics"> Statistik mit Google Analytics</label>'
      + '<label><input type="checkbox" name="ads"> Wirkung von Google-Anzeigen messen</label></div>'
      + '<p class="consent-error" role="alert" hidden>Deine Auswahl konnte nicht gespeichert werden. Bitte prüfe deine Browser-Einstellungen.</p>'
      + '<div class="consent-actions"><button type="button" data-action="deny">Alle ablehnen</button>'
      + '<button type="button" data-action="save">Auswahl speichern</button>'
      + '<button type="button" data-action="accept">Alle erlauben</button></div>';
    const analytics = panel.querySelector('[name="analytics"]');
    const ads = panel.querySelector('[name="ads"]');
    analytics.checked = choice?.analytics === true;
    ads.checked = choice?.ads === true;
    panel.addEventListener('click', event => {
      const action = event.target.closest('button')?.dataset.action;
      if (!action) return;
      const next = { analytics: action === 'accept' || (action === 'save' && analytics.checked),
        ads: action === 'accept' || (action === 'save' && ads.checked), timestamp: Date.now() };
      try {
        localStorage.setItem(key, JSON.stringify(next));
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        if (saved?.analytics !== next.analytics || saved?.ads !== next.ads || saved?.timestamp !== next.timestamp) throw new Error('Storage unavailable');
      } catch {
        try { localStorage.removeItem(key); } catch { /* Storage is unavailable. */ }
        if (window.gtag) window.gtag('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
        panel.querySelector('.consent-error').hidden = false;
        return;
      }
      if (window.gtag) window.gtag('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
      eraseCookies();
      location.reload();
    });
    root.appendChild(panel);
  }
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) location.reload();
  });
  draw(!choice);
  startGoogle();
})();
