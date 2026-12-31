import { sourceLoader } from './load-typescript.mjs'

export const PRODUCT_ID = '00000000-0000-4000-8000-000000000001'

export const accountReview = {
  id: 'review-a', product: { name: 'Gold chain', slug: 'gold-chain' }, product_id: PRODUCT_ID, rating: 4, comment: 'Lovely chain.', status: 'approved',
  verified_purchase: true, created_at: '2026-12-03T00:00:00Z', updated_at: '2026-12-03T00:00:00Z',
}

export function findAll(node, predicate) {
  if (!node || typeof node !== 'object') return []
  const children = Array.isArray(node) ? node : [node.props?.children]
  return [...(predicate(node) ? [node] : []), ...children.flatMap((child) => findAll(child, predicate))]
}

export const find = (node, type) => findAll(node, (child) => child.type === type)[0]

// Real review modules with mocked reads, request transport, toast and SWR cache.
export function reviewHarness() {
  const calls = [], toasts = [], errors = [], resets = [], refreshes = [], keys = []
  const state = []
  let index = 0

  const reads = {
    eligibility: { data: { data: { account_id: 'account', product_id: PRODUCT_ID, eligible: true, review: null } } },
    account: { data: { data: { id: 'account' } }, isLoading: false, mutate: async () => {} },
    publicReviews: { data: undefined, isLoading: false, isValidating: false, mutate: async () => { calls.push(['public-retry']) } },
    accountReviews: { data: undefined, isLoading: false, isValidating: false, mutate: async () => { calls.push(['account-retry']) } },
  }
  const request = {
    loading: false,
    execute: async (...args) => {
      calls.push(args)
      return args[0] === 'delete'
        ? { message: 'Review removed.', data: { deleted: true } }
        : { message: 'Your review has been saved.', data: { ...accountReview, ...args[2], status: 'pending' } }
    },
  }
  const swr = { mutate: async (matcher) => { refreshes.push(matcher) } }
  const form = {
    control: {}, formState: { errors: {} }, register: () => ({}),
    handleSubmit: (submit) => submit,
    setError: (...args) => errors.push(args),
    reset: (value) => resets.push(value),
  }

  const load = sourceLoader({
    react: {
      useId: () => 'review-form',
      useState: (initial) => {
        const at = index++
        if (!(at in state)) state[at] = initial
        return [state[at], (value) => { state[at] = value }]
      },
    },
    swr: { useSWRConfig: () => swr },
    'react-hook-form': { useForm: () => form, useWatch: () => undefined },
    '@hookform/resolvers/zod': { zodResolver: () => null },
    '@/hooks/use-account-endpoint': {
      useReviewEligibility: (productId) => { keys.push(['eligibility', productId]); return reads.eligibility },
      useAccountProfile: () => reads.account,
      useAccountReviews: (page) => { keys.push(['account', page]); return reads.accountReviews },
    },
    '@/hooks/use-catalog-endpoint': {
      useProductReviews: (slug, page) => { keys.push(['public', slug, page]); return reads.publicReviews },
    },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/stores/hooks/use-toast': { useToast: () => ({ toast: (...args) => toasts.push(args) }) },
    '@/components/storefront/navigation-link': { default: 'Link' },
    '@/components/admin/confirm-dialog': { ConfirmDialog: 'ConfirmDialog' },
    '@/components/ui/api-feedback': { ApiFeedback: 'ApiFeedback' },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/skeleton': { Skeleton: 'Skeleton' },
    '@/components/ui/status-badge': { StatusBadge: 'StatusBadge' },
    '@/components/ui/dialog': Object.fromEntries(['Dialog', 'DialogContent', 'DialogDescription', 'DialogFooter', 'DialogHeader', 'DialogTitle'].map((name) => [name, name])),
    '@/components/catalog/review-fields': { ReviewFields: 'ReviewFields' },
    '@/components/catalog/review-pagination': { ReviewPagination: 'Pagination' },
    './review-fields': { ReviewFields: 'ReviewFields' },
    './review-pagination': { ReviewPagination: 'Pagination' },
    './product-review-form': { ProductReviewForm: 'ReviewForm' },
    './product-review-list': { ProductReviewList: 'ReviewList' },
    './profile-review-card': { ProfileReviewCard: 'ReviewCard' },
    './profile-review-dialog': { ProfileReviewDialog: 'ReviewDialog' },
    './profile-review-delete': { ProfileReviewDelete: 'ReviewDelete' },
  })

  const component = (file, name) => (props) => { index = 0; return load(file)[name](props) }

  return {
    load, calls, toasts, errors, resets, refreshes, keys, reads, request, form, state, swr,
    ApiError: load('lib/api/client.ts').ApiError,
    reviews: component('components/catalog/product-reviews.tsx', 'ProductReviews'),
    list: component('components/catalog/product-review-list.tsx', 'ProductReviewList'),
    productForm: component('components/catalog/product-review-form.tsx', 'ProductReviewForm'),
    dialog: component('components/profile/profile-review-dialog.tsx', 'ProfileReviewDialog'),
    remove: component('components/profile/profile-review-delete.tsx', 'ProfileReviewDelete'),
    tab: component('components/profile/profile-reviews-tab.tsx', 'ProfileReviewsTab'),
  }
}
