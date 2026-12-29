/**
 * CRM intake contract v1 adapter for /networks/start/ (single place to change field names and paths).
 *
 * formId: networks-start
 * - POST /api/public/intake/networks-start/start
 *   Body: name, email, phone, contactConsent, contactConsentVersion, smsConsent, smsConsentVersion,
 *   turnstileToken, ad, utmSource..utmContent (camelCase), pageUrl, sessionToken (when revisiting step 1)
 *   Response: { ok: true, sessionToken, status, expiresAt }
 * - POST /api/public/intake/networks-start/progress
 *   Body: sessionToken, optional audience, optional description
 * - POST /api/public/intake/networks-start/complete
 *   Body: sessionToken, audience (required), description (required, 1-2000 chars); idempotent on repeat
 */

export const NETWORKS_INTAKE = {
  formId: 'networks-start',
  storageKeys: {
    sessionToken: 'atw.networks-intake.sessionToken',
    campaign: 'atw.networks-intake.campaign.v1',
  },
  contactConsentVersion: 'contact-2026-12-29',
  smsConsentVersion: 'sms-2026-11-01',
  descriptionMaxLength: 2000,
};

const UTM_PARAM_TO_FIELD = [
  ['utm_source', 'utmSource'],
  ['utm_medium', 'utmMedium'],
  ['utm_campaign', 'utmCampaign'],
  ['utm_term', 'utmTerm'],
  ['utm_content', 'utmContent'],
];

const EXTRA_CAMPAIGN_KEYS = ['gclid', 'fbclid', 'msclkid', 'mc_cid', 'mc_eid'];

/** @param {string} action @returns {string} */
export function intakeApiPath(action) {
  return `/api/public/intake/${NETWORKS_INTAKE.formId}/${action}`;
}

/** @param {URLSearchParams} params */
export function collectCampaignParams(params) {
  /** @type {Record<string, string>} */
  const out = {};
  const ad = params.get('ad');
  if (ad) out.ad = ad;
  for (const [paramKey, fieldKey] of UTM_PARAM_TO_FIELD) {
    const v = params.get(paramKey);
    if (v) out[fieldKey] = v;
  }
  for (const key of EXTRA_CAMPAIGN_KEYS) {
    const v = params.get(key);
    if (v) out[key] = v;
  }
  for (const [key, value] of params.entries()) {
    if (key.startsWith('utm_') && value) {
      const mapped = UTM_PARAM_TO_FIELD.find(([p]) => p === key);
      const fieldKey = mapped ? mapped[1] : key;
      if (!(fieldKey in out)) out[fieldKey] = value;
    }
  }
  return out;
}

/** Persist ad + UTM fields from first visit for this tab. @param {URLSearchParams} params */
export function persistCampaignSession(params) {
  if (typeof sessionStorage === 'undefined') return collectCampaignParams(params);
  const existing = sessionStorage.getItem(NETWORKS_INTAKE.storageKeys.campaign);
  if (existing) {
    try {
      return JSON.parse(existing);
    } catch {
      /* fall through */
    }
  }
  const captured = collectCampaignParams(params);
  if (Object.keys(captured).length) {
    sessionStorage.setItem(NETWORKS_INTAKE.storageKeys.campaign, JSON.stringify(captured));
  }
  return captured;
}

/** @returns {Record<string, string>} */
export function readCampaignSession() {
  if (typeof sessionStorage === 'undefined') return {};
  const raw = sessionStorage.getItem(NETWORKS_INTAKE.storageKeys.campaign);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function getStoredSessionToken() {
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(NETWORKS_INTAKE.storageKeys.sessionToken) || '';
}

/** @param {string} token */
export function setStoredSessionToken(token) {
  if (typeof localStorage === 'undefined') return;
  if (token) localStorage.setItem(NETWORKS_INTAKE.storageKeys.sessionToken, token);
  else localStorage.removeItem(NETWORKS_INTAKE.storageKeys.sessionToken);
}

/**
 * @param {Record<string, string>} campaign
 */
function campaignFieldsForStart(campaign) {
  /** @type {Record<string, string | null>} */
  const fields = {
    ad: campaign.ad || null,
    utmSource: campaign.utmSource || null,
    utmMedium: campaign.utmMedium || null,
    utmCampaign: campaign.utmCampaign || null,
    utmTerm: campaign.utmTerm || null,
    utmContent: campaign.utmContent || null,
  };
  return fields;
}

/**
 * @param {{ name: string, email: string, phone: string, contactConsent: boolean, smsConsent: boolean, turnstileToken: string, pageUrl: string, sessionToken?: string | null }} fields
 * @param {Record<string, string>} campaign
 */
export function buildStartPayload(fields, campaign) {
  const stored = fields.sessionToken !== undefined ? fields.sessionToken : getStoredSessionToken();
  const body = {
    name: fields.name.trim(),
    email: fields.email.trim(),
    phone: fields.phone.trim(),
    contactConsent: Boolean(fields.contactConsent),
    contactConsentVersion: NETWORKS_INTAKE.contactConsentVersion,
    smsConsent: Boolean(fields.smsConsent),
    smsConsentVersion: NETWORKS_INTAKE.smsConsentVersion,
    turnstileToken: fields.turnstileToken,
    pageUrl: fields.pageUrl,
    sessionToken: stored || null,
    ...campaignFieldsForStart(campaign),
  };
  return body;
}

/**
 * @param {string} sessionToken
 * @param {{ audience?: 'residential'|'commercial', description?: string }} [partial]
 */
export function buildProgressPayload(sessionToken, partial = {}) {
  /** @type {{ sessionToken: string, audience?: string, description?: string }} */
  const body = { sessionToken };
  if (partial.audience) body.audience = partial.audience;
  if (partial.description != null && String(partial.description).trim()) {
    body.description = String(partial.description).trim();
  }
  return body;
}

/**
 * @param {string} sessionToken
 * @param {'residential'|'commercial'} audience
 * @param {string} description
 */
export function buildCompletePayload(sessionToken, audience, description) {
  return { sessionToken, audience, description: description.trim() };
}

/**
 * @param {unknown} data
 * @returns {{ code: string, message: string, fields?: Record<string, string> } | null}
 */
export function parseIntakeError(data) {
  if (!data || typeof data !== 'object' || data === null) return null;
  if (!('ok' in data) || /** @type {{ ok: boolean }} */ (data).ok !== false) return null;
  const err = /** @type {{ error?: unknown }} */ (data).error;
  if (!err || typeof err !== 'object') return null;
  const e = /** @type {{ code?: unknown, message?: unknown, fields?: unknown }} */ (err);
  return {
    code: e.code != null ? String(e.code) : 'UNKNOWN',
    message: e.message != null ? String(e.message) : 'Something went wrong.',
    fields:
      e.fields && typeof e.fields === 'object'
        ? /** @type {Record<string, string>} */ (e.fields)
        : undefined,
  };
}

/**
 * @param {Response} res
 * @param {unknown} data
 */
export function isSessionInvalid(res, data) {
  if (res.status === 401) return true;
  const parsed = parseIntakeError(data);
  return parsed?.code === 'SESSION_INVALID';
}

/** @deprecated Use isSessionInvalid */
export function isSessionTokenRejected(res, data) {
  return isSessionInvalid(res, data);
}

/** @param {number} ms */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @param {string} path
 * @param {object} body
 * @param {{ inProgressRetries?: number }} [opts]
 */
export async function postIntakeJson(path, body, opts = {}) {
  const maxInProgress = opts.inProgressRetries ?? 3;
  let inProgressAttempt = 0;

  while (true) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.ok && data && typeof data === 'object' && 'ok' in data && data.ok === true) {
      return { res, data };
    }

    const parsed = parseIntakeError(data);
    if (parsed?.code === 'IN_PROGRESS' && inProgressAttempt < maxInProgress) {
      inProgressAttempt += 1;
      await sleep(1000);
      continue;
    }

    return { res, data };
  }
}