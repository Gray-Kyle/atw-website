/**
 * Intake API proxy routing for Pages worker (imported by _worker.js and Node tests).
 *
 * POST /api/public/intake/{formId}/start|progress|complete only (formId: [a-z0-9-]+).
 * Staging hosts forward to https://one.stg.atw.net; production hosts to https://one.atw.net.
 * localhost / 127.0.0.1 use staging (never production). Unknown hosts return null (404).
 */

export const ONE_API_PRODUCTION = 'https://one.atw.net';
export const ONE_API_STAGING = 'https://one.stg.atw.net';

const INTAKE_PATH_RE = /^\/api\/public\/intake\/([a-z0-9-]+)\/(start|progress|complete)$/;

/** @param {string} pathname */
export function isPublicIntakePostPath(pathname) {
  return INTAKE_PATH_RE.test(pathname);
}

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
  return h === 'atw.net' || h === 'www.atw.net';
}

/**
 * Upstream One origin for intake POSTs, or null when intake must not be proxied.
 * @param {string} hostname
 */
export function oneApiOriginForIntake(hostname) {
  if (isProductionMarketingHost(hostname)) return ONE_API_PRODUCTION;
  if (isStagingHost(hostname)) return ONE_API_STAGING;
  const h = (hostname || '').toLowerCase();
  if (h === 'localhost' || h === '127.0.0.1') return ONE_API_STAGING;
  return null;
}