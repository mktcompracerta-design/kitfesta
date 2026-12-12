(function () {
  'use strict';

  // Pixel 1: conta de anúncio anterior. Pixel 2: conta de anúncio nova.
  var pixelIds = ['1825865638678623', '1141114062136247'];
  var pixelInit = {};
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
  var collectedParams = {};

  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return 'evt_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2);
  }

  function getCookie(name) {
    var escaped = name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&');
    var match = document.cookie.match(new RegExp('(?:^|; )' + escaped + '=([^;]*)'));
    if (!match) return '';
    try { return decodeURIComponent(match[1]); }
    catch (_) { return match[1]; }
  }

  function isValidIp(value) {
    if (!value || typeof value !== 'string') return false;
    var ip = value.trim();
    // Conservative format check; the server SDK validates and selects the final value.
    return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip) || /^[0-9a-fA-F:]+$/.test(ip) && ip.indexOf(':') !== -1;
  }

  async function fetchIp(url, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, timeoutMs) : null;
    try {
      var response = await fetch(url, {
        method: 'GET',
        cache: 'no-store',
        credentials: 'omit',
        signal: controller ? controller.signal : undefined
      });
      if (!response.ok) return '';
      var value = (await response.text()).trim();
      return isValidIp(value) ? value : '';
    } catch (_) {
      return '';
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function getClientIpAddress() {
    // Per Meta's example, try IPv6-capable api64 first, then fall back to IPv4.
    var ipv6Preferred = await fetchIp('https://api64.ipify.org', 1200);
    if (ipv6Preferred) return ipv6Preferred;
    return await fetchIp('https://api.ipify.org', 900);
  }

  function loadScript(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        script.onload = null;
        script.onerror = null;
        if (script.parentNode) script.parentNode.removeChild(script);
        reject(new Error('parameter_builder_load_timeout'));
      }, timeoutMs || 1800);
      function finish(error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        if (error) reject(error);
        else resolve();
      }
      script.src = url;
      script.async = true;
      script.onload = function () { finish(); };
      script.onerror = function () { finish(new Error('parameter_builder_load_failed')); };
      document.head.appendChild(script);
    });
  }

  async function loadParameterBuilderSdk() {
    if (window.clientParamBuilder) return true;
    var primary = 'https://cdn.jsdelivr.net/npm/meta-capi-param-builder-clientjs@1.3.3/dist/clientParamBuilder.bundle.js';
    var fallback = 'https://unpkg.com/meta-capi-param-builder-clientjs@1.3.3/dist/clientParamBuilder.bundle.js';
    try {
      await loadScript(primary, 1800);
    } catch (_) {
      try { await loadScript(fallback, 1500); }
      catch (_) { return false; }
    }
    return !!window.clientParamBuilder;
  }

  async function collectMetaParameters() {
    try {
      await loadParameterBuilderSdk();
      var sdk = window.clientParamBuilder;
      if (!sdk || typeof sdk.processAndCollectAllParams !== 'function') {
        return {
          _fbc: getCookie('_fbc'),
          _fbp: getCookie('_fbp'),
          _fbi: getCookie('_fbi')
        };
      }

      // Call once on landing-page load. The SDK persists _fbc, _fbp and _fbi cookies.
      var result = await sdk.processAndCollectAllParams(window.location.href, getClientIpAddress);
      collectedParams = result || {};
      return collectedParams;
    } catch (_) {
      return {
        _fbc: getCookie('_fbc'),
        _fbp: getCookie('_fbp'),
        _fbi: getCookie('_fbi')
      };
    }
  }

  // Start collecting on page load, before down-funnel actions can happen.
  var paramsReady = collectMetaParameters();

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

  function ensurePixel() {
    if (!window.fbq) !function (f, b, e, v, n, t, s) {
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
    // Initialize every pixel once, even if another script (e.g. UTMify) already created fbq.
    pixelIds.forEach(function (id) {
      if (pixelInit[id]) return;
      pixelInit[id] = true;
      window.fbq('init', id);
    });
  }

  async function capi(eventName, eventId, customData) {
    var metaParams = await paramsReady;
    var params = paramsObject();
    var body = {
      event_name: eventName,
      event_id: eventId,
      event_source_url: window.location.href,
      // These are SDK-collected values and also serve as a fallback if a browser
      // blocks first-party cookies from being attached to the API request.
      fbc: (metaParams && metaParams._fbc) || getCookie('_fbc'),
      fbp: (metaParams && metaParams._fbp) || getCookie('_fbp'),
      client_ip_address: (metaParams && metaParams._fbi) || getCookie('_fbi'),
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
      // Same eventID is used in browser Pixel and server CAPI for deduplication.
      pixelIds.forEach(function (id) {
        window.fbq('trackSingle', id, eventName, customData || {}, { eventID: eventId });
      });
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

    // Safety fallback: do not leave the visitor stuck if tracking is blocked.
    setTimeout(go, 2200);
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
