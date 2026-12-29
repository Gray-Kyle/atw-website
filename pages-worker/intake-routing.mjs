/**
 * Intake API proxy routing for Pages worker (imported by _worker.js and Node tests).
 *
 * CRM intake contract v1: POST /api/public/intake/networks-start/{start|progress|complete} only.
 * Staging hosts forward to https://one.stg.atw.net; production marketing hosts return null (404).
 * localhost / 127.0.0.1 use staging (never production). Unknown hosts return null (404).
 */

export const ONE_API_STAGING = 'https://one.stg.atw.net';

/** @deprecated Intake is not routed to production until explicitly approved. */
export const ONE_API_PRODUCTION = 'https://one.atw.net';

const INTAKE_PATH_RE = /^\/api\/public\/intake\/networks-start\/(start|progress|complete)$/;

/** @param {string} pathname */
export function isPublicIntakePostPath(pathname) {
  return INTAKE_PATH_RE.test(pathname);
}

/** Production Pages preview host (must not proxy intake to staging CRM). */
export const PRODUCTION_PAGES_HOST = 'atw-website-9br.pages.dev';

/** @param {string} hostname */
export function isStagingHost(hostname) {
  const h = (hostname || '').toLowerCase();
  if (h === 'stg.atw.net' || h === 'www.stg.atw.net') return true;
  if (h.endsWith('.atw-website-stg.pages.dev')) return true;
  return false;
}

/** @param {string} hostname */
export function isProductionMarketingHost(hostname) {
  const h = (hostname || '').toLowerCase();
  return h === 'atw.net' || h === 'www.atw.net' || h === PRODUCTION_PAGES_HOST;
}

/**
 * Upstream One origin for intake POSTs, or null when intake must not be proxied.
 * @param {string} hostname
 */
export function oneApiOriginForIntake(hostname) {
  if (isProductionMarketingHost(hostname)) return null;
  if (isStagingHost(hostname)) return ONE_API_STAGING;
  const h = (hostname || '').toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1') return ONE_API_STAGING;
  return null;
}

export const INTAKE_MAX_BODY_BYTES = 16 * 1024;

/**
 * Headers for intake upstream fetch (contract v1 proxy rules).
 * Strips Cookie and Authorization; drops caller intake headers; sets trusted IP headers when secret present.
 *
 * @param {Headers} requestHeaders
 * @param {string | null} cfConnectingIp
 * @param {string | undefined} intakeProxySecret
 */
export function buildIntakeUpstreamHeaders(requestHeaders, cfConnectingIp, intakeProxySecret) {
  const headers = new Headers();
  for (const [key, value] of requestHeaders.entries()) {
    const lower = key.toLowerCase();
    if (lower === 'cookie' || lower === 'authorization') continue;
    if (lower === 'x-atw-intake-ip' || lower === 'x-atw-intake-proxy-key') continue;
    headers.append(key, value);
  }
  const secret = intakeProxySecret && String(intakeProxySecret).trim();
  if (secret) {
    if (cfConnectingIp) headers.set('x-atw-intake-ip', cfConnectingIp);
    headers.set('x-atw-intake-proxy-key', secret);
  }
  return headers;
}