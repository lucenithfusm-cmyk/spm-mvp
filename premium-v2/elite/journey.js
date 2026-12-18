// First-party Elite measurement. Only coarse progress and independent random IDs leave this page.
(() => {
  'use strict';
  try {
    const root = document.querySelector('[data-elite-assessment]');
    const disabled = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
    if (!root || window.SPMEliteJourney || disabled() || document.body.dataset.eliteMode !== 'live' ||
        location.origin !== 'https://spm-premium-staging.vercel.app' ||
        location.pathname !== '/premium-v2/elite/evaluacion.html' || !window.crypto?.randomUUID) return;

    function source() {
      const query = new URLSearchParams(location.search);
      const channel = (query.get('utm_source') || '').toLowerCase().trim();
      const medium = (query.get('utm_medium') || '').toLowerCase().trim();
      if (query.get('ttclid')?.trim()) return 'tiktok_paid';
      if (['tiktok', 'tik_tok', 'tik-tok'].includes(channel)) {
        if (['paid_social', 'paid', 'cpc', 'ads', 'promote'].includes(medium)) return 'tiktok_paid';
        if (['organic_social', 'organic', 'profile', 'bio'].includes(medium)) return 'tiktok_profile';
        return 'tiktok_other';
      }
      if (channel) return 'other';
      let host = '';
      try { host = new URL(document.referrer).hostname; } catch {}
      return /(^|\.)tiktok\.com$/i.test(host) || /TikTok|musical_ly|trill\/|BytedanceWebview.*aweme/i.test(navigator.userAgent)
        ? 'tiktok_other' : 'other';
    }

    const day = 86400000;
    const visitorKey = 'spm_elite_visitor_v1', journeyKey = 'spm_elite_journey_v1';
    const uuid = value => typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
    const fresh = (item, days) => Number.isFinite(item?.at) && item.at <= Date.now() && Date.now() - item.at < days * day;
    function read(store, key) {
      try { return JSON.parse(window[store].getItem(key)); } catch { return null; }
    }
    function write(store, key, data) {
      try { window[store].setItem(key, JSON.stringify(data)); } catch {}
    }
    let session, last, finished = false;
    function identity() {
      if (!session) session = read('sessionStorage', journeyKey);
      if (!fresh(session, 7) || !uuid(session.journey) || !uuid(session.visitor) ||
          !['tiktok_paid', 'tiktok_profile', 'tiktok_other', 'other'].includes(session.source)) {
        let browser = read('localStorage', visitorKey);
        if (!fresh(browser, 30) || !uuid(browser.visitor)) {
          browser = { visitor: crypto.randomUUID(), at: Date.now() };
          write('localStorage', visitorKey, browser);
        }
        session = { visitor: browser.visitor, journey: crypto.randomUUID(), source: source(), at: Date.now() };
        write('sessionStorage', journeyKey, session);
        last = null;
      }
      const { visitor, journey, source: channel } = session;
      return { visitor, journey, source: channel };
    }

    function report(stage, position) {
      if (!stage || disabled() || finished || document.prerendering) return;
      const ids = identity();
      const step = stage + (position || '');
      if (step === last) return;
      last = step;
      fetch('/api/spm-elite-journey', {
        method: 'POST', mode: 'same-origin', credentials: 'omit', cache: 'no-store', redirect: 'error',
        referrerPolicy: 'no-referrer', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...ids, stage, position })
      }).catch(() => {});
    }
    function progress() {
      try {
        const stage = root.dataset.eliteStage;
        if (stage === 'question') {
          const bar = root.querySelector('progress');
          if (bar && bar.max > 0 && bar.value >= 1) {
            const position = Number.isInteger(bar.value) && bar.value <= 200 ? bar.value : undefined;
            report('q' + (1 + Math.floor(4 * (bar.value - 1) / bar.max)), position);
          }
        } else {
          report(({ intro: 'entry', age: 'start', motives: 'goals', review: 'review' })[stage]);
        }
      } catch { /* Measurement is optional. */ }
    }

    window.SPMEliteJourney = Object.freeze({
      header() {
        if (!disabled() && !finished) return JSON.stringify(identity());
      },
      finish() {
        finished = true;
        try { sessionStorage.removeItem(journeyKey); } catch {}
        session = last = null;
      }
    });
    new MutationObserver(progress).observe(root, { childList: true });
    window.addEventListener('pageshow', event => {
      if (event.persisted) { finished = false; last = null; progress(); }
    });
    document.addEventListener('prerenderingchange', progress);
    report('entry');
    progress();
  } catch { /* Storage, scripts and network are never required to answer. */ }
})();
