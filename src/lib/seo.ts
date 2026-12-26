/** Shared SEO / AEO helpers for the marketing site. */

export const SITE_ORIGIN = 'https://atw.net';
export const SITE_NAME = 'ATW.Net';
/** Organization JSON-LD logo (keep as the brand mark, not the social share art). */
export const ORGANIZATION_LOGO = `${SITE_ORIGIN}/images/logo/logo.png`;
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og/atw-default.png`;
export const DEFAULT_OG_IMAGE_ALT =
  'ATW One: CRM, Finance, Operations, and AI in One Place';
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const DEFAULT_OG_IMAGE_TYPE = 'image/png';
export const TWITTER_HANDLE = '@atwnet';

export const SOCIAL_PROFILES = [
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/company/atwnet',
  },
  {
    label: 'X',
    href: 'https://x.com/atwnet',
  },
  {
    label: 'GitHub',
    href: 'https://github.com/No-Name-Development',
  },
] as const;

export type FaqItem = {
  q: string;
  a: string;
};

const PRICING_SIGNAL =
  /\$\d|\bpricing\b|\bprice\b|\bprices\b|\/month|\bper month\b|\bper year\b|\bcost\b|\bdollar/i;

/** Drop FAQ rows that mention dollar amounts or pricing language. */
export function faqsWithoutPricing(faqs: readonly FaqItem[]): FaqItem[] {
  return faqs.filter((faq) => !PRICING_SIGNAL.test(`${faq.q} ${faq.a}`));
}

/**
 * Normalize to an absolute apex URL.
 * HTML paths use a trailing slash to match live Cloudflare 308 behavior and sitemap locs.
 * File-like paths (robots.txt, llms.txt, images) keep their extension form.
 */
export function absoluteUrl(pathOrUrl: string): string {
  let href = pathOrUrl;
  if (!href.startsWith('http://') && !href.startsWith('https://')) {
    const path = href.startsWith('/') ? href : `/${href}`;
    href = `${SITE_ORIGIN}${path}`;
  }

  try {
    const url = new URL(href);
    if (url.origin !== SITE_ORIGIN && !href.startsWith(SITE_ORIGIN)) {
      return href;
    }
    const lastSeg = url.pathname.split('/').pop() ?? '';
    const looksLikeFile = /\.[a-z0-9]{2,8}$/i.test(lastSeg);
    if (!looksLikeFile && !url.pathname.endsWith('/')) {
      url.pathname = `${url.pathname}/`;
    }
    return url.href;
  } catch {
    return href;
  }
}

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: 'ATW.Net',
    alternateName: ['ATW', 'ATW.Net'],
    url: `${SITE_ORIGIN}/`,
    logo: ORGANIZATION_LOGO,
    email: 'support@atw.net',
    telephone: '+1-330-333-2256',
    address: {
      '@type': 'PostalAddress',
      streetAddress: '13940 Cedar Rd 438',
      addressLocality: 'University Heights',
      addressRegion: 'OH',
      postalCode: '44118-3204',
      addressCountry: 'US',
    },
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        telephone: '+1-330-333-2256',
        email: 'support@atw.net',
        areaServed: 'US',
        availableLanguage: ['English'],
      },
    ],
    parentOrganization: {
      '@type': 'Organization',
      name: 'No Name Marketing, LLC',
    },
    sameAs: SOCIAL_PROFILES.map((profile) => profile.href),
  };
}

export type SoftwareApplicationJsonLdOptions = {
  /** Include Offer / AggregateOffer for published hosting + Credits plans. */
  includeOffers?: boolean;
};

/** Published ATW One hosting + Credits offers (Nov 5, 2026). Keep in sync with erpOfferHome. */
const ATW_ONE_OFFERS = [
  {
    '@type': 'Offer',
    name: 'Trial',
    price: '0',
    priceCurrency: 'USD',
    description:
      '14-day trial with 150,000 Credits. Includes ATW One, Workforce, Directory, and ATW AI. Unlimited named seats.',
    url: `${SITE_ORIGIN}/pricing/`,
    availability: 'https://schema.org/InStock',
  },
  {
    '@type': 'Offer',
    name: 'Starter',
    price: '299',
    priceCurrency: 'USD',
    description: 'Starter hosting with 1,200,000 Credits per month. Includes ATW Orbit, Hub, and sandbox.',
    url: `${SITE_ORIGIN}/pricing/`,
    availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: '299',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
    },
  },
  {
    '@type': 'Offer',
    name: 'Growth',
    price: '1999',
    priceCurrency: 'USD',
    description: 'Growth hosting with 12,000,000 Credits per month. Includes ATW Orbit, Hub, and sandbox.',
    url: `${SITE_ORIGIN}/pricing/`,
    availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: '1999',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
    },
  },
  {
    '@type': 'Offer',
    name: 'Business',
    price: '9999',
    priceCurrency: 'USD',
    description: 'Business hosting with 120,000,000 Credits per month. Includes ATW Orbit, Hub, and sandbox.',
    url: `${SITE_ORIGIN}/pricing/`,
    availability: 'https://schema.org/InStock',
    priceSpecification: {
      '@type': 'UnitPriceSpecification',
      price: '9999',
      priceCurrency: 'USD',
      billingDuration: 'P1M',
    },
  },
  {
    '@type': 'Offer',
    name: 'Enterprise',
    description: 'Custom hosting and Credits. Contact us.',
    url: `${SITE_ORIGIN}/contact/`,
    availability: 'https://schema.org/InStock',
  },
] as const;

export function softwareApplicationJsonLd(options: SoftwareApplicationJsonLdOptions = {}) {
  const { includeOffers = false } = options;
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${SITE_ORIGIN}/one/#software`,
    name: 'ATW One',
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: 'ERP/CRM',
    operatingSystem: 'Web',
    url: `${SITE_ORIGIN}/one/`,
    description:
      'ATW One is an ERP/CRM workspace that connects customers, sales, finance, and operations in one system with hosting plus Credits billing and unlimited named seats.',
    provider: {
      '@id': `${SITE_ORIGIN}/#organization`,
    },
    isAccessibleForFree: false,
  };

  if (includeOffers) {
    base.offers = {
      '@type': 'AggregateOffer',
      url: `${SITE_ORIGIN}/pricing/`,
      priceCurrency: 'USD',
      lowPrice: '0',
      highPrice: '9999',
      offerCount: String(ATW_ONE_OFFERS.length),
      offers: [...ATW_ONE_OFFERS],
    };
  }

  return base;
}

export type FaqPageJsonLdOptions = {
  /** When true, keep FAQ rows that mention prices (for /pricing). */
  includePricing?: boolean;
};

export type ServiceJsonLdInput = {
  name: string;
  description: string;
  path: string;
  serviceType?: string;
  /** Optional geographic coverage (schema.org Place, City, AdministrativeArea, etc.). */
  areaServed?: readonly Record<string, unknown>[];
  /** Optional offer catalog (schema.org OfferCatalog). */
  hasOfferCatalog?: Record<string, unknown>;
};

/** Service JSON-LD; optional areaServed and hasOfferCatalog for pages that publish them. */
export function serviceJsonLd(input: ServiceJsonLdInput) {
  const url = absoluteUrl(input.path);
  const base: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    '@id': `${url}#service`,
    name: input.name,
    description: input.description,
    url,
    serviceType: input.serviceType ?? input.name,
    provider: { '@id': `${SITE_ORIGIN}/#organization` },
  };
  if (input.areaServed?.length) {
    base.areaServed = [...input.areaServed];
  }
  if (input.hasOfferCatalog) {
    base.hasOfferCatalog = input.hasOfferCatalog;
  }
  return base;
}

export function faqPageJsonLd(
  pagePath: string,
  faqs: readonly FaqItem[],
  options: FaqPageJsonLdOptions = {},
) {
  const { includePricing = false } = options;
  const safeFaqs = includePricing ? [...faqs] : faqsWithoutPricing(faqs);
  if (safeFaqs.length === 0) return null;

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${absoluteUrl(pagePath)}#faq`,
    mainEntity: safeFaqs.map((faq) => ({
      '@type': 'Question',
      name: faq.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.a,
      },
    })),
  };
}

export type BreadcrumbItem = {
  name: string;
  path: string;
};

export function breadcrumbListJsonLd(items: readonly BreadcrumbItem[]) {
  if (items.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export type BlogJsonLdOptions = {
  name?: string;
  description?: string;
};

/** Blog index CollectionPage / Blog JSON-LD. */
export function blogJsonLd(options: BlogJsonLdOptions = {}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    '@id': `${SITE_ORIGIN}/blog/#blog`,
    name: options.name ?? 'ATW.Net Blog',
    description:
      options.description ??
      'Guides and updates on ATW One, Orbit, Hub, Workforce, Directory, ATW AI, and business operations.',
    url: `${SITE_ORIGIN}/blog/`,
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
    inLanguage: 'en-US',
  };
}

export type BlogPostingJsonLdInput = {
  title: string;
  description: string;
  path: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  imageUrl?: string | null;
  authorName?: string | null;
  /** The byline is the company, not a person. */
  authorIsTeam?: boolean;
  section?: string | null;
  keywords?: readonly string[];
  readMinutes?: number;
};

/** Article / BlogPosting JSON-LD for individual posts. */
export function blogPostingJsonLd(input: BlogPostingJsonLdInput) {
  const url = absoluteUrl(input.path);
  const image = absoluteUrl(input.imageUrl || DEFAULT_OG_IMAGE);
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${url}#article`,
    headline: input.title,
    description: input.description,
    url,
    mainEntityOfPage: url,
    image: [image],
    datePublished: input.publishedAt || undefined,
    dateModified: input.updatedAt || input.publishedAt || undefined,
    author: {
      '@type': input.authorIsTeam ? 'Organization' : 'Person',
      name: input.authorName || 'ATW.Net team',
    },
    articleSection: input.section || undefined,
    keywords: input.keywords?.length ? input.keywords.join(', ') : undefined,
    timeRequired: input.readMinutes ? `PT${input.readMinutes}M` : undefined,
    publisher: {
      '@type': 'Organization',
      name: 'ATW.Net',
      legalName: 'No Name Marketing, LLC',
      url: `${SITE_ORIGIN}/`,
      logo: {
        '@type': 'ImageObject',
        url: ORGANIZATION_LOGO,
      },
      parentOrganization: {
        '@type': 'Organization',
        name: 'No Name Marketing, LLC',
      },
    },
    isPartOf: { '@id': `${SITE_ORIGIN}/blog/#blog` },
    inLanguage: 'en-US',
  };
}
