import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NETWORKS_INTAKE,
  intakeApiPath,
  collectCampaignParams,
  buildStartPayload,
  buildProgressPayload,
  buildCompletePayload,
  isSessionTokenRejected,
} from '../public/js/networks-intake-adapter.mjs';
import {
  isPublicIntakePostPath,
  oneApiOriginForIntake,
  ONE_API_PRODUCTION,
  ONE_API_STAGING,
} from '../pages-worker/intake-routing.mjs';

describe('networks intake adapter', () => {
  it('builds start payload with consent versions and campaign fields', () => {
    const campaign = collectCampaignParams(
      new URLSearchParams('ad=fb&utm_source=flyer&utm_campaign=spring&gclid=abc'),
    );
    const body = buildStartPayload(
      {
        name: 'Jamie Rivera',
        email: 'jamie@example.com',
        phone: '330-555-0199',
        contactConsent: true,
        smsConsent: true,
        turnstileToken: 'test-token',
        pageUrl: 'https://atw.net/networks/start/',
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
    assert.equal(body.utm_source, 'flyer');
    assert.equal(body.utm_campaign, 'spring');
    assert.equal(intakeApiPath('start'), '/api/public/intake/networks-start/start');
  });

  it('builds progress and complete payloads with session token', () => {
    const progress = buildProgressPayload('tok-1', 'residential');
    assert.deepEqual(progress, { sessionToken: 'tok-1', audience: 'residential' });
    const complete = buildCompletePayload('tok-1', 'commercial', 'Need Wi-Fi and cameras');
    assert.deepEqual(complete, {
      sessionToken: 'tok-1',
      audience: 'commercial',
      description: 'Need Wi-Fi and cameras',
    });
    assert.equal(intakeApiPath('complete'), '/api/public/intake/networks-start/complete');
  });

  it('collectCampaignParams keeps ad, utm, and extra keys', () => {
    const c = collectCampaignParams(new URLSearchParams('ad=x&utm_medium=email&fbclid=1'));
    assert.equal(c.ad, 'x');
    assert.equal(c.utm_medium, 'email');
    assert.equal(c.fbclid, '1');
  });

  it('detects session token rejection', () => {
    assert.equal(isSessionTokenRejected({ status: 401 }, {}), true);
    assert.equal(isSessionTokenRejected({ status: 400 }, { error: 'Session expired' }), true);
    assert.equal(isSessionTokenRejected({ status: 400 }, { error: 'Bad phone' }), false);
  });
});

describe('intake proxy routing', () => {
  it('allows only intake start, progress, and complete paths', () => {
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/start'), true);
    assert.equal(isPublicIntakePostPath('/api/public/intake/foo-bar/progress'), true);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks_start/start'), false);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/other'), false);
    assert.equal(isPublicIntakePostPath('/api/public/intake/networks-start/start/extra'), false);
  });

  it('never sends staging or localhost intake to production CRM', () => {
    assert.equal(oneApiOriginForIntake('www.stg.atw.net'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('stg.atw.net'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('feat.atw-website-stg.pages.dev'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('localhost'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('127.0.0.1'), ONE_API_STAGING);
    assert.equal(oneApiOriginForIntake('atw.net'), ONE_API_PRODUCTION);
    assert.equal(oneApiOriginForIntake('www.atw.net'), ONE_API_PRODUCTION);
    assert.equal(oneApiOriginForIntake('random-preview.pages.dev'), null);
  });
});