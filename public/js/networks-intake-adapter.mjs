/**
 * Provisional CRM intake adapter for /networks/start/ (single place to change when contract lands).
 *
 * Assumed contract:
 * - POST /api/public/intake/{formId}/start
 *   Body: name, email, phone, contactConsent (true), smsConsent, contactConsentVersion,
 *   smsConsentVersion, turnstileToken, ad, utm_* fields, pageUrl
 *   Response: { sessionToken: string }
 * - POST /api/public/intake/{formId}/progress
 *   Body: sessionToken, audience (residential|commercial)
 * - POST /api/public/intake/{formId}/complete
 *   Body: sessionToken, audience, description (idempotent on repeat)
 * - formId: networks-start
 */

export const NETWORKS_INTAKE = {
  formId: 'networks-start',
  storageKeys: {
    sessionToken: 'atw.networks-intake.sessionToken',
    campaign: 'atw.networks-intake.campaign.v1',
  },
  contactConsentVersion: 'contact-2026-12-29',
  smsConsentVersion: 'sms-2026-11-01',
};

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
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
  for (const key of [...UTM_KEYS, ...EXTRA_CAMPAIGN_KEYS]) {
    const v = params.get(key);
    if (v) out[key] = v;
  }
  for (const [key, value] of params.entries()) {
    if (key.startsWith('utm_') && value && !(key in out)) out[key] = value;
  }
  return out;
}

/** Persist ad + utm_* from first visit for this tab. @param {URLSearchParams} params */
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
 * @param {{ name: string, email: string, phone: string, contactConsent: boolean, smsConsent: boolean, turnstileToken: string, pageUrl: string }} fields
 * @param {Record<string, string>} campaign
 */
export function buildStartPayload(fields, campaign) {
  const body = {
    name: fields.name.trim(),
    email: fields.email.trim(),
    phone: fields.phone.trim(),
    contactConsent: Boolean(fields.contactConsent),
    smsConsent: Boolean(fields.smsConsent),
    contactConsentVersion: NETWORKS_INTAKE.contactConsentVersion,
    smsConsentVersion: NETWORKS_INTAKE.smsConsentVersion,
    turnstileToken: fields.turnstileToken,
    pageUrl: fields.pageUrl,
    ad: campaign.ad || '',
    utm_source: campaign.utm_source || '',
    utm_medium: campaign.utm_medium || '',
    utm_campaign: campaign.utm_campaign || '',
    utm_term: campaign.utm_term || '',
    utm_content: campaign.utm_content || '',
  };
  return body;
}

/** @param {string} sessionToken @param {'residential'|'commercial'} audience */
export function buildProgressPayload(sessionToken, audience) {
  return { sessionToken, audience };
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
 * @param {Response} res
 * @param {unknown} data
 */
export function isSessionTokenRejected(res, data) {
  if (res.status === 401 || res.status === 403) return true;
  const msg =
    data && typeof data === 'object' && data !== null && 'error' in data
      ? String(/** @type {{ error: unknown }} */ (data).error)
      : '';
  return /session|token|expired/i.test(msg);
}

/**
 * @param {string} path
 * @param {object} body
 */
export async function postIntakeJson(path, body) {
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
  return { res, data };
}