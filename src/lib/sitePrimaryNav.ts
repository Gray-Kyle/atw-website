/**
 * Top-level public navigation for ATW.Net (two-product focus + Platform / Resources).
 */

import type { DesignPreviewNavLink, DesignPreviewNavProduct } from '../data/designPreviewB';
import { ORBIT_ONE_LINER } from '../data/orbit';
import { PRODUCT_MARKS } from '../data/productMarks';
import type { MarketingLink } from './marketingNav';

export const SITE_NAV_NETWORKS = {
  title: 'Networks & Security',
  href: '/networks/',
} as const;

export const SITE_NAV_WORKFORCE = {
  title: 'Workforce',
  href: '/workforce/',
} as const;

/** Platform dropdown (formerly Products mega-menu on Option B). */
export const SITE_NAV_PLATFORM: DesignPreviewNavProduct[] = [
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
    id: 'it-services',
    title: 'IT Services',
    href: '/it-services/',
    summary: 'Planning, integration, and hands-on IT delivery.',
  },
  {
    id: 'services',
    title: 'Services',
    href: '/services/',
    summary: 'Implementation, custom ERP on One, and partner delivery.',
  },
];

export const SITE_NAV_RESOURCES: DesignPreviewNavLink[] = [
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
  { title: 'Docs', href: '/docs/', summary: 'Guides and product documentation.' },
  { title: 'Blog', href: '/blog/', summary: 'Product and company updates.' },
  { title: 'Systems', href: '/systems/', summary: 'Catalog of ATW systems and apps.' },
  { title: 'Support', href: '/support/', summary: 'Get help from ATW.Net staff.' },
  { title: 'Contact', href: '/contact/', summary: 'Reach the ATW team.' },
];

export const SITE_NAV_PLATFORM_LINKS: MarketingLink[] = SITE_NAV_PLATFORM.map((item) => ({
  title: item.title,
  href: item.href,
  description: item.summary,
}));

export const SITE_NAV_RESOURCES_LINKS: MarketingLink[] = SITE_NAV_RESOURCES.map((item) => ({
  title: item.title,
  href: item.href,
  description: item.summary || '',
}));

/** Platform clients can grow into after Networks & Security or Workforce. */
export const SITE_EXPAND_PLATFORM = [
  {
    id: 'one',
    title: 'ATW One',
    href: '/one/',
    summary: 'ERP and CRM for customers, sales, finance, and operations on shared Credits.',
    wordmark: PRODUCT_MARKS.one.wordmark,
    icon: PRODUCT_MARKS.one.icon,
  },
  {
    id: 'orbit',
    title: 'ATW Orbit',
    href: '/orbit/',
    summary: ORBIT_ONE_LINER,
    wordmark: PRODUCT_MARKS.orbit.wordmark,
    icon: PRODUCT_MARKS.orbit.icon,
  },
  {
    id: 'hub',
    title: 'ATW Hub',
    href: '/hub/',
    summary: 'One inbox tied to Orbit, Google Workspace, Microsoft Teams, and Outlook.',
    wordmark: PRODUCT_MARKS.hub.wordmark,
    icon: PRODUCT_MARKS.hub.icon,
  },
  {
    id: 'ai',
    title: 'ATW AI',
    href: '/ai/',
    summary: 'Platform AI across One, Orbit, and Workforce on your Credits pool.',
    wordmark: PRODUCT_MARKS.ai.wordmark,
    icon: PRODUCT_MARKS.ai.icon,
  },
] as const;

export const NETWORKS_CONNECTED_IT: { title: string; href: string; description: string }[] = [
  { title: 'IT Services', href: '/it-services/', description: 'Consulting and hands-on IT delivery.' },
  {
    title: 'Implementation & Custom Services',
    href: '/services/',
    description: 'Custom ERP on One and partner implementations.',
  },
  {
    title: 'ATW Directory & SSO',
    href: '/systems/directory/',
    description: 'Who signs in and which systems they can open.',
  },
  {
    title: 'Compliance Solutions',
    href: '/solutions/compliance/',
    description: 'Programs and tooling aligned to your compliance goals.',
  },
  {
    title: 'Industries',
    href: '/industries/',
    description: 'Construction, manufacturing, retail, transportation, and more.',
  },
];

export const NETWORKS_CONNECTED_GROW: { title: string; href: string; description: string }[] = [
  {
    title: 'ATW Workforce',
    href: '/workforce/',
    description: 'Named AI agent seats beside One on shared Credits.',
  },
  { title: 'ATW One ERP & CRM', href: '/one/', description: 'The business suite on one organization.' },
  { title: 'ATW Orbit', href: '/orbit/', description: ORBIT_ONE_LINER },
  {
    title: 'ATW Hub',
    href: '/hub/',
    description: 'Unified inbox and workspace across mail providers.',
  },
];