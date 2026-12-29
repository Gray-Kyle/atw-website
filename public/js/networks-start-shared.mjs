/**
 * Page-level config for /networks/start/ (Turnstile default, SMS version, optional phone).
 */

export const NETWORKS_START_CONFIG = {
  showPhone: false,
  phoneNumber: '',
  /** Production Turnstile site key when PUBLIC_TURNSTILE_SITE_KEY is unset at build time. */
  turnstileSiteKeyDefault: '0x4AAAAAACVpyeewOWwHWQ1w',
  smsConsentVersion: 'sms-2026-11-01',
};