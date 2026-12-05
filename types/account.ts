import type { components } from './api-schema'

export type AccountProfile = components['schemas']['ProfileData']
export type ProfilePatch = components['schemas']['ProfilePatch']

export type AddressCreate = components['schemas']['AddressCreate']
export type AddressPatch = components['schemas']['AddressPatch']
export type AccountOrder = components['schemas']['OrderData']
export type AccountOrderPage = components['schemas']['Page_OrderData_']

export type WishlistChangeResponse = components['schemas']['ChangedData']
export type WishlistResponse = components['schemas']['Page_WishlistData_']
export type WishlistItem = components['schemas']['WishlistData']

export type PreferencesBody = components['schemas']['PreferencesBody']
