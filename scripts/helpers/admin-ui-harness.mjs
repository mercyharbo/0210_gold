import { sourceLoader } from './load-typescript.mjs'

export function findAll(node, predicate) {
  if (!node || typeof node !== 'object') return []
  const children = Array.isArray(node) ? node : [node.props?.children]
  return [...(predicate(node) ? [node] : []), ...children.flatMap((child) => findAll(child, predicate))]
}

export function adminUi() {
  let path = '/admin'
  const read = {}
  const access = { data: { data: { role: 'super_admin', permissions: [] } } }
  const flags = []
  const stubs = {
    'next/navigation': { usePathname: () => path },
    'next/link': { default: 'Link' },
    '@/hooks/use-admin-endpoint': { useAdminAccess: () => access, useAdminCheck: (enabled) => { flags.push(enabled); return read } },
    '@/components/auth/neon/sign-out-button': { SignOutButton: 'SignOut' },
    './admin-account-menu': { AdminAccountMenu: 'AccountMenu' },
  }
  for (const [file, names] of Object.entries({
    button: ['Button'], avatar: ['Avatar', 'AvatarFallback'],
    'dropdown-menu': ['DropdownMenu', 'DropdownMenuContent', 'DropdownMenuItem', 'DropdownMenuLabel', 'DropdownMenuSeparator', 'DropdownMenuTrigger'],
    sidebar: ['Sidebar', 'SidebarContent', 'SidebarFooter', 'SidebarGroup', 'SidebarGroupContent', 'SidebarHeader', 'SidebarMenu', 'SidebarMenuButton', 'SidebarMenuItem', 'SidebarTrigger'],
  })) stubs[`@/components/ui/${file}`] = Object.fromEntries(names.map((name) => [name, name]))
  stubs['@/components/auth/account-menu-identity'] = {
    AccountAvatar: 'AccountAvatar', AccountMenuIdentity: 'AccountMenuIdentity',
  }
  const load = sourceLoader(stubs)
  return { load, read, access, flags, navigate: (value) => { path = value } }
}

export function signOutUi() {
  const calls = [], tasks = []
  const formState = { errors: {}, isSubmitting: false }
  const request = { execute: async (...args) => { calls.push(['request', ...args]) } }
  let failRefresh = false
  const load = sourceLoader({
    'next/navigation': { useRouter: () => ({ replace: (path) => calls.push(['replace', path]), refresh: () => calls.push(['router-refresh']) }) },
    'react-hook-form': { useForm: () => ({
      formState, setError: (name, value) => { formState.errors[name] = value },
      handleSubmit: (submit) => async () => {
        formState.isSubmitting = true
        const task = Promise.resolve().then(submit).finally(() => { formState.isSubmitting = false })
        tasks.push(task)
        await task
      },
    }) },
    swr: { useSWRConfig: () => ({ mutate: async (predicate, value, options) => {
      calls.push(['cache', predicate('/api/account/profile'), value, options])
      if (failRefresh) throw new Error('Cache failed')
    } }) },
    '@/hooks/use-api-request': { useApiRequest: () => request },
    '@/lib/auth/client-session': { isUserScopedKey: () => true, resetSessionUi: () => calls.push(['reset']) },
    '@/components/ui/button': { Button: 'Button' },
    '@/components/ui/field': { FieldError: 'FieldError' },
    '@/components/ui/dropdown-menu': { DropdownMenuItem: 'MenuItem' },
  })
  const { SignOutButton } = load('components/auth/neon/sign-out-button.tsx')
  return { calls, tasks, request, formState, render: (asMenuItem = true) => SignOutButton({ asMenuItem }),
    failRefresh: () => { failRefresh = true } }
}
