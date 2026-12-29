import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NETWORKS_START_CONFIG,
  buildContactPayload,
  collectCampaignParams,
  needTitle,
} from '../public/js/networks-start-shared.mjs';

describe('networks-start payload', () => {
  const baseState = {
    audience: 'residential',
    needs: ['wifi', 'security', 'smarthome'],
    property: { ptype: 'Single-Family Home', city: 'Cleveland', zip: '44118' },
    equipment: 'Lease',
    plan: 'atw',
    term: '3',
    contact: { first: 'Jamie', last: 'Rivera', email: 'jamie@example.com', phone: '330-555-0199' },
    consent: true,
    sms: true,
  };

  it('maps residential needs labels including Smart Security and Smart Home', () => {
    assert.equal(needTitle('residential', 'security'), 'Smart Security');
    assert.equal(needTitle('residential', 'smarthome'), 'Smart Home');
    assert.equal(needTitle('residential', 'techhelp'), 'At-Home Tech Help');
  });

  it('builds POST /api/contact body with source and service', () => {
    const params = new URLSearchParams('utm_source=flyer&utm_campaign=spring&gclid=abc');
    const body = buildContactPayload(baseState, {
      turnstileToken: 'test-token',
      pageUrl: 'https://atw.net/networks/start/?utm_source=flyer',
      searchParams: params,
    });
    assert.equal(body.firstName, 'Jamie');
    assert.equal(body.service, NETWORKS_START_CONFIG.service);
    assert.equal(body.source, 'networks-start');
    assert.equal(body.smsConsent, true);
    assert.equal(body.smsConsentVersion, NETWORKS_START_CONFIG.smsConsentVersion);
    assert.equal(body.turnstileToken, 'test-token');
    assert.equal(body.utm_source, 'flyer');
    assert.equal(body.utm_campaign, 'spring');
    assert.match(body.description, /Smart Security/);
    assert.match(body.description, /networks-start/);
    assert.equal(body.networksStart.audience, 'residential');
    assert.equal(body.networksStart.campaign.gclid, 'abc');
    assert.equal(body.company, 'Residential Customer (Networks Start)');
  });

  it('uses business name for company on business audience', () => {
    const body = buildContactPayload(
      {
        ...baseState,
        audience: 'business',
        property: { ...baseState.property, bizname: 'Acme Shop' },
        plan: null,
      },
      {
        turnstileToken: 't',
        pageUrl: 'https://atw.net/networks/start/',
        searchParams: new URLSearchParams(),
      },
    );
    assert.equal(body.company, 'Acme Shop');
  });

  it('matches contact form SMS version field when SMS not opted in', () => {
    const body = buildContactPayload(
      { ...baseState, sms: false },
      { turnstileToken: 't', pageUrl: 'https://atw.net/networks/start/', searchParams: new URLSearchParams() },
    );
    assert.equal(body.smsConsent, false);
    assert.equal(body.smsConsentVersion, NETWORKS_START_CONFIG.smsConsentVersion);
  });

  it('collectCampaignParams keeps utm and extra keys', () => {
    const c = collectCampaignParams(new URLSearchParams('utm_medium=email&fbclid=1'));
    assert.equal(c.utm_medium, 'email');
    assert.equal(c.fbclid, '1');
  });
});