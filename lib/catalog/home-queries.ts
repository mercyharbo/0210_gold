// Shared server/client query strings keep SSR fallback data aligned with SWR keys.
export const homeProductQueries = {
  arrivals: 'products?sort=newest&page=1&page_size=8',
  necklaces: 'products?category=necklaces&label=featured&sort=newest&page=1&page_size=4',
  featured: 'products?exclude_category=necklaces&label=featured&sort=newest&page=1&page_size=4',
} as const
