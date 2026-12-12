const { isIP } = require('node:net');

const PIXEL_ID = process.env.META_PIXEL_ID || '1825865638678623';
const PIXEL_ID_2 = process.env.META_PIXEL_ID_2 || '1141114062136247';

// Each pixel receives the same event (same event_id) with its own access token.
function getPixelTargets() {
  const targets = [];
  const add = (id, token) => {
    id = String(id || '').trim();
    token = String(token || '').trim();
    if (id && token && !targets.some((t) => t.id === id)) targets.push({ id, token });
  };
  add(PIXEL_ID, process.env.META_CAPI_ACCESS_TOKEN);
  add(PIXEL_ID_2, process.env.META_CAPI_ACCESS_TOKEN_2);
  return targets;
}
const GRAPH_API_VERSION = process.env.META_GRAPH_API_VERSION || 'v27.0';
const ALLOWED_EVENTS = new Set(['PageView', 'ViewContent', 'InitiateCheckout']);

function cleanString(value, max = 2048) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

function getCookieDomains(req) {
  const configured = process.env.META_COOKIE_DOMAINS || process.env.META_COOKIE_DOMAIN || '';
  const values = configured.split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
  if (values.length) return values;

  // The SDK expects eTLD+1 domains. Strip only the common www prefix; for
  // multi-level domains (for example .com.br), set META_COOKIE_DOMAIN in Vercel.
  const host = cleanString(req.headers.host, 255).split(':')[0].toLowerCase().replace(/^www\./, '');
  return host ? [host] : [];
}

function safeEventSourceUrl(value, requestHost, fallback) {
  try {
    const parsed = new URL(value);
    const expectedHost = cleanString(requestHost, 255).split(':')[0].toLowerCase();
    if (!['https:', 'http:'].includes(parsed.protocol)) return fallback || '';
    const hostWithoutWww = expectedHost.replace(/^www\./, '');
    const allowedHosts = new Set([expectedHost, hostWithoutWww, 'www.' + hostWithoutWww]);
    if (expectedHost && !allowedHosts.has(parsed.hostname.toLowerCase())) return fallback || '';
    return parsed.toString();
  } catch (_) {
    return fallback || '';
  }
}

function buildCustomData(input) {
  const customData = {};
  if (!input || typeof input !== 'object' || Array.isArray(input)) return customData;

  for (const [key, value] of Object.entries(input)) {
    if (!/^[a-zA-Z0-9_]+$/.test(key)) continue;
    if (typeof value === 'string') {
      customData[key] = value.slice(0, 2048);
    } else if (typeof value === 'number' && Number.isFinite(value)) {
      customData[key] = value;
    } else if (typeof value === 'boolean') {
      customData[key] = value;
    } else if (Array.isArray(value)) {
      // Meta product events support arrays such as content_ids. Keep only
      // primitive values and cap the array to avoid arbitrary payload growth.
      const safeItems = value.slice(0, 50).filter((item) =>
        typeof item === 'string' || (typeof item === 'number' && Number.isFinite(item))
      ).map((item) => typeof item === 'string' ? item.slice(0, 256) : item);
      if (safeItems.length) customData[key] = safeItems;
    }
  }
  return customData;
}

function buildHashedCustomerInfo(builder, customerInfo) {
  const userData = {};
  if (!customerInfo || typeof customerInfo !== 'object' || Array.isArray(customerInfo)) return userData;

  const fields = [
    ['em', 'email', 'email'],
    ['ph', 'phone', 'phone'],
    ['fn', 'first_name', 'first_name'],
    ['ln', 'last_name', 'last_name'],
    ['db', 'date_of_birth', 'date_of_birth'],
    ['ge', 'gender', 'gender'],
    ['ct', 'city', 'city'],
    ['st', 'state', 'state'],
    ['zp', 'zip_code', 'zip_code'],
    ['country', 'country', 'country'],
    ['external_id', 'external_id', 'external_id']
  ];

  for (const [metaField, inputField, dataType] of fields) {
    const value = customerInfo[inputField];
    if (typeof value !== 'string' || !value.trim()) continue;
    try {
      const hashed = builder.getNormalizedAndHashedPII(value, dataType);
      if (typeof hashed === 'string' && hashed) userData[metaField] = hashed;
    } catch (_) {
      // An invalid optional customer field must not block otherwise valid events.
    }
  }
  return userData;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const origin = cleanString(req.headers.origin, 2048);
  const requestHostForOrigin = cleanString(req.headers.host, 255).split(':')[0].toLowerCase();
  if (origin) {
    try {
      const originHost = new URL(origin).hostname.toLowerCase();
      const allowedOriginHosts = new Set([requestHostForOrigin, requestHostForOrigin.replace(/^www\./, ''), 'www.' + requestHostForOrigin.replace(/^www\./, '')]);
      if (!allowedOriginHosts.has(originHost)) return res.status(403).json({ ok: false, error: 'origin_not_allowed' });
    } catch (_) {
      return res.status(403).json({ ok: false, error: 'origin_not_allowed' });
    }
  }

  const targets = getPixelTargets();
  if (!targets.length) {
    return res.status(500).json({ ok: false, error: 'missing_access_token' });
  }

  let input = req.body;
  if (typeof input === 'string') {
    try { input = JSON.parse(input); }
    catch (_) { return res.status(400).json({ ok: false, error: 'invalid_json' }); }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return res.status(400).json({ ok: false, error: 'invalid_json' });
  }

  const eventName = String(input.event_name || '');
  if (!ALLOWED_EVENTS.has(eventName)) {
    return res.status(400).json({ ok: false, error: 'invalid_event' });
  }

  let ParamBuilder;
  try {
    ({ ParamBuilder } = require('capi-param-builder-nodejs'));
  } catch (_) {
    try { ({ ParamBuilder } = require('capi-param-builder')); }
    catch (__) { return res.status(500).json({ ok: false, error: 'missing_meta_parameter_builder_dependency' }); }
  }

  let builder;
  let cookiesToSet = [];
  const requestHost = cleanString(req.headers.host, 255);
  const validatedSourceUrl = safeEventSourceUrl(input.event_source_url, requestHost, '');
  const originalRequestUrl = req.url;
  try {
    const domains = getCookieDomains(req);
    if (!domains.length) throw new Error('missing_cookie_domain');
    builder = new ParamBuilder(domains);

    // The endpoint receives events at /api/capi. Temporarily provide the
    // validated page path/query so the SDK can construct event_source_url for
    // the page where the browser event actually happened (not the API route).
    if (validatedSourceUrl) {
      const source = new URL(validatedSourceUrl);
      req.url = source.pathname + source.search;
    }

    // Recommended Meta API: collect fbc/fbp, client IP, event source and referrer
    // from the incoming request context (not the deprecated processRequest API).
    cookiesToSet = builder.processRequestFromContext(req) || [];
  } catch (_) {
    return res.status(500).json({ ok: false, error: 'meta_parameter_builder_failed' });
  } finally {
    req.url = originalRequestUrl;
  }

  const isSecure = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' || process.env.VERCEL === '1';
  if (Array.isArray(cookiesToSet) && cookiesToSet.length) {
    const cookieHeaders = cookiesToSet.filter((cookie) => cookie && cookie.name && typeof cookie.value === 'string').map((cookie) => {
      const parts = [String(cookie.name) + '=' + encodeURIComponent(cookie.value), 'Path=/'];
      if (cookie.maxAge !== undefined && cookie.maxAge !== null && Number.isFinite(Number(cookie.maxAge))) parts.push('Max-Age=' + Math.max(0, Math.floor(Number(cookie.maxAge))));
      if (cookie.domain) parts.push('Domain=' + String(cookie.domain));
      parts.push('SameSite=Lax');
      if (isSecure) parts.push('Secure');
      return parts.join('; ');
    });
    if (cookieHeaders.length) res.setHeader('Set-Cookie', cookieHeaders);
  }

  const eventId = cleanString(input.event_id, 160).replace(/[^a-zA-Z0-9._:-]/g, '') ||
    `evt_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const sdkEventSourceUrl = typeof builder.getEventSourceUrl === 'function' ? builder.getEventSourceUrl() : '';
  const requestReferrerUrl = typeof builder.getReferrerUrl === 'function' ? builder.getReferrerUrl() : '';
  const sourceUrl = sdkEventSourceUrl || validatedSourceUrl;

  // Keep SDK values exactly as returned. Meta requires fbc/fbp to remain
  // case-sensitive and client_ip_address to remain unhashed.
  const fbc = (typeof builder.getFbc === 'function' && builder.getFbc()) || cleanString(input.fbc, 512);
  const fbp = (typeof builder.getFbp === 'function' && builder.getFbp()) || cleanString(input.fbp, 256);
  const sdkIp = typeof builder.getClientIpAddress === 'function' ? builder.getClientIpAddress() : '';
  const fallbackIp = cleanString(input.client_ip_address, 64);
  const clientIpAddress = sdkIp || (isIP(fallbackIp) ? fallbackIp : '');
  const userAgent = cleanString(req.headers['user-agent'], 1024);

  const userData = {
    ...(clientIpAddress ? { client_ip_address: clientIpAddress } : {}),
    ...(userAgent ? { client_user_agent: userAgent } : {}),
    ...(fbp ? { fbp } : {}),
    ...(fbc ? { fbc } : {}),
    ...buildHashedCustomerInfo(builder, input.customer_info)
  };

  const customData = buildCustomData(input.custom_data);
  const event = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: 'website',
    ...(sourceUrl ? { event_source_url: sourceUrl } : {}),
    ...(requestReferrerUrl ? { referrer_url: requestReferrerUrl } : {}),
    user_data: userData,
    custom_data: customData
  };

  const payload = { data: [event] };
  const suppliedTestCode = typeof input.test_event_code === 'string' && input.test_event_code.trim()
    ? input.test_event_code
    : process.env.META_CAPI_TEST_EVENT_CODE;
  if (typeof suppliedTestCode === 'string' && suppliedTestCode.trim()) {
    payload.test_event_code = suppliedTestCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  }

  const results = await Promise.all(targets.map(async (target) => {
    const url = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(target.id)}/events`);
    url.searchParams.set('access_token', target.token);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return { pixel_id: target.id, ok: false, meta_status: response.status, error: result.error?.message || 'meta_api_error' };
      return { pixel_id: target.id, ok: true, events_received: result.events_received ?? 1 };
    } catch (error) {
      return { pixel_id: target.id, ok: false, error: error.name === 'TimeoutError' ? 'meta_api_timeout' : 'meta_api_unavailable' };
    }
  }));

  const anyOk = results.some((r) => r.ok);
  return res.status(anyOk ? 200 : 502).json({ ok: anyOk, event_id: eventId, pixels: results });
};
