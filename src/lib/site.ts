export const SITE_CONFIG = {
  brandName: 'RoleDrill',
  companyName: 'ShipCraft Labs',
  supportEmail: 'devansh@vespori.com',
  defaultUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || 'https://roledrill-web.vercel.app',
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || '',
  pricing: {
    sprintPassUsd: 39,
    includedMins: 120,
    cohortPackMonthlyUsd: 199,
    cohortSeats: 25,
  },
  paddle: {
    clientToken: process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN?.trim() || '',
    sprintPriceId: process.env.NEXT_PUBLIC_PADDLE_SPRINT_PRICE_ID?.trim() || '',
    cohortPriceId: process.env.NEXT_PUBLIC_PADDLE_COHORT_PRICE_ID?.trim() || '',
    checkoutFallbackUrl: process.env.NEXT_PUBLIC_PADDLE_CHECKOUT_URL?.trim() || '',
  },
};

export function getCanonicalBaseUrl(): string {
  return SITE_CONFIG.defaultUrl.replace(/\/+$/, '');
}
