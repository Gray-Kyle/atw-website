/**
 * Official ATW App Shell system marks (stroke line art on dark tiles).
 * Source: Gray-Kyle/atw-app-shell v27.2.020 (52934b70159d168e41b03ed998afb724e24afae6).
 */

export const ATW_SYSTEM_MARK_SRC = {
  one: '/images/atw-marks/system-one.svg',
  orbit: '/images/atw-marks/system-orbit.svg',
  hub: '/images/atw-marks/system-hub.svg',
  workforce: '/images/atw-marks/system-workforce.svg',
  directory: '/images/atw-marks/system-directory.svg',
  ai: '/images/atw-marks/system-ai-sparkle.svg',
} as const;

export type AtwSystemMarkId = keyof typeof ATW_SYSTEM_MARK_SRC;

const MARK_IDS = new Set<string>(Object.keys(ATW_SYSTEM_MARK_SRC));

export function isAtwSystemMarkId(id: string): id is AtwSystemMarkId {
  return MARK_IDS.has(id);
}

/** Resolve a public mark URL (from productMarks) back to a mark id for badges. */
export function systemMarkIdFromSrc(src: string): AtwSystemMarkId | undefined {
  for (const id of Object.keys(ATW_SYSTEM_MARK_SRC) as AtwSystemMarkId[]) {
    if (src === ATW_SYSTEM_MARK_SRC[id]) return id;
  }
  return undefined;
}