import {
  NETWORKS_START_CONFIG,
  buildContactPayload,
  needTitle,
  planSummaryLabel,
} from './networks-start-shared.mjs';

const ALL_STEPS = ['contact', 'audience', 'needs', 'property', 'equipment', 'plan', 'term', 'confirm'];

const ICONS = {
  wifi: '<path d="M2 8.5a15 15 0 0 1 20 0"/><path d="M5 12a10 10 0 0 1 14 0"/><path d="M8.5 15.5a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>',
  cam: '<path d="M3 8l13-3 1.5 5.5L4.5 13.5z"/><path d="M6 13.5V19"/><path d="M17.5 8.5L21 7v6l-3.5-1.5"/>',
  shield: '<path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/>',
  bulb: '<path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5.9 1.2 1 2.1h5c.1-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  door: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><circle cx="15" cy="12" r="1.2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  biz: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  flame: '<path d="M12 3c1 3 4 4.5 4 8.5a4 4 0 0 1-8 0c0-1.5.5-2.5 1.5-3.5.2 1.2.8 2 1.5 2.3C10.5 8 11 5.5 12 3z"/>',
  air: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h7"/>',
  cable:
    '<rect x="3" y="4" width="18" height="5" rx="1"/><rect x="3" y="10" width="18" height="5" rx="1"/><rect x="3" y="16" width="18" height="5" rx="1"/><path d="M6.5 6.5h.01M6.5 12.5h.01M6.5 18.5h.01"/>',
  cart: '<circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/><path d="M3 4h2l2.5 11h11l2-8H6"/>',
  lease: '<path d="M4 7h16v12H4z"/><path d="M8 7V5h8v2"/><path d="M4 12h16"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7"/><path d="M12 17h.01"/>',
  wrench:
    '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
};

function steps(state) {
  return ALL_STEPS.filter((k) => k !== 'plan' || state.audience !== 'business');
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

function icon(n) {
  return `<span class="ns-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg></span>`;
}

function plansCfg() {
  return NETWORKS_START_CONFIG.plans;
}

function init(root) {
  if (document.documentElement.dataset.designPreview === 'true' || document.body?.dataset?.designPreview === 'true') {
    root.innerHTML =
      '<div class="ns-card ns-flow" role="status"><p class="font-semibold">Intake form disabled on design preview</p><p class="ns-sub">This sandbox does not submit leads. Use <a href="https://atw.net/networks/start/">atw.net</a> when published.</p></div>';
    return;
  }

  const turnstileSiteKey = root.dataset.turnstileSiteKey || NETWORKS_START_CONFIG.turnstileSiteKeyDefault;
  let formStartTime = Date.now();
  let lastSubmissionTime = 0;
  let turnstileToken = '';
  let turnstileWidgetId = null;
  let submitting = false;

  /** @type {import('./networks-start-shared.mjs').NetworksStartState} */
  let state = {
    audience: null,
    needs: [],
    property: {},
    equipment: null,
    plan: null,
    term: null,
    contact: {},
    consent: false,
    sms: false,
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

  function planLabel() {
    return planSummaryLabel(state);
  }

  function leaseText() {
    return state.audience === 'business'
      ? 'Customers who lease equipment must stay on a monitoring plan.'
      : 'Customers who lease equipment must stay on one of these plans.';
  }

  function leaseNote() {
    return state.equipment === 'Lease' ? `<div class="ns-note" id="ns-leaseMsg">${leaseText()}</div>` : '';
  }

  function offerBlock() {
    if (state.audience !== 'residential') return '';
    const PL = plansCfg();
    let h =
      '<div class="ns-offer" id="ns-offer"><div class="ns-k">Residential Offers</div><div class="ns-h">Two Home Monitoring Plans for <span>Your First Year</span></div><div class="ns-planlist">';
    ['self', 'atw'].forEach((k) => {
      const p = PL[k];
      const first = k === 'self' ? p.firstYear : p.firstYearLabel;
      h += `<div class="ns-planmini"><b>${p.name}</b>: <span class="ns-pp">${first}</span><div>${p.thenLabel}. ${p.desc}</div></div>`;
    });
    h +=
      '</div><p>Available when you buy or lease a new system with professional installation for your home.</p>';
    if (state.plan) h += `<p><b style="color:#fff;">Your Choice:</b> ${esc(planLabel())}</p>`;
    return `${h}</div>`;
  }

  function opt(group, val, t, d, ico, on, multi) {
    return `<button type="button" class="ns-opt${multi ? ' multi' : ''}" ${
      multi ? `aria-pressed="${on}"` : `role="radio" aria-checked="${on}"`
    } data-group="${group}" data-val="${val}">${icon(ico)}<span><span class="ns-t">${t}</span><span class="ns-d">${d}</span></span><span class="ns-tick" aria-hidden="true"></span></button>`;
  }

  function segField(key, label, choices, val) {
    let h = `<div class="ns-field"><span class="ns-lbl">${label}</span><div class="ns-seg" data-seg="${key}">`;
    choices.forEach((c) => {
      h += `<button type="button" aria-pressed="${val === c}" data-val="${esc(c)}">${c}</button>`;
    });
    return `${h}</div></div>`;
  }

  const RENDER = {
    audience() {
      return `<h2 id="ns-step-title">Who Are We Helping?</h2><p class="ns-sub">${
        state.contact.first ? `Thanks, ${esc(state.contact.first)}. ` : ''
      }Choose one. You can change it later.</p><div class="ns-opts two ns-big" role="radiogroup" aria-label="Business or Residential">${opt(
        'audience',
        'residential',
        'Residential',
        'Wi-Fi, smart home, smart security, and monitoring for your home',
        'home',
        state.audience === 'residential',
        false,
      )}${opt(
        'audience',
        'business',
        'Business',
        'Networks, security, and managed IT for your business',
        'biz',
        state.audience === 'business',
        false,
      )}</div>${offerBlock()}`;
    },
    needs() {
      const list =
        state.audience === 'business'
          ? NETWORKS_START_CONFIG.businessNeeds
          : NETWORKS_START_CONFIG.residentialNeeds;
      let h = `<h2 id="ns-step-title">What Are You Looking For?</h2><p class="ns-sub">Pick everything that applies${
        state.audience === 'business' ? ' for your business' : ' for your home'
      }.</p><div class="ns-opts grid" role="group" aria-label="Areas of interest">`;
      list.forEach((n) => {
        h += opt('needs', n.id, n.title, n.desc, n.icon, state.needs.indexOf(n.id) >= 0, true);
      });
      return `${h}</div>`;
    },
    property() {
      const p = state.property;
      const a = state.audience;
      let h = `<h2 id="ns-step-title">${a === 'business' ? 'Tell Us About Your Business' : 'Tell Us About Your Home'}</h2><p class="ns-sub">A few basics help us plan your assessment.</p>`;
      if (a === 'residential') {
        h += segField('ptype', 'Home Type', ['Single-Family Home', 'Townhome', 'Condo or Apartment', 'Other'], p.ptype);
        h += segField(
          'size',
          'Approximate Size',
          ['Under 1,500 sq ft', '1,500 to 2,500 sq ft', '2,500 to 4,000 sq ft', 'Over 4,000 sq ft', 'Not Sure'],
          p.size,
        );
        h += segField('floors', 'Floors', ['1', '2', '3 or More'], p.floors);
      } else {
        h += `<div class="ns-field"><label for="bizname">Business Name</label><input type="text" id="bizname" autocomplete="organization" value="${esc(p.bizname)}"></div>`;
        h += segField('ptype', 'Business Type', ['Office', 'Retail', 'Restaurant', 'Warehouse or Industrial', 'Other'], p.ptype);
        h += segField('sites', 'Number of Locations', ['1', '2 to 5', '6 or More'], p.sites);
        h += segField(
          'size',
          'Approximate Size',
          ['Under 2,500 sq ft', '2,500 to 10,000 sq ft', 'Over 10,000 sq ft', 'Not Sure'],
          p.size,
        );
      }
      h += `<div class="ns-row2"><div class="ns-field"><label for="city">City</label><input type="text" id="city" autocomplete="address-level2" value="${esc(p.city)}"></div><div class="ns-field" id="zipField"><label for="zip">ZIP Code</label><input type="text" id="zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" value="${esc(p.zip)}"><div class="ns-err">Please enter a 5 digit ZIP code.</div></div></div>`;
      return h;
    },
    equipment() {
      let h =
        '<h2 id="ns-step-title">Buy or Lease Your Equipment?</h2><p class="ns-sub">Choose what works best for you. We can talk through both during your assessment.</p><div class="ns-opts" role="radiogroup" aria-label="Buy or lease">';
      h += opt('equipment', 'Buy', 'Buy', 'Own your equipment outright', 'cart', state.equipment === 'Buy', false);
      h += opt('equipment', 'Lease', 'Lease', 'Spread equipment costs over time', 'lease', state.equipment === 'Lease', false);
      h += opt(
        'equipment',
        'Not Sure Yet',
        'Not Sure Yet',
        'Help me decide during the assessment',
        'help',
        state.equipment === 'Not Sure Yet',
        false,
      );
      h += `</div><div id="ns-leaseNote">${leaseNote()}</div>`;
      return h;
    },
    plan() {
      const PL = plansCfg();
      const lease = state.equipment === 'Lease';
      let h =
        '<h2 id="ns-step-title">Choose Your Home Monitoring Plan</h2><p class="ns-sub">Both plans are available when you buy or lease a new system with professional installation for your home.</p><div class="ns-opts" role="radiogroup" aria-label="Home monitoring plan">';
      ['self', 'atw'].forEach((k) => {
        const p = PL[k];
        const first = k === 'self' ? p.firstYear : p.firstYearLabel;
        h += `<button type="button" class="ns-opt" role="radio" aria-checked="${state.plan === k}" data-group="plan" data-val="${k}">${icon(
          'bell',
        )}<span><span class="ns-t">${p.name}</span><span class="ns-planprice">${first}</span><span class="ns-planthen">${p.thenLabel}</span><span class="ns-d">${p.desc}</span></span><span class="ns-tick" aria-hidden="true"></span></button>`;
      });
      if (!lease) {
        h += opt('plan', 'unsure', 'Not Sure Yet', 'Help me decide during the assessment', 'help', state.plan === 'unsure', false);
      }
      h += '</div>';
      if (lease) {
        h += `<div class="ns-note" id="ns-leaseMsg">${leaseText()}</div>`;
      }
      return h;
    },
    term() {
      const ver = NETWORKS_START_CONFIG.smsConsentVersion;
      let h =
        '<h2 id="ns-step-title">Choose Your Program Term</h2><p class="ns-sub">Program terms are 1, 3, or 5 years.</p><div class="ns-terms" role="radiogroup" aria-label="Program term">';
      ['1', '3', '5'].forEach((y) => {
        h += `<button type="button" class="ns-term" role="radio" data-term="${y}" aria-checked="${state.term === y}"><span class="ns-n">${y}</span><span class="ns-u">${
          y === '1' ? 'Year' : 'Years'
        }</span></button>`;
      });
      h += `</div>${offerBlock()}${state.equipment === 'Lease' ? leaseNote() : ''}`;
      h += '<div id="ns-turnstile" class="ns-turnstile" aria-label="Verification"></div>';
      h += `<p class="ns-sub" style="margin-top:10px;font-size:12.5px;">By submitting, you confirm your choices above. SMS opt-in follows the optional box from step 1 (version ${ver}).</p>`;
      return h;
    },
    contact() {
      const c = state.contact;
      const ver = NETWORKS_START_CONFIG.smsConsentVersion;
      function f(id, label, type, ac, extra) {
        return `<div class="ns-field" id="f-${id}"><label for="${id}">${label}</label><input type="${type}" id="${id}" autocomplete="${ac}" value="${esc(
          c[id],
        )}"${extra || ''}><div class="ns-err"></div></div>`;
      }
      let h =
        '<h2 id="ns-step-title">Welcome! Let&#8217;s Start With Your Details</h2><p class="ns-sub">Tell us how to reach you, and we will follow up to schedule your assessment.</p>';
      h += `<div class="ns-row2 names">${f('first', 'First Name', 'text', 'given-name')}${f('last', 'Last Name', 'text', 'family-name')}</div>`;
      h += f('email', 'Email', 'email', 'email');
      h += f('phone', 'Phone', 'tel', 'tel');
      h += `<label class="ns-check"><input type="checkbox" id="consent"${state.consent ? ' checked' : ''}><span>I agree that ATW Networks &amp; Security may contact me about this request.</span></label>`;
      h += `<div class="ns-smsbox"><label class="ns-check"><input type="checkbox" id="sms"${state.sms ? ' checked' : ''}><span><span class="ns-optag" style="margin:0 6px 0 0;">Optional</span>I agree to receive SMS messages from ATW about marketing and customer care (mixed campaign), up to 4 messages per week, via Twilio. Message and data rates may apply. Reply STOP to opt out. See <a href="/sms-terms/" target="_blank" rel="noopener noreferrer">SMS Terms</a> (version ${ver}) and <a href="/privacy-policy/" target="_blank" rel="noopener noreferrer">Privacy Policy</a>.</span></label><div class="ns-err" id="smsErr" style="color:#b91c1c;font-size:12.5px;margin-top:4px;display:none;"></div></div>`;
      return h;
    },
    confirm() {
      const rows = summaryRows();
      let h = `<div class="ns-done"><div class="ns-circ" aria-hidden="true">&#10003;</div><h2 id="ns-step-title">Thanks${
        state.contact.first ? `, ${esc(state.contact.first)}` : ''
      }! Your Request Was Received</h2><p>We will follow up to schedule your ${
        state.audience === 'business' ? 'site' : 'home'
      } assessment.</p></div>`;
      h += '<div class="ns-review"><dl class="ns-sum">';
      rows.forEach((r) => {
        h += `<dt>${r[0]}</dt><dd>${r[1]}</dd>`;
      });
      h += `<dt>Email</dt><dd>${esc(state.contact.email)}</dd><dt>Phone</dt><dd>${esc(state.contact.phone)}</dd>`;
      h += `<dt>SMS Updates</dt><dd>${state.sms ? 'Opted in' : 'Not opted in'}</dd>`;
      h += `</dl></div>${offerBlock()}${state.equipment === 'Lease' ? leaseNote() : ''}`;
      h +=
        '<div class="ns-nav"><button type="button" class="ns-btn ghost" id="ns-editBtn">Back</button><button type="button" class="ns-btn primary" id="ns-restartBtn">Start Over</button></div>';
      return h;
    },
  };

  function bindOpts(group, multi) {
    host.querySelectorAll(`.ns-opt[data-group="${group}"]`).forEach((b) => {
      b.addEventListener('click', () => {
        const v = b.getAttribute('data-val');
        if (multi) {
          const i = state.needs.indexOf(v);
          if (i >= 0) state.needs.splice(i, 1);
          else state.needs.push(v);
          b.setAttribute('aria-pressed', String(i < 0));
        } else {
          if (group === 'audience' && state.audience && state.audience !== v) {
            state.needs = [];
            state.property = {};
            state.plan = null;
          }
          state[group] = v;
          host.querySelectorAll(`.ns-opt[data-group="${group}"]`).forEach((o) => {
            o.setAttribute('aria-checked', String(o === b));
          });
          if (group === 'audience') {
            const old = document.getElementById('ns-offer');
            const tmp = document.createElement('div');
            tmp.innerHTML = offerBlock();
            if (old) old.replaceWith(tmp.firstChild);
            else if (tmp.firstChild) b.parentNode.after(tmp.firstChild);
          }
          if (group === 'equipment') {
            const note = document.getElementById('ns-leaseNote');
            if (note) note.innerHTML = leaseNote();
            if (v === 'Lease' && state.plan === 'unsure') state.plan = null;
          }
        }
        hint.textContent = '';
        updateSummary();
      });
    });
  }

  function bindSegs() {
    host.querySelectorAll('.ns-seg').forEach((g) => {
      g.querySelectorAll('button').forEach((b) => {
        b.addEventListener('click', () => {
          const key = g.getAttribute('data-seg');
          state.property[key] = b.getAttribute('data-val');
          g.querySelectorAll('button').forEach((o) => {
            o.setAttribute('aria-pressed', String(o === b));
          });
          updateSummary();
        });
      });
    });
  }

  function bindInputs(ids, target) {
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', () => {
        target[id] = el.value;
        const f = el.closest('.ns-field');
        if (f) f.classList.remove('bad');
        updateSummary();
      });
    });
  }

  const BIND = {
    audience: () => bindOpts('audience', false),
    needs: () => bindOpts('needs', true),
    property: () => {
      bindSegs();
      bindInputs(['bizname', 'city', 'zip'], state.property);
    },
    equipment: () => bindOpts('equipment', false),
    plan: () => bindOpts('plan', false),
    term: () => {
      host.querySelectorAll('.ns-term').forEach((b) => {
        b.addEventListener('click', () => {
          state.term = b.getAttribute('data-term');
          host.querySelectorAll('.ns-term').forEach((o) => {
            o.setAttribute('aria-checked', String(o === b));
          });
          hint.textContent = '';
          updateSummary();
        });
      });
      loadTurnstile();
    },
    contact: () => {
      bindInputs(['first', 'last', 'email', 'phone'], state.contact);
      document.getElementById('consent').addEventListener('change', (e) => {
        state.consent = e.target.checked;
      });
      document.getElementById('sms').addEventListener('change', (e) => {
        state.sms = e.target.checked;
        document.getElementById('smsErr').style.display = 'none';
        updateSummary();
      });
    },
    confirm: () => {
      document.getElementById('ns-editBtn').addEventListener('click', () => {
        idx = steps(state).indexOf('term');
        render();
      });
      document.getElementById('ns-restartBtn').addEventListener('click', () => {
        state = {
          audience: null,
          needs: [],
          property: {},
          equipment: null,
          plan: null,
          term: null,
          contact: {},
          consent: false,
          sms: false,
        };
        idx = 0;
        formStartTime = Date.now();
        turnstileToken = '';
        resetTurnstile();
        render();
      });
    },
  };

  function validate() {
    const key = steps(state)[idx];
    if (key === 'audience' && !state.audience) return 'Please choose Business or Residential.';
    if (key === 'needs' && !state.needs.length) return 'Please pick at least one option.';
    if (key === 'property') {
      const z = (state.property.zip || '').trim();
      if (z && !/^\d{5}$/.test(z)) {
        document.getElementById('zipField')?.classList.add('bad');
        return 'Please check your ZIP code.';
      }
    }
    if (key === 'equipment' && !state.equipment) return 'Please choose Buy, Lease, or Not Sure Yet.';
    if (key === 'plan') {
      if (state.equipment === 'Lease' && state.plan !== 'self' && state.plan !== 'atw') {
        return 'Please choose Self-Monitoring or 24/7 ATW Monitoring. A plan is required when you lease equipment.';
      }
      if (!state.plan) return 'Please choose a plan, or Not Sure Yet.';
    }
    if (key === 'term' && !state.term) return 'Please choose a program term.';
    if (key === 'contact') {
      const c = state.contact;
      const bad = [];
      function mark(id, msg) {
        const f = document.getElementById(`f-${id}`);
        f.classList.add('bad');
        f.querySelector('.ns-err').textContent = msg;
        bad.push(id);
      }
      if (!(c.first || '').trim()) mark('first', 'Please enter your first name.');
      if (!(c.last || '').trim()) mark('last', 'Please enter your last name.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((c.email || '').trim())) mark('email', 'Please enter a valid email.');
      if ((c.phone || '').replace(/\D/g, '').length < 10) mark('phone', 'Please enter a 10 digit phone number.');
      if (bad.length) return 'Please complete the highlighted fields.';
      if (!state.consent) return 'Please agree to be contacted so we can follow up.';
      if (state.sms && (c.phone || '').replace(/\D/g, '').length < 10) {
        const er = document.getElementById('smsErr');
        er.textContent = 'Enter a mobile number to opt in to SMS, or uncheck this box.';
        er.style.display = 'block';
        return 'Please check your phone number.';
      }
    }
    return '';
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

  async function submitIntake() {
    const now = Date.now();
    if (now - formStartTime < NETWORKS_START_CONFIG.minFillMs) {
      hint.textContent = 'Please take a moment to complete the form.';
      return;
    }
    if (lastSubmissionTime > 0 && now - lastSubmissionTime < NETWORKS_START_CONFIG.minResubmitMs) {
      hint.textContent = 'Please wait 30 seconds before submitting again.';
      return;
    }
    if (!turnstileToken) {
      hint.textContent = 'Please complete the verification.';
      return;
    }
    submitting = true;
    nextBtn.disabled = true;
    nextBtn.textContent = 'Submitting...';
    submitErr.classList.remove('visible');
    submitErr.textContent = '';
    lastSubmissionTime = now;

    const body = buildContactPayload(state, {
      turnstileToken,
      pageUrl: window.location.href,
      searchParams: new URLSearchParams(window.location.search),
    });

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message =
          res.status === 429
            ? 'Too many submissions. Please try again later.'
            : data.error || 'Something went wrong. Please try again.';
        submitErr.textContent = message;
        submitErr.classList.add('visible');
        hint.textContent = message;
        resetTurnstile();
        return;
      }
      idx = steps(state).indexOf('confirm');
      render();
    } catch {
      const message = 'Unable to send. Please check your connection and try again.';
      submitErr.textContent = message;
      submitErr.classList.add('visible');
      hint.textContent = message;
      resetTurnstile();
    } finally {
      submitting = false;
      nextBtn.disabled = false;
      nextBtn.textContent = 'Submit';
    }
  }

  function updateProgress() {
    const list = steps(state);
    const total = list.length - 1;
    const done = Math.min(idx, total);
    const pct = Math.round((done / total) * 100);
    root.querySelector('#ns-pstep').textContent =
      idx < total ? `Step ${idx + 1} of ${total}` : 'All Steps Complete';
    root.querySelector('#ns-ppct').textContent = `${pct}% Complete`;
    root.querySelector('#ns-fill').style.width = `${pct}%`;
    const dots = root.querySelector('#ns-dots');
    dots.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const s = document.createElement('span');
      s.className = i < idx ? 'done' : i === idx ? 'now' : '';
      dots.appendChild(s);
    }
  }

  function summaryRows() {
    const p = state.property;
    const rows = [];
    const c = state.contact;
    const nm = `${c.first || ''} ${c.last || ''}`.trim();
    rows.push(['Contact', nm ? esc(nm) : '<span class="todo">Not yet</span>']);
    rows.push([
      'For',
      state.audience
        ? state.audience === 'business'
          ? 'Business'
          : 'Residential'
        : '<span class="todo">Not yet</span>',
    ]);
    rows.push([
      'Interested In',
      state.needs.length
        ? esc(state.needs.map((id) => needTitle(state.audience || 'residential', id)).join(', '))
        : '<span class="todo">Not yet</span>',
    ]);
    const bits = [];
    if (state.audience === 'business' && p.bizname) bits.push(p.bizname);
    if (p.ptype) bits.push(p.ptype);
    if (p.sites) bits.push(`${p.sites}${p.sites === '1' ? ' location' : ' locations'}`);
    if (p.size) bits.push(p.size);
    if (p.floors) bits.push(`${p.floors}${p.floors === '1' ? ' floor' : ' floors'}`);
    const loc = [p.city, p.zip].filter(Boolean).join(' ');
    if (loc) bits.push(loc);
    rows.push(['Property', bits.length ? esc(bits.join(', ')) : '<span class="todo">Not yet</span>']);
    rows.push(['Equipment', state.equipment ? esc(state.equipment) : '<span class="todo">Not yet</span>']);
    if (state.audience === 'residential') {
      rows.push(['Monitoring Plan', state.plan ? esc(planLabel()) : '<span class="todo">Not yet</span>']);
    }
    rows.push([
      'Program Term',
      state.term ? `${state.term}${state.term === '1' ? ' Year' : ' Years'}` : '<span class="todo">Not yet</span>',
    ]);
    return rows;
  }

  function updateSummary() {
    const rows = summaryRows();
    root.querySelector('#ns-sumList').innerHTML = rows.map((r) => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
    const o = root.querySelector('#ns-sumOffer');
    const extra =
      state.equipment === 'Lease' ? `<div style="margin-top:6px;color:#6b3d06;">${leaseText()}</div>` : '';
    if (state.audience === 'residential') {
      const PL = plansCfg();
      const pl =
        state.plan === 'self'
          ? `Self-Monitoring: <b>free</b> for your first year, then <b>$${PL.self.thenPrice.toFixed(2)} a month</b>.`
          : state.plan === 'atw'
            ? `24/7 ATW Monitoring: <b>$${PL.atw.firstYearPrice.toFixed(2)} a month</b> for your first year, then <b>$${PL.atw.thenPrice.toFixed(2)} a month</b>.`
            : `Self-Monitoring: <b>free</b> for your first year, then $${PL.self.thenPrice.toFixed(2)} a month. 24/7 ATW Monitoring: <b>$${PL.atw.firstYearPrice.toFixed(2)} a month</b> for your first year, then $${PL.atw.thenPrice.toFixed(2)} a month.`;
      o.innerHTML = pl + extra;
    } else if (state.audience === 'business') {
      o.innerHTML = `We will review your needs during your site assessment.${extra}`;
    } else {
      o.innerHTML = 'Choose Business or Residential to see plan details.';
    }
    const m = [];
    if ((state.contact.first || '').trim()) m.push(state.contact.first.trim());
    if (state.audience) m.push(state.audience === 'business' ? 'Business' : 'Residential');
    if (state.needs.length) m.push(`${state.needs.length} selected`);
    if (state.equipment) m.push(state.equipment);
    if (state.term) m.push(`${state.term}${state.term === '1' ? ' year' : ' years'}`);
    root.querySelector('#ns-miniSum').textContent = m.length ? m.join(' | ') : 'Nothing selected yet';
  }

  function render() {
    const key = steps(state)[idx];
    hint.textContent = '';
    submitErr?.classList.remove('visible');
    host.innerHTML = `<div class="ns-step" id="step-${key}">${RENDER[key]()}</div>`;
    BIND[key]?.();
    const last = key === 'confirm';
    root.querySelector('#ns-nav').style.display = last ? 'none' : 'flex';
    backBtn.style.visibility = idx === 0 ? 'hidden' : 'visible';
    nextBtn.textContent = key === 'term' ? 'Submit' : 'Continue';
    updateProgress();
    updateSummary();
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
    requestAnimationFrame(focusStepHeading);
  }

  backBtn.addEventListener('click', () => {
    if (idx > 0) {
      idx -= 1;
      render();
    }
  });

  nextBtn.addEventListener('click', () => {
    const msg = validate();
    if (msg) {
      hint.textContent = msg;
      return;
    }
    const key = steps(state)[idx];
    if (key === 'term') {
      submitIntake();
      return;
    }
    if (idx < steps(state).length - 1) {
      idx += 1;
      render();
    }
  });

  root.querySelector('#ns-sumToggle').addEventListener('click', () => {
    const s = root.querySelector('#ns-summary');
    const open = s.classList.toggle('open');
    root.querySelector('#ns-sumToggle').setAttribute('aria-expanded', String(open));
  });

  window.__networksStart = {
    setState(partial) {
      Object.assign(state, partial);
    },
    setIdx(i) {
      idx = i;
      render();
    },
    apply(partial, i) {
      Object.assign(state, partial);
      idx = i;
      render();
    },
    openSummary() {
      const s = root.querySelector('#ns-summary');
      s.classList.add('open');
      root.querySelector('#ns-sumToggle').setAttribute('aria-expanded', 'true');
    },
    setTurnstileToken(token) {
      turnstileToken = token;
    },
  };

  render();
}

const rootEl = document.getElementById('networks-start-root');
if (rootEl) init(rootEl);