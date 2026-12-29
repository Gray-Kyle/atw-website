import { NETWORKS_START_CONFIG } from './networks-start-shared.mjs';
import {
  NETWORKS_INTAKE,
  intakeApiPath,
  persistCampaignSession,
  readCampaignSession,
  buildStartPayload,
  buildProgressPayload,
  buildCompletePayload,
  getStoredSessionToken,
  setStoredSessionToken,
  isSessionInvalid,
  parseIntakeError,
  postIntakeJson,
} from './networks-intake-adapter.mjs';

const FLOW_STEPS = ['contact', 'audience', 'description', 'thank'];

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

function icon(n) {
  const paths = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    biz: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3"/>',
  };
  return `<span class="ns-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${paths[n] || ''}</svg></span>`;
}

function init(root) {
  if (document.documentElement.dataset.designPreview === 'true' || document.body?.dataset?.designPreview === 'true') {
    root.innerHTML =
      '<div class="ns-card ns-flow" role="status"><p class="font-semibold">Intake form disabled on design preview</p><p class="ns-sub">This sandbox does not submit leads. Use <a href="https://atw.net/networks/start/">atw.net</a> when published.</p></div>';
    return;
  }

  const turnstileSiteKey = root.dataset.turnstileSiteKey || NETWORKS_START_CONFIG.turnstileSiteKeyDefault;
  persistCampaignSession(new URLSearchParams(window.location.search));

  let turnstileToken = '';
  let turnstileWidgetId = null;
  let submitting = false;
  let completed = false;

  /** @type {{ name: string, email: string, phone: string, contactConsent: boolean, sms: boolean, audience: 'residential'|'commercial'|null, description: string }} */
  let state = {
    name: '',
    email: '',
    phone: '',
    contactConsent: false,
    sms: false,
    audience: null,
    description: '',
  };
  let idx = 0;

  const host = root.querySelector('#ns-stepHost');
  const backBtn = root.querySelector('#ns-backBtn');
  const nextBtn = root.querySelector('#ns-nextBtn');
  const hint = root.querySelector('#ns-hint');
  const submitErr = root.querySelector('#ns-submitErr');

  function focusStepHeading() {
    const h = host.querySelector('h2');
    if (!h) return;
    h.setAttribute('tabindex', '-1');
    h.focus({ preventScroll: false });
  }

  function scrollBehavior() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }

  function setInlineError(message) {
    submitErr.textContent = message;
    submitErr.classList.add('visible');
    hint.textContent = message;
  }

  function clearInlineError() {
    submitErr.classList.remove('visible');
    submitErr.textContent = '';
  }

  function resetTurnstile() {
    turnstileToken = '';
    if (window.turnstile && turnstileWidgetId != null) {
      window.turnstile.reset(turnstileWidgetId);
    }
  }

  function loadTurnstile() {
    const renderWidget = () => {
      const container = document.getElementById('ns-turnstile');
      if (!container || !window.turnstile || container.childNodes.length) return;
      turnstileWidgetId = window.turnstile.render(container, {
        sitekey: turnstileSiteKey,
        theme: 'light',
        size: 'flexible',
        callback: (token) => {
          turnstileToken = token;
        },
        'expired-callback': () => {
          turnstileToken = '';
        },
      });
    };
    if (document.getElementById('turnstile-api-script')) {
      renderWidget();
      return;
    }
    const script = document.createElement('script');
    script.id = 'turnstile-api-script';
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = renderWidget;
    document.body.appendChild(script);
  }

  function audienceOpt(val, title, desc, ico, on) {
    return `<button type="button" class="ns-opt" role="radio" aria-checked="${on}" data-audience="${val}">${icon(ico)}<span><span class="ns-t">${title}</span><span class="ns-d">${desc}</span></span><span class="ns-tick" aria-hidden="true"></span></button>`;
  }

  const RENDER = {
    contact() {
      const ver = NETWORKS_INTAKE.smsConsentVersion;
      const field = (id, label, type, ac, val, extra) =>
        `<div class="ns-field" id="f-${id}"><label for="${id}">${label}</label><input type="${type}" id="${id}" autocomplete="${ac}" value="${esc(val)}"${extra || ''}><div class="ns-err"></div></div>`;
      let h = '<h2 id="ns-step-title">Let&#8217;s Get Started</h2>';
      h += '<p class="ns-sub">Share your contact details. We will follow up about your request.</p>';
      h += field('name', 'Name', 'text', 'name', state.name);
      h += field('email', 'Email', 'email', 'email', state.email);
      h += field('phone', 'Phone', 'tel', 'tel', state.phone);
      h += `<label class="ns-check"><input type="checkbox" id="consent"${state.contactConsent ? ' checked' : ''}><span>I agree that ATW may contact me by phone or email about my request. ATW saves my contact details now, even if I don&#8217;t finish this form.</span></label>`;
      h += `<div class="ns-smsbox"><label class="ns-check"><input type="checkbox" id="sms"${state.sms ? ' checked' : ''}><span><span class="ns-optag" style="margin:0 6px 0 0;">Optional</span>I agree to receive SMS messages from ATW about marketing and customer care (mixed campaign), up to 4 messages per week, via Twilio. Message and data rates may apply. Reply STOP to opt out. See <a href="/sms-terms/" target="_blank" rel="noopener noreferrer">SMS Terms</a> (version ${ver}) and <a href="/privacy-policy/" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span></label><div class="ns-err" id="smsErr" style="color:#b91c1c;font-size:12.5px;margin-top:4px;display:none;"></div></div>`;
      h += '<div id="ns-turnstile" class="ns-turnstile" aria-label="Verification"></div>';
      return h;
    },
    audience() {
      return `<h2 id="ns-step-title">Residential or Commercial?</h2><p class="ns-sub">Choose one.</p><div class="ns-opts two ns-big" role="radiogroup" aria-label="Residential or Commercial">${audienceOpt(
        'residential',
        'Residential',
        'Home Wi-Fi, security, cameras, and tech help',
        'home',
        state.audience === 'residential',
      )}${audienceOpt(
        'commercial',
        'Commercial',
        'Business networks, security, and managed IT',
        'biz',
        state.audience === 'commercial',
      )}</div>`;
    },
    description() {
      return `<h2 id="ns-step-title">What Are You Looking For?</h2><p class="ns-sub">Tell us in your own words. A sentence or two is enough.</p><div class="ns-field" id="f-description"><label for="description">Your request</label><textarea id="description" rows="5" placeholder="For example: whole-home Wi-Fi and a front door camera.">${esc(state.description)}</textarea><div class="ns-err"></div></div>`;
    },
    thank() {
      return `<div class="ns-done"><div class="ns-circ" aria-hidden="true">&#10003;</div><h2 id="ns-step-title">Thank You!</h2><p>We&#8217;ll reach out within 1 business day.</p></div>`;
    },
  };

  function bindContact() {
    ['name', 'email', 'phone'].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => {
        state[id] = el.value;
        el.closest('.ns-field')?.classList.remove('bad');
      });
    });
    document.getElementById('consent')?.addEventListener('change', (e) => {
      state.contactConsent = e.target.checked;
    });
    document.getElementById('sms')?.addEventListener('change', (e) => {
      state.sms = e.target.checked;
      const er = document.getElementById('smsErr');
      if (er) er.style.display = 'none';
    });
    loadTurnstile();
  }

  function bindAudience() {
    host.querySelectorAll('[data-audience]').forEach((btn) => {
      btn.addEventListener('click', () => chooseAudience(btn.getAttribute('data-audience')));
    });
  }

  function bindDescription() {
    const el = document.getElementById('description');
    el?.addEventListener('input', () => {
      state.description = el.value;
      el.closest('.ns-field')?.classList.remove('bad');
    });
  }

  const BIND = {
    contact: bindContact,
    audience: bindAudience,
    description: bindDescription,
    thank: () => {},
  };

  function validate(step) {
    if (step === 'contact') {
      const bad = [];
      function mark(id, msg) {
        const f = document.getElementById(`f-${id}`);
        f?.classList.add('bad');
        const er = f?.querySelector('.ns-err');
        if (er) er.textContent = msg;
        bad.push(id);
      }
      if (!(state.name || '').trim()) mark('name', 'Please enter your name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((state.email || '').trim())) mark('email', 'Please enter a valid email.');
      if ((state.phone || '').replace(/\D/g, '').length < 10) mark('phone', 'Please enter a 10 digit phone number.');
      if (bad.length) return 'Please complete the highlighted fields.';
      if (!state.contactConsent) return 'Please agree to be contacted so we can follow up.';
      if (state.sms && (state.phone || '').replace(/\D/g, '').length < 10) {
        const er = document.getElementById('smsErr');
        if (er) {
          er.textContent = 'Enter a mobile number to opt in to SMS, or uncheck this box.';
          er.style.display = 'block';
        }
        return 'Please check your phone number.';
      }
      if (!turnstileToken) return 'Please complete the verification.';
    }
    if (step === 'audience' && !state.audience) return 'Please choose Residential or Commercial.';
    if (step === 'description') {
      const d = (state.description || '').trim();
      if (!d) {
        const f = document.getElementById('f-description');
        f?.classList.add('bad');
        const er = f?.querySelector('.ns-err');
        if (er) er.textContent = 'Please describe what you are looking for.';
        return 'Please add a short description.';
      }
      if (d.length > NETWORKS_INTAKE.descriptionMaxLength) {
        const f = document.getElementById('f-description');
        f?.classList.add('bad');
        const er = f?.querySelector('.ns-err');
        if (er) er.textContent = `Please use ${NETWORKS_INTAKE.descriptionMaxLength} characters or fewer.`;
        return 'Please shorten your description.';
      }
      if (!state.audience) return 'Please choose Residential or Commercial.';
    }
    return '';
  }

  const FIELD_ID_MAP = { name: 'name', email: 'email', phone: 'phone', description: 'description' };

  /** @param {Record<string, string> | undefined} fields */
  function highlightIntakeFields(fields) {
    if (!fields) return;
    for (const [key, msg] of Object.entries(fields)) {
      const id = FIELD_ID_MAP[key] || key;
      const f = document.getElementById(`f-${id}`);
      f?.classList.add('bad');
      const er = f?.querySelector('.ns-err');
      if (er) er.textContent = msg;
    }
  }

  function clearFieldHighlights() {
    host.querySelectorAll('.ns-field.bad').forEach((el) => el.classList.remove('bad'));
    host.querySelectorAll('.ns-field .ns-err').forEach((el) => {
      el.textContent = '';
    });
  }

  /**
   * @param {Response} res
   * @param {unknown} data
   * @param {'start'|'progress'|'complete'} step
   * @returns {'ok'|'handled'|'throw'}
   */
  function handleIntakeError(res, data, step) {
    if (isSessionInvalid(res, data)) {
      setInlineError(sessionExpiredMessage());
      return 'handled';
    }

    const err = parseIntakeError(data);
    if (!err && !res.ok) {
      if (data == null) {
        setInlineError('Unable to reach the server. Please check your connection and try again.');
        return 'handled';
      }
      setInlineError('Something went wrong. Please try again.');
      return 'handled';
    }
    if (!err) return 'throw';

    switch (err.code) {
      case 'VALIDATION_FAILED': {
        clearFieldHighlights();
        highlightIntakeFields(err.fields);
        setInlineError(err.message || 'Please fix the highlighted fields.');
        return 'handled';
      }
      case 'CONSENT_VERSION_UNKNOWN':
        setInlineError(err.message || 'This form needs an update. Please refresh the page or contact us.');
        return 'handled';
      case 'TURNSTILE_FAILED':
        resetTurnstile();
        setInlineError(err.message || 'Verification failed. Please complete the check again.');
        return 'handled';
      case 'FORM_NOT_FOUND':
        setInlineError(err.message || 'This form is unavailable. Please contact us for help.');
        return 'handled';
      case 'SESSION_COMPLETED':
        if (step === 'progress') {
          completed = true;
          idx = FLOW_STEPS.indexOf('thank');
          render();
          return 'handled';
        }
        setInlineError(err.message || 'This request is already complete.');
        return 'handled';
      case 'IN_PROGRESS':
        setInlineError(err.message || 'Please wait a moment and try again.');
        return 'handled';
      case 'PAYLOAD_TOO_LARGE':
        setInlineError(err.message || 'Your submission is too large. Please shorten your message.');
        return 'handled';
      case 'RATE_LIMITED': {
        const retryAfter = res.headers.get('Retry-After');
        const suffix = retryAfter ? ` Wait ${retryAfter} seconds, then try again.` : ' Please wait and try again.';
        setInlineError((err.message || 'Too many requests.') + suffix);
        return 'handled';
      }
      case 'INTERNAL_ERROR':
      case 'UNAVAILABLE':
        setInlineError(err.message || 'Server error. Please try again in a moment.');
        return 'handled';
      default:
        setInlineError(err.message || 'Something went wrong. Please try again.');
        return 'handled';
    }
  }

  function sessionExpiredMessage() {
    setStoredSessionToken('');
    state.audience = null;
    state.description = '';
    idx = 0;
    completed = false;
    render();
    return 'Your session expired. Please enter your details again to continue.';
  }

  async function runStart() {
    const campaign = { ...readCampaignSession(), ...persistCampaignSession(new URLSearchParams(window.location.search)) };
    const body = buildStartPayload(
      {
        name: state.name,
        email: state.email,
        phone: state.phone,
        contactConsent: state.contactConsent,
        smsConsent: state.sms,
        turnstileToken,
        pageUrl: window.location.href,
      },
      campaign,
    );
    const { res, data } = await postIntakeJson(intakeApiPath('start'), body);
    if (res.ok && data && typeof data === 'object' && data.ok === true) {
      const token = 'sessionToken' in data ? String(data.sessionToken) : '';
      if (!token) throw new Error('Invalid response from server. Please try again.');
      setStoredSessionToken(token);
      return token;
    }
    const handled = handleIntakeError(res, data, 'start');
    if (handled === 'handled') return null;
    throw new Error('START_FAILED');
  }

  async function runProgress(token) {
    const { res, data } = await postIntakeJson(
      intakeApiPath('progress'),
      buildProgressPayload(token, { audience: /** @type {'residential'|'commercial'} */ (state.audience) }),
    );
    if (res.ok && data && typeof data === 'object' && data.ok === true) return;
    const handled = handleIntakeError(res, data, 'progress');
    if (handled === 'handled') return;
    throw new Error('PROGRESS_FAILED');
  }

  async function runComplete(token) {
    const audience = /** @type {'residential'|'commercial'} */ (state.audience);
    const description = (state.description || '').trim();
    const { res, data } = await postIntakeJson(
      intakeApiPath('complete'),
      buildCompletePayload(token, audience, description),
    );
    if (res.ok && data && typeof data === 'object' && data.ok === true) {
      completed = true;
      return;
    }
    const handled = handleIntakeError(res, data, 'complete');
    if (handled === 'handled') return;
    throw new Error('COMPLETE_FAILED');
  }

  async function chooseAudience(val) {
    if (submitting) return;
    state.audience = val === 'commercial' ? 'commercial' : 'residential';
    host.querySelectorAll('[data-audience]').forEach((o) => {
      o.setAttribute('aria-checked', String(o.getAttribute('data-audience') === state.audience));
    });
    const token = getStoredSessionToken();
    if (!token) {
      setInlineError(sessionExpiredMessage());
      return;
    }
    submitting = true;
    nextBtn.disabled = true;
    clearInlineError();
    try {
      await runProgress(token);
      if (FLOW_STEPS[idx] === 'thank') return;
      idx = FLOW_STEPS.indexOf('description');
      render();
    } catch {
      setInlineError('Could not save your choice. Please try again.');
    } finally {
      submitting = false;
      nextBtn.disabled = false;
    }
  }

  async function handleNext() {
    const step = FLOW_STEPS[idx];
    const msg = validate(step);
    if (msg) {
      hint.textContent = msg;
      return;
    }
    if (step === 'thank') return;

    submitting = true;
    nextBtn.disabled = true;
    clearInlineError();

    try {
      if (step === 'contact') {
        nextBtn.textContent = 'Sending...';
        const started = await runStart();
        if (started == null) return;
        idx += 1;
        render();
      } else if (step === 'audience') {
        if (!state.audience) {
          hint.textContent = 'Please choose Residential or Commercial.';
          return;
        }
        await chooseAudience(state.audience);
      } else if (step === 'description') {
        if (completed) {
          idx = FLOW_STEPS.indexOf('thank');
          render();
          return;
        }
        const token = getStoredSessionToken();
        if (!token) {
          setInlineError(sessionExpiredMessage());
          return;
        }
        nextBtn.textContent = 'Submitting...';
        await runComplete(token);
        if (completed) {
          idx = FLOW_STEPS.indexOf('thank');
          render();
        }
      }
    } catch (err) {
      if (!(err instanceof Error && err.message === 'START_FAILED')) {
        setInlineError(err instanceof Error ? err.message : 'Unable to send. Please check your connection and try again.');
      }
      if (step === 'contact' && err instanceof Error && err.message !== 'START_FAILED') resetTurnstile();
    } finally {
      submitting = false;
      nextBtn.disabled = false;
      const cur = FLOW_STEPS[idx];
      nextBtn.textContent = cur === 'description' ? 'Submit' : 'Continue';
    }
  }

  function updateProgress() {
    const step = FLOW_STEPS[idx];
    const total = 3;
    const displayPct = step === 'thank' ? 100 : Math.round((idx / total) * 100);
    root.querySelector('#ns-pstep').textContent =
      step === 'thank' ? 'All Steps Complete' : `Step ${idx + 1} of ${total}`;
    root.querySelector('#ns-ppct').textContent = `${displayPct}% Complete`;
    root.querySelector('#ns-fill').style.width = `${displayPct}%`;
  }

  function render() {
    const key = FLOW_STEPS[idx];
    hint.textContent = '';
    clearInlineError();
    host.innerHTML = `<div class="ns-step" id="step-${key}">${RENDER[key]()}</div>`;
    BIND[key]?.();
    const last = key === 'thank';
    root.querySelector('#ns-nav').style.display = last ? 'none' : 'flex';
    backBtn.style.visibility = idx === 0 || last ? 'hidden' : 'visible';
    nextBtn.textContent = key === 'description' ? 'Submit' : 'Continue';
    nextBtn.style.display = key === 'audience' ? 'none' : '';
    updateProgress();
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
    requestAnimationFrame(focusStepHeading);
  }

  backBtn.addEventListener('click', () => {
    if (idx > 0 && FLOW_STEPS[idx] !== 'thank') {
      idx -= 1;
      render();
    }
  });

  nextBtn.addEventListener('click', () => {
    handleNext();
  });

  render();
}

const rootEl = document.getElementById('networks-start-root');
if (rootEl) init(rootEl);