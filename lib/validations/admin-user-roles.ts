import { z } from 'zod'

import { permissionGroups, permissionKeys } from '@/lib/admin/permissions'
import type { AdminAccess, AdminUser, AdminUserPage, Permission } from '@/types/admin-user-roles'

const role = z.enum(['customer', 'admin', 'super_admin'])
// Reads accept unknown keys so a newer backend cannot blank the page; the form only offers known keys.
const permissions = z.array(z.string()).transform((keys) =>
  keys.filter((key): key is Permission => (permissionKeys as string[]).includes(key)))

export const adminAccessSchema: z.ZodType<AdminAccess> = z.object({ id: z.string(), role, permissions })

const adminUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role,
  permissions,
}) satisfies z.ZodType<AdminUser>

export const adminUserPageSchema: z.ZodType<AdminUserPage> = z.object({
  items: z.array(adminUserSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
})

// Match the permission dependencies enforced by the FastAPI access schema.
export const accessFormSchema = z.object({
  role: z.enum(['admin', 'customer']),
  permissions: z.array(z.enum(permissionKeys as [Permission, ...Permission[]])),
}).superRefine((values, context) => {
  if (values.role !== 'admin') return
  if (!values.permissions.length) {
    context.addIssue({ code: 'custom', path: ['permissions'], message: 'Select at least one permission for an admin.' })
    return
  }
  if (new Set(values.permissions).size !== values.permissions.length) {
    context.addIssue({ code: 'custom', path: ['permissions'], message: 'Select each permission only once.' })
    return
  }
  const missing = permissionGroups.filter((group) =>
    group.actions.some((action) => values.permissions.includes(action.key)) &&
    !values.permissions.includes(`${group.module}.view` as Permission))
  if (missing.length) {
    const names = missing.map((group) => group.label).join(', ')
    context.addIssue({ code: 'custom', path: ['permissions'], message: `Select View for ${names} before other actions.` })
  }
})

export type AccessFormValues = z.infer<typeof accessFormSchema>
