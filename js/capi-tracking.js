(function () {
  var pixelId = '1825865638678623';
  var endpoint = '/api/capi';
  var products = {
    basic: {
      content_ids: ['104c5415-04c7-47e3-9b94-f19245c856b9'],
      content_name: 'PACOTE BASICO - 2.500 MOLDES',
      content_type: 'product', currency: 'BRL', value: 9.99,
      checkout: 'https://checkout.meuagent.com/c/eehkpeo?offer_id=1'
    },
    upgrade: {
      content_ids: ['104c5415-04c7-47e3-9b94-f19245c856b9'],
      content_name: 'UPGRADE PREMIUM + BONUS',
      content_type: 'product', currency: 'BRL', value: 14.90,
      checkout: 'https://checkout.meuagent.com/c/eehkpeo'
    },
    premium: {
      content_ids: ['104c5415-04c7-47e3-9b94-f19245c856b9'],
      content_name: 'KIT 15.000 TEMAS + 8 BONUS',
      content_type: 'product', currency: 'BRL', value: 19.90,
      checkout: 'https://checkout.meuagent.com/c/eehkpeo?offer_id=2'
    }
  };
  var tracked = {};

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
  }

  function getCookie(name) {
    var escaped = name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&');
    var match = document.cookie.match(new RegExp('(?:^|; )' + escaped + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  function paramsObject() {
    var p = new URLSearchParams(window.location.search);
    var out = {};
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src', 'sck', 'fbclid'].forEach(function (key) {
      var value = p.get(key);
      if (value) out[key] = value;
    });
    try {
      var stored = JSON.parse(sessionStorage.getItem('mf_tracking_params') || '{}');
      out = Object.assign({}, stored, out);
      sessionStorage.setItem('mf_tracking_params', JSON.stringify(out));
    } catch (_) {}
    return out;
  }

  function buildFbc(params) {
    var cookieFbc = getCookie('_fbc');
    if (cookieFbc) return cookieFbc;
    if (!params.fbclid) return '';
    return 'fb.1.' + Math.floor(Date.now() / 1000) + '.' + params.fbclid;
  }

  function ensurePixel() {
    if (window.fbq) return;
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return;
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n;
      n.loaded = true;
      n.version = '2.0';
      n.queue = [];
      t = b.createElement(e);
      t.async = true;
      t.src = v;
      s = b.getElementsByTagName(e)[0];
      s.parentNode.insertBefore(t, s);
    }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', pixelId);
  }

  function capi(eventName, eventId, customData) {
    var params = paramsObject();
    var body = {
      event_name: eventName,
      event_id: eventId,
      event_source_url: window.location.href,
      fbp: getCookie('_fbp'),
      fbc: buildFbc(params),
      custom_data: Object.assign({}, customData || {}, params)
    };
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      keepalive: true,
      body: JSON.stringify(body)
    }).catch(function () {});
  }

  function track(eventName, customData, onceKey) {
    if (onceKey && tracked[onceKey]) return Promise.resolve();
    if (onceKey) tracked[onceKey] = true;
    ensurePixel();
    var eventId = uuid();
    if (window.fbq) {
      fbq('trackSingle', pixelId, eventName, customData || {}, { eventID: eventId });
    }
    return capi(eventName, eventId, customData || {});
  }

  function checkoutUrl(base) {
    var url = new URL(base);
    var params = paramsObject();
    Object.keys(params).forEach(function (key) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, params[key]);
    });
    return url.toString();
  }

  function classifyCheckoutClick(target) {
    var el = target && target.closest ? target.closest('button, a, [role="button"]') : null;
    if (!el) return null;
    var text = (el.textContent || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (text.indexOf('QUERO O PREMIUM POR R$14,90') !== -1) return 'upgrade';
    if (text.indexOf('NÃO QUERO DESCONTO NEM OS 8 BÔNUS') !== -1 || text.indexOf('NAO QUERO DESCONTO NEM OS 8 BONUS') !== -1) return 'basic';
    if (text.indexOf('QUERO TUDO LIBERADO') !== -1 || text.indexOf('PACOTE PREMIUM') !== -1) return 'premium';
    return null;
  }

  window.mfTrackCapi = track;

  document.addEventListener('click', function (event) {
    var tier = classifyCheckoutClick(event.target);
    if (!tier) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();

    var selected = products[tier];
    var destination = checkoutUrl(selected.checkout);
    var done = false;
    var go = function () {
      if (done) return;
      done = true;
      window.location.href = destination;
    };
    track('InitiateCheckout', {
      content_ids: selected.content_ids,
      content_name: selected.content_name,
      content_type: selected.content_type,
      currency: selected.currency,
      value: selected.value
    }).finally(go);
    setTimeout(go, 700);
  }, true);

  ensurePixel();
  track('PageView', {}, 'pageview');
  setTimeout(function () {
    track('ViewContent', {
      content_ids: products.premium.content_ids,
      content_name: 'BIBLIOTECA DE MOLDES DE FESTA',
      content_type: 'product', currency: 'BRL', value: 19.90
    }, 'viewcontent');
  }, 900);
}());
