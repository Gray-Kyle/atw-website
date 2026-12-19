/**
 * Option B design-preview navigation, product cards, and "What's included" facts.
 * Sourced only from existing ATW site / pricing copy. No invented claims.
 */

import { PRODUCT, livePath } from '../lib/site';
import {
  ERP_CREDITS_MODEL_NOTE,
  ERP_TRIAL_INCLUDED,
  ERP_TRIAL_NOT_INCLUDED,
} from './erpOfferHome';
import { ORBIT_ONE_LINER } from './orbit';
import { PRODUCT_MARKS } from './productMarks';

export type DesignPreviewNavProduct = {
  id: string;
  title: string;
  href: string;
  summary: string;
  /** Soft status chip; Workforce only today */
  status?: 'coming-online';
  /** True when the item is not part of the 14-day trial package */
  notInTrial?: boolean;
  /** Small system mark for Products menu */
  icon?: string;
  /** Same product wordmark used on home cards */
  wordmark?: {
    src: string;
    png?: string;
    alt: string;
    width: number;
    height: number;
  };
};

export type DesignPreviewNavLink = {
  title: string;
  href: string;
  summary?: string;
};

/** Products mega-menu: systems that truly exist on ATW.Net */
export const B_NAV_PRODUCTS: DesignPreviewNavProduct[] = [
  {
    id: 'one',
    title: 'ATW One',
    href: '/one/',
    summary: 'CRM, Finance, Marketing, HR, and Custom Apps in one workspace.',
    icon: PRODUCT_MARKS.one.icon,
    wordmark: {
      src: PRODUCT_MARKS.one.wordmark.webp,
      png: PRODUCT_MARKS.one.wordmark.png,
      alt: PRODUCT_MARKS.one.wordmark.alt,
      width: PRODUCT_MARKS.one.wordmark.width,
      height: PRODUCT_MARKS.one.wordmark.height,
    },
  },
  {
    id: 'workforce',
    title: 'ATW Workforce',
    href: '/workforce/',
    summary: 'Named AI agent seats next to One on the same Credits pool.',
    status: 'coming-online',
    icon: PRODUCT_MARKS.workforce.icon,
    wordmark: {
      src: PRODUCT_MARKS.workforce.wordmark.webp,
      png: PRODUCT_MARKS.workforce.wordmark.png,
      alt: PRODUCT_MARKS.workforce.wordmark.alt,
      width: PRODUCT_MARKS.workforce.wordmark.width,
      height: PRODUCT_MARKS.workforce.wordmark.height,
    },
  },
  {
    id: 'directory',
    title: 'Directory',
    href: '/systems/directory/',
    summary: 'Who can sign in and which systems they can open.',
    icon: PRODUCT_MARKS.directory.icon,
    wordmark: {
      src: PRODUCT_MARKS.directory.wordmark.webp,
      png: PRODUCT_MARKS.directory.wordmark.png,
      alt: PRODUCT_MARKS.directory.wordmark.alt,
      width: PRODUCT_MARKS.directory.wordmark.width,
      height: PRODUCT_MARKS.directory.wordmark.height,
    },
  },
  {
    id: 'ai',
    title: 'ATW AI',
    href: '/ai/',
    summary: 'AI across the systems you already use, drawn from organization Credits.',
    icon: PRODUCT_MARKS.ai.icon,
    wordmark: {
      src: PRODUCT_MARKS.ai.wordmark.webp,
      png: PRODUCT_MARKS.ai.wordmark.png,
      alt: PRODUCT_MARKS.ai.wordmark.alt,
      width: PRODUCT_MARKS.ai.wordmark.width,
      height: PRODUCT_MARKS.ai.wordmark.height,
    },
  },
  {
    id: 'hub',
    title: 'ATW Hub',
    href: '/hub/',
    summary:
      'One inbox and workspace that connects to ATW Orbit, Google Workspace, Microsoft Teams, and Outlook.',
    icon: PRODUCT_MARKS.hub.icon,
    wordmark: {
      src: PRODUCT_MARKS.hub.wordmark.webp,
      png: PRODUCT_MARKS.hub.wordmark.png,
      alt: PRODUCT_MARKS.hub.wordmark.alt,
      width: PRODUCT_MARKS.hub.wordmark.width,
      height: PRODUCT_MARKS.hub.wordmark.height,
    },
  },
  {
    id: 'orbit',
    title: 'ATW Orbit',
    href: '/orbit/',
    summary: ORBIT_ONE_LINER,
    icon: PRODUCT_MARKS.orbit.icon,
    wordmark: {
      src: PRODUCT_MARKS.orbit.wordmark.webp,
      png: PRODUCT_MARKS.orbit.wordmark.png,
      alt: PRODUCT_MARKS.orbit.wordmark.alt,
      width: PRODUCT_MARKS.orbit.wordmark.width,
      height: PRODUCT_MARKS.orbit.wordmark.height,
    },
  },
];

export const B_NAV_WHY: DesignPreviewNavLink[] = [
  {
    title: 'Why ATW',
    href: '/why-us/',
    summary: 'Work with the team that builds the system.',
  },
  {
    title: 'Compare',
    href: '/compare/',
    summary: 'See how ATW stacks up against other platforms.',
  },
];

/** @deprecated Use SITE_NAV_RESOURCES from sitePrimaryNav.ts */
export const B_NAV_RESOURCES: DesignPreviewNavLink[] = [
  { title: 'Docs', href: '/docs/', summary: 'Guides and product documentation.' },
  { title: 'Blog', href: '/blog/', summary: 'Product and company updates.' },
  { title: 'Systems', href: '/systems/', summary: 'Catalog of ATW systems and apps.' },
  { title: 'Support', href: '/support/', summary: 'Get help from ATW.Net staff.' },
  { title: 'Contact', href: '/contact/', summary: 'Reach the ATW team.' },
];

export type WhatsIncludedItem = {
  id: string;
  title: string;
  group: 'one' | 'platform' | 'billing';
  summary: string;
  href: string;
  status?: 'coming-online';
  notInTrial?: boolean;
};

/** GHL-style "what's included" grid using approved ATW facts only */
export const B_WHATS_INCLUDED: WhatsIncludedItem[] = [
  {
    id: 'crm',
    title: 'CRM',
    group: 'one',
    summary: 'Leads, accounts, contacts, deals, and follow-up in ATW One.',
    href: '/erp/apps/crm/',
  },
  {
    id: 'finance',
    title: 'Finance',
    group: 'one',
    summary: 'Invoices, AR, customers, vendors, and purchasing aligned with CRM.',
    href: '/erp/apps/finance/',
  },
  {
    id: 'marketing',
    title: 'Marketing',
    group: 'one',
    summary: 'Campaigns and site content you publish from ATW One.',
    href: '/one/',
  },
  {
    id: 'hr',
    title: 'HR',
    group: 'one',
    summary: 'People records inside One.',
    href: '/one/',
  },
  {
    id: 'custom-apps',
    title: 'Custom Apps',
    group: 'one',
    summary: 'Purpose-built screens and modules that extend ATW One.',
    href: '/one/',
  },
  {
    id: 'workforce',
    title: 'Workforce',
    group: 'platform',
    summary: 'Named AI agent seats beside One, Directory, and ATW AI on shared Credits.',
    href: '/workforce/',
    status: 'coming-online',
  },
  {
    id: 'directory',
    title: 'Directory',
    group: 'platform',
    summary: 'Shared identity: who can sign in and which systems they can open.',
    href: '/systems/directory/',
  },
  {
    id: 'ai',
    title: 'ATW AI',
    group: 'platform',
    summary: 'AI work drawn from the organization Credits pool.',
    href: '/ai/',
  },
  {
    id: 'hub',
    title: 'Hub',
    group: 'platform',
    summary:
      'One inbox and workspace that connects to ATW Orbit, Google Workspace, Microsoft Teams, and Outlook. Included with every plan.',
    href: '/hub/',
  },
  {
    id: 'orbit',
    title: 'ATW Orbit',
    group: 'platform',
    summary: ORBIT_ONE_LINER,
    href: '/orbit/',
  },
  {
    id: 'credits',
    title: 'Credits billing',
    group: 'billing',
    summary: ERP_CREDITS_MODEL_NOTE,
    href: '/pricing/',
  },
];

export const B_WHATS_INCLUDED_INTRO = {
  eyebrow: "What's included",
  title: "What's included with ATW",
  paragraph:
    'ATW One modules, sibling systems, and a shared Credits pool under one organization. Unlimited named seats. Plans determine capacity.',
  trialNote: `The 14-day Trial includes ${ERP_TRIAL_INCLUDED.join(', ')}. Not available during the trial: ${ERP_TRIAL_NOT_INCLUDED.join('; ')}.`,
} as const;

/** Home product cards: clear systems with approved one-liners only */
export type BProductCard = {
  id: string;
  title: string;
  href: string;
  summary: string;
  status?: 'coming-online';
  icon?: string;
  wordmark?: {
    src: string;
    png?: string;
    alt: string;
    width: number;
    height: number;
  };
  /** Icon + text label when no italic product wordmark exists */
  markWithLabel?: {
    src: string;
    png?: string;
    alt: string;
    label: string;
    width: number;
    height: number;
  };
};

export const B_PRODUCT_CARDS: BProductCard[] = [
  {
    id: 'one',
    title: 'ATW One',
    href: '/one/',
    summary: 'Run CRM, finance, and operations in one workspace on a shared Credits pool.',
    icon: PRODUCT_MARKS.one.icon,
    wordmark: {
      src: '', // filled via Astro asset in HomeView
      alt: 'ATW One logo',
      width: 200,
      height: 93,
    },
  },
  {
    id: 'workforce',
    title: 'ATW Workforce',
    href: '/workforce/',
    summary: 'Named AI agent seats beside One, drawing from the same Credits pool.',
    status: 'coming-online',
    icon: PRODUCT_MARKS.workforce.icon,
    wordmark: {
      src: PRODUCT_MARKS.workforce.wordmark.webp!,
      png: PRODUCT_MARKS.workforce.wordmark.png,
      alt: PRODUCT_MARKS.workforce.wordmark.alt,
      width: PRODUCT_MARKS.workforce.wordmark.width,
      height: PRODUCT_MARKS.workforce.wordmark.height,
    },
  },
  {
    id: 'directory',
    title: 'Directory',
    href: '/systems/directory/',
    summary: 'Control who can sign in and which systems they can open.',
    icon: PRODUCT_MARKS.directory.icon,
    wordmark: {
      src: PRODUCT_MARKS.directory.wordmark.webp!,
      png: PRODUCT_MARKS.directory.wordmark.png,
      alt: PRODUCT_MARKS.directory.wordmark.alt,
      width: PRODUCT_MARKS.directory.wordmark.width,
      height: PRODUCT_MARKS.directory.wordmark.height,
    },
  },
  {
    id: 'ai',
    title: 'ATW AI',
    href: '/ai/',
    summary: 'Use AI across the systems you already run, billed from organization Credits.',
    icon: PRODUCT_MARKS.ai.icon,
    wordmark: {
      src: PRODUCT_MARKS.ai.wordmark.webp!,
      png: PRODUCT_MARKS.ai.wordmark.png,
      alt: PRODUCT_MARKS.ai.wordmark.alt,
      width: PRODUCT_MARKS.ai.wordmark.width,
      height: PRODUCT_MARKS.ai.wordmark.height,
    },
  },
  {
    id: 'hub',
    title: 'ATW Hub',
    href: '/hub/',
    summary:
      'One inbox and workspace that connects to ATW Orbit, Google Workspace, Microsoft Teams, and Outlook.',
    icon: PRODUCT_MARKS.hub.icon,
    wordmark: {
      src: PRODUCT_MARKS.hub.wordmark.webp!,
      png: PRODUCT_MARKS.hub.wordmark.png,
      alt: PRODUCT_MARKS.hub.wordmark.alt,
      width: PRODUCT_MARKS.hub.wordmark.width,
      height: PRODUCT_MARKS.hub.wordmark.height,
    },
  },
  {
    id: 'orbit',
    title: 'ATW Orbit',
    href: '/orbit/',
    summary: ORBIT_ONE_LINER,
    icon: PRODUCT_MARKS.orbit.icon,
    wordmark: {
      src: PRODUCT_MARKS.orbit.wordmark.webp!,
      png: PRODUCT_MARKS.orbit.wordmark.png,
      alt: PRODUCT_MARKS.orbit.wordmark.alt,
      width: PRODUCT_MARKS.orbit.wordmark.width,
      height: PRODUCT_MARKS.orbit.wordmark.height,
    },
  },
];

export const B_PRIMARY_CTA = {
  label: 'Book a Call',
  href: livePath('/book'),
} as const;

export const B_SECONDARY_AUTH = {
  label: 'Sign In',
  href: `${PRODUCT.auth}/auth/signin`,
} as const;
