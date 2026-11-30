const PIXEL_ID = process.env.META_PIXEL_ID || '1825865638678623';
const GRAPH_API_VERSION = 'v27.0';
const ALLOWED_EVENTS = new Set(['PageView', 'ViewContent', 'InitiateCheckout']);

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method_not_allowed' });
  }

  const accessToken = process.env.META_CAPI_ACCESS_TOKEN;
  if (!accessToken) {
    return res.status(500).json({ ok: false, error: 'missing_access_token' });
  }

  let input = req.body;
  if (typeof input === 'string') {
    try { input = JSON.parse(input); }
    catch { return res.status(400).json({ ok: false, error: 'invalid_json' }); }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return res.status(400).json({ ok: false, error: 'invalid_json' });
  }

  const eventName = String(input.event_name || '');
  if (!ALLOWED_EVENTS.has(eventName)) {
    return res.status(400).json({ ok: false, error: 'invalid_event' });
  }

  const clean = (value, max = 2048) => typeof value === 'string' ? value.slice(0, max) : '';
  const eventId = clean(input.event_id, 160).replace(/[^a-zA-Z0-9._:-]/g, '') ||
    `evt_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const sourceUrl = clean(input.event_source_url, 2048);
  const forwardedFor = clean(req.headers['x-forwarded-for'], 256).split(',')[0].trim();
  const realIp = clean(req.headers['x-real-ip'], 64);
  const userAgent = clean(req.headers['user-agent'], 1024);
  const fbp = clean(input.fbp, 256).replace(/[^a-zA-Z0-9._-]/g, '');
  const fbc = clean(input.fbc, 512).replace(/[^a-zA-Z0-9._-]/g, '');

  const customData = {};
  if (input.custom_data && typeof input.custom_data === 'object' && !Array.isArray(input.custom_data)) {
    for (const [key, value] of Object.entries(input.custom_data)) {
      if (/^[a-zA-Z0-9_]+$/.test(key) && (value === null || ['string', 'number', 'boolean'].includes(typeof value))) {
        customData[key] = value;
      }
    }
  }

  const event = {
    event_name: eventName,
    event_time: Math.floor(Date.now() / 1000),
    event_id: eventId,
    action_source: 'website',
    event_source_url: sourceUrl,
    user_data: {
      ...(forwardedFor || realIp ? { client_ip_address: forwardedFor || realIp } : {}),
      ...(userAgent ? { client_user_agent: userAgent } : {}),
      ...(fbp ? { fbp } : {}),
      ...(fbc ? { fbc } : {}),
    },
    custom_data: customData,
  };

  const payload = { data: [event] };
  if (typeof input.test_event_code === 'string' && input.test_event_code.trim()) {
    payload.test_event_code = input.test_event_code.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  }

  const url = new URL(`https://graph.facebook.com/${GRAPH_API_VERSION}/${encodeURIComponent(PIXEL_ID)}/events`);
  url.searchParams.set('access_token', accessToken);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(502).json({ ok: false, meta_status: response.status, error: result.error?.message || 'meta_api_error' });
    }
    return res.status(200).json({ ok: true, event_id: eventId, events_received: result.events_received ?? 1 });
  } catch (error) {
    return res.status(502).json({ ok: false, error: error.name === 'TimeoutError' ? 'meta_api_timeout' : 'meta_api_unavailable' });
  }
};
