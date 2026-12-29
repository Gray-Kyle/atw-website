import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NETWORKS_INTAKE,
  intakeApiPath,
  collectCampaignParams,
  buildStartPayload,
  buildProgressPayload,
  buildCompletePayload,
  isSessionInvalid,
  parseIntakeError,
} from '../public/js/networks-intake-adapter.mjs';
import {
  isPublicIntakePostPath,
  oneApiOriginForIntake,
  ONE_API_PRODUCTION,
  ONE_API_STAGING,
  PRODUCTION_PAGES_HOST,
  buildIntakeUpstreamHeaders,
} from '../pages-worker/intake-routing.mjs';

describe('networks intake adapter (contract v1)', () => {
  it('builds start payload with camelCase UTMs, consent versions, and sessionToken', () => {
    const campaign = collectCampaignParams(
      new URLSearchParams('ad=fb&utm_source=flyer&utm_campaign=spring&gclid=abc'),
    );
    assert.equal(campaign.utmSource, 'flyer');
    assert.equal(campaign.utmCampaign, 'spring');
    const body = buildStartPayload(
      {
        name: 'Jamie Rivera',
        email: 'jamie@example.com',
        phone: '330-555-0199',
        contactConsent: true,
        smsConsent: true,
        turnstileToken: 'test-token',
        pageUrl: 'https://atw.net/networks/start/',
        sessionToken: 'existing-tok',
      },
      campaign,
    );
    assert.equal(body.name, 'Jamie Rivera');
    assert.equal(body.contactConsent, true);
    assert.equal(body.smsConsent, true);
    assert.equal(body.contactConsentVersion, NETWORKS_INTAKE.contactConsentVersion);
    assert.equal(body.smsConsentVersion, NETWORKS_INTAKE.smsConsentVersion);
    assert.equal(body.turnstileToken, 'test-token');
    assert.equal(body.ad, 'fb');
    assert.equal(body.utmSource, 'flyer');
    assert.equal(body.utmCampaign, 'spring');
    assert.equal(body.sessionToken, 'existing-tok');
    assert.equal(body.utm_source, undefined);
    assert.equal(intakeApiPath('start'), '/api/public/intake/networks-start/start');
  });

  it('builds progress with optional fields and complete with required audience and description', () => {
    const progressAudience = buildProgressPayload('tok-1', { audience: 'residential' });
    assert.deepEqual(progressAudience, { sessionToken: 'tok-1', audience: 'residential' });
    const progressDesc = buildProgressPayload('tok-1', { description: 'Need help' });
    assert.deepEqual(progressDesc, { sessionToken: 'tok-1', description: 'Need help' });
    const complete = buildCompletePayload('tok-1', 'commercial', 'Need Wi-Fi and cameras');
    assert.deepEqual(complete, {
      sessionToken: 'tok-1',
      audience: 'commercial',
      description: 'Need Wi-Fi and cameras',
    });
    assert.equal(intakeApiPath('complete'), '/api/public/intake/networks-start/complete');
  });

  it('collectCampaignParams maps URL utm_* to camelCase and keeps ad', () => {
    const c = collectCampaignParams(new URLSearchParams('ad=x&utm_medium=email&fbclid=1'));
    assert.equal(c.ad, 'x');
    assert.equal(c.utmMedium, 'email');
    assert.equal(c.fbclid, '1');
  });

  it('parseIntakeError reads contract error shape', () => {
    const parsed = parseIntakeError({
      ok: false,
      error: { code: 'VALIDATION_FAILED', message: 'Fix fields', fields: { email: 'Bad' } },
    });
    assert.equal(parsed?.code, 'VALIDATION_FAILED');
    assert.equal(parsed?.fields?.email, 'Bad');
    assert.equal(isSessionInvalid({ status: 401 }, { ok: false, error: { code: 'SESSION_INVALID' } }), true);
    assert.equal(isSessionInvalid({ status: 403 }, { ok: false, error: { code: 'TURNSTILE_FAILED' } }), false);
    assert.equal(isSessionInvalid({ status: 400 }, { ok: false, error: { code: 'VALIDATION_FAILED' } }), false);
  });
});

describe('intake proxy routing (contract v1)', () => {
  it('allows only networks-start start, progress, and complete paths', () => {
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/start'), true);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/progress'), true);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/complete'), true);
    assert.equal(isPublicIntakePostPath('/api/public/intake/foo-bar/progress'), false);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks_start/start'), false);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/other'), false);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/start/extra'), false);
  });

  it('staging and localhost intake use staging CRM only; production hosts are unrouted', () => {
    assert.equal(oneApiOriginForIntake('www.stg.atw.net'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('stg.atw.net'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('feat.atw-website-stg.pages.dev'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('localhost'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('127.0.0.1'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('atw.net'), null);
    assert.equal(oneApiOriginForIntake('www.atw.net'), null);
    assert.equal(oneApiOriginForIntake(PRODUCTION_PAGES_HOST), null);
    assert.equal(oneApiOriginForIntake('random-preview.pages.dev'), null);
  });

  it('production marketing hosts never route to staging CRM', () => {
    for (const host of ['atw.net', 'www.atw.net', PRODUCTION_PAGES_HOST]) {
      const origin = oneApiOriginForIntake(host);
      assert.notEqual(origin, ONE_API_STAGING, host);
      assert.notEqual(origin, ONE_API_PRODUCTION, host);
      assert.equal(origin, null);
    }
  });

  it('staging hosts never route to production CRM', () => {
    for (const host of ['www.stg.atw.net', 'stg.atw.net', 'preview.atw-website-stg.pages.dev']) {
      const origin = oneApiOriginForIntake(host);
      assert.equal(origin, ONE_API_STAGING);
      assert.notEqual(origin, ONE_API_PRODUCTION);
    }
  });

  it('buildIntakeUpstreamHeaders strips cookies and sets trusted IP headers when secret present', () => {
    const inbound = new Headers({
      Cookie: 'a=1',
      Authorization: 'Bearer x',
      'Content-Type': 'application/json',
      'x-atw-intake-ip': 'spoof',
      'x-atw-intake-proxy-key': 'bad',
    });
    const out = buildIntakeUpstreamHeaders(inbound, '203.0.113.10', 'secret-key');
    assert.equal(out.get('Cookie'), null);
    assert.equal(out.get('Authorization'), null);
    assert.equal(out.get('Content-Type'), 'application/json');
    assert.equal(out.get('x-atw-intake-ip'), '203.0.113.10');
    assert.equal(out.get('x-atw-intake-proxy-key'), 'secret-key');
  });

  it('buildIntakeUpstreamHeaders omits intake IP headers when secret absent', () => {
    const inbound = new Headers({ 'Content-Type': 'application/json' });
    const out = buildIntakeUpstreamHeaders(inbound, '203.0.113.10', '');
    assert.equal(out.get('x-atw-intake-ip'), null);
    assert.equal(out.get('x-atw-intake-proxy-key'), null);
  });
});