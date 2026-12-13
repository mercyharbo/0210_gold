import type { components } from './api-schema'

export type AdminUser = components['schemas']['AdminUser']
export type AdminUserPage = components['schemas']['AdminUserPage']
export type AdminAccess = components['schemas']['AdminAccess']
export type AccessBody = components['schemas']['AccessBody']
export type Permission = AdminUser['permissions'][number]
export type UserRole = AdminUser['role']
export type AssignableRole = AccessBody['role']
export type RoleFilter = UserRole | 'all'
