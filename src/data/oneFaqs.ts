import {
  ERP_CREDITS_MODEL_NOTE,
  ERP_INCLUDED_CREDITS_BY_PLAN,
  ERP_TRIAL_INCLUDED,
  ERP_TRIAL_LABEL,
} from './erpOfferHome';

/** Visible FAQ + FAQPage JSON-LD for /one (no dollar amounts so schema stays safe sitewide). */
export const ONE_FAQS = [
  {
    q: 'What is ATW One?',
    a: 'ATW One is an ERP/CRM workspace that connects customers, sales, finance, operations, HR, and marketing in one system. Hosting plus a unified Credits pool covers usage, with unlimited named seats.',
  },
  {
    q: 'What are Credits?',
    a: `Credits are the shared usage pool for your organization. ${ERP_CREDITS_MODEL_NOTE}`,
  },
  {
    q: 'What is included in the free trial?',
    a: `A ${ERP_TRIAL_LABEL} with ${ERP_INCLUDED_CREDITS_BY_PLAN.trial.toLocaleString('en-US')} Credits and no credit card required. The trial includes ${ERP_TRIAL_INCLUDED.join(', ')}. Unlimited named seats. One trial per organization domain.`,
  },
  {
    q: 'Is email included with ATW One?',
    a: 'Yes. Mail is an ATW Orbit app that ships with the ATW ERP plan. You can add mailboxes for any user; hosted inboxes draw from the organization Credits pool. Mail and Orbit mailboxes are not part of the trial.',
  },
  {
    q: 'How does ATW Workforce relate to One?',
    a: 'ATW Workforce is a first-class ATW system beside One, Directory, and ATW AI (not a CRM or Finance submodule inside One). You hire autonomous AI agents that run real work for your team, and they share the same organization Credits pool. Workforce is live today and included in the 14-Day Free Trial.',
  },
  {
    q: 'Who builds and supports ATW One?',
    a: 'ATW.Net staff build and operate ATW One. Implementation and support stay with the same team instead of third-party resellers.',
  },
] as const;
