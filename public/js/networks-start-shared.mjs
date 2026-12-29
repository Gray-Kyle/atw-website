/**
 * Single config + payload builder for /networks/start/ (imported by the client wizard and Node tests).
 */

export const NETWORKS_START_CONFIG = {
  source: 'networks-start',
  service: 'ATW Networks & Security / Managed IT',
  smsConsentVersion: 'sms-2026-11-01',
  showPhone: false,
  phoneNumber: '',
  turnstileSiteKeyDefault: '0x4AAAAAACVpyeewOWwHWQ1w',
  minFillMs: 3000,
  minResubmitMs: 30000,
  plans: {
    self: {
      id: 'self',
      name: 'Self-Monitoring',
      firstYear: 'Free for Your First Year',
      thenPrice: 49.99,
      thenLabel: 'Then $49.99 a month',
      desc: 'Our team sets up your alerts. You get them by app notification and email, and monitor them on your own.',
    },
    atw: {
      id: 'atw',
      name: '24/7 ATW Monitoring',
      firstYearPrice: 29.99,
      firstYearLabel: '$29.99 a Month for Your First Year',
      thenPrice: 99.99,
      thenLabel: 'Then $99.99 a month',
      desc: '24/7 automated alerts. We contact the police when needed.',
    },
  },
  residentialNeeds: [
    { id: 'wifi', title: 'Home Wi-Fi', desc: 'Reliable coverage in every room', icon: 'wifi' },
    {
      id: 'security',
      title: 'Smart Security',
      desc: 'Cameras, door access, and alerts for your home',
      icon: 'shield',
    },
    {
      id: 'smarthome',
      title: 'Smart Home',
      desc: 'Lighting, sensors, and device control for your home',
      icon: 'bulb',
    },
    {
      id: 'techhelp',
      title: 'At-Home Tech Help',
      desc: 'In-person help with your Wi-Fi, devices, and apps.',
      icon: 'wrench',
    },
    {
      id: 'monitoring',
      title: '24/7 Monitoring',
      desc: '24/7 automated alerts. We contact the police when needed.',
      icon: 'bell',
    },
  ],
  businessNeeds: [
    { id: 'wifi', title: 'Business Wi-Fi and Networks', desc: 'Network design, switching, and Wi-Fi', icon: 'wifi' },
    {
      id: 'cameras',
      title: 'Security Cameras',
      desc: 'Camera placement, recording, and remote viewing',
      icon: 'cam',
    },
    {
      id: 'door',
      title: 'Door Access Control',
      desc: 'Credential-based entry for staff and guests',
      icon: 'door',
    },
    {
      id: 'monitoring',
      title: 'Network and Security Monitoring',
      desc: '24/7 automated alerts. We contact the police when needed.',
      icon: 'bell',
    },
    {
      id: 'managedit',
      title: 'Managed IT',
      desc: 'Microsoft and Apple devices, updates, and remote support',
      icon: 'laptop',
    },
    {
      id: 'fire',
      title: 'Fire, Smoke, and CO Detection',
      desc: 'Detection hardware connected to alerts',
      icon: 'flame',
    },
    {
      id: 'air',
      title: 'CO2 and Air Quality Monitoring',
      desc: 'Indoor air sensors with alerts',
      icon: 'air',
    },
    {
      id: 'cabling',
      title: 'Cabling and Rack Installation',
      desc: 'Structured cable runs and rack builds',
      icon: 'cable',
    },
  ],
};

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
const EXTRA_CAMPAIGN_KEYS = ['gclid', 'fbclid', 'msclkid', 'mc_cid', 'mc_eid'];

/** @param {string} audience @param {string} id */
export function needTitle(audience, id) {
  const list =
    audience === 'business'
      ? NETWORKS_START_CONFIG.businessNeeds
      : NETWORKS_START_CONFIG.residentialNeeds;
  const hit = list.find((n) => n.id === id);
  return hit ? hit.title : id;
}

/** @param {import('./networks-start-shared.mjs').NetworksStartState} state */
export function planSummaryLabel(state) {
  const { plans } = NETWORKS_START_CONFIG;
  if (state.plan === 'self') {
    return `Self-Monitoring (Free for your first year, then $${plans.self.thenPrice.toFixed(2)} a month)`;
  }
  if (state.plan === 'atw') {
    return `24/7 ATW Monitoring ($${plans.atw.firstYearPrice.toFixed(2)} a month for your first year, then $${plans.atw.thenPrice.toFixed(2)} a month)`;
  }
  if (state.plan === 'unsure') return 'Not Sure Yet';
  return '';
}

/**
 * @typedef {object} NetworksStartState
 * @property {string|null} audience
 * @property {string[]} needs
 * @property {Record<string, string>} property
 * @property {string|null} equipment
 * @property {string|null} plan
 * @property {string|null} term
 * @property {Record<string, string>} contact
 * @property {boolean} consent
 * @property {boolean} sms
 */

/** @param {NetworksStartState} state */
export function formatIntakeDescription(state) {
  const lines = ['Networks & Security intake (networks-start)', ''];
  const c = state.contact;
  lines.push(`Contact: ${[c.first, c.last].filter(Boolean).join(' ').trim()}`);
  lines.push(`Email: ${(c.email || '').trim()}`);
  lines.push(`Phone: ${(c.phone || '').trim()}`);
  lines.push(`General consent: ${state.consent ? 'yes' : 'no'}`);
  lines.push(`SMS consent: ${state.sms ? 'yes' : 'no'}`);
  lines.push('');
  lines.push(`Audience: ${state.audience === 'business' ? 'Business' : state.audience === 'residential' ? 'Residential' : ''}`);
  lines.push(
    `Needs: ${
      state.needs.length
        ? state.needs.map((id) => needTitle(state.audience || 'residential', id)).join(', ')
        : ''
    }`,
  );
  const p = state.property;
  if (state.audience === 'business') {
    if (p.bizname) lines.push(`Business name: ${p.bizname}`);
    if (p.ptype) lines.push(`Business type: ${p.ptype}`);
    if (p.sites) lines.push(`Locations: ${p.sites}`);
  } else {
    if (p.ptype) lines.push(`Home type: ${p.ptype}`);
    if (p.floors) lines.push(`Floors: ${p.floors}`);
  }
  if (p.size) lines.push(`Size: ${p.size}`);
  if (p.city || p.zip) lines.push(`Location: ${[p.city, p.zip].filter(Boolean).join(' ')}`);
  lines.push(`Equipment: ${state.equipment || ''}`);
  if (state.audience === 'residential') {
    lines.push(`Monitoring plan: ${planSummaryLabel(state)}`);
  }
  lines.push(`Program term: ${state.term ? `${state.term} year${state.term === '1' ? '' : 's'}` : ''}`);
  lines.push('');
  lines.push('Structured payload:');
  lines.push(
    JSON.stringify(
      {
        source: NETWORKS_START_CONFIG.source,
        audience: state.audience,
        needs: state.needs,
        property: state.property,
        equipment: state.equipment,
        plan: state.plan,
        term: state.term,
        consent: state.consent,
        smsConsent: state.sms,
      },
      null,
      2,
    ),
  );
  return lines.join('\n');
}

/** @param {URLSearchParams} params */
export function collectCampaignParams(params) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const key of [...UTM_KEYS, ...EXTRA_CAMPAIGN_KEYS]) {
    const v = params.get(key);
    if (v) out[key] = v;
  }
  for (const [key, value] of params.entries()) {
    if (key.startsWith('utm_') && value && !(key in out)) out[key] = value;
  }
  return out;
}

/**
 * @param {NetworksStartState} state
 * @param {{ turnstileToken: string, pageUrl: string, searchParams: URLSearchParams }} meta
 */
export function buildContactPayload(state, meta) {
  const c = state.contact;
  const firstName = (c.first || '').trim();
  const lastName = (c.last || '').trim();
  const email = (c.email || '').trim();
  const phone = (c.phone || '').trim();
  let company = '';
  if (state.audience === 'business') {
    company = (state.property.bizname || '').trim() || 'Business inquiry (Networks Start)';
  } else {
    company = 'Residential Customer (Networks Start)';
  }

  const campaign = collectCampaignParams(meta.searchParams);
  const body = {
    firstName,
    lastName,
    email,
    phone,
    company,
    description: formatIntakeDescription(state),
    service: NETWORKS_START_CONFIG.service,
    smsConsent: Boolean(state.sms),
    smsConsentVersion: state.sms
      ? NETWORKS_START_CONFIG.smsConsentVersion
      : null,
    turnstileToken: meta.turnstileToken,
    pageUrl: meta.pageUrl,
    source: NETWORKS_START_CONFIG.source,
    utm_source: campaign.utm_source || '',
    utm_medium: campaign.utm_medium || '',
    utm_campaign: campaign.utm_campaign || '',
    utm_term: campaign.utm_term || '',
    utm_content: campaign.utm_content || '',
    networksStart: {
      audience: state.audience,
      needs: state.needs,
      property: state.property,
      equipment: state.equipment,
      plan: state.plan,
      term: state.term,
      generalConsent: state.consent,
      smsConsent: state.sms,
      campaign,
    },
  };
  // Match /contact: null smsConsentVersion still falls through to the version string on the wire.
  body.smsConsentVersion =
    body.smsConsentVersion || NETWORKS_START_CONFIG.smsConsentVersion;
  return body;
}