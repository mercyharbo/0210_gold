import type { AdminSettings, SettingsPatch } from '@/types/admin-settings'
import type { DeliveryTerms, SettingsSection, SettingsValues } from '@/lib/validations/admin-settings'

export function sectionValues(section: SettingsSection, settings: AdminSettings): SettingsValues {
  if (section === 'general') {
    return {
      section,
      expected_revision: settings.general_edit?.revision ?? null,
      store_name: settings.store_name,
      support_email: settings.support_email,
      support_phone: settings.support_phone,
      whatsapp_number: settings.whatsapp_number,
      store_address: settings.store_address,
      business_hours: settings.business_hours,
    }
  }

  return {
    section,
    expected_revision: settings.delivery_edit?.revision ?? null,
    delivery_mode: settings.delivery_mode,
    local_shipping_fee: settings.local_shipping_fee,
    free_shipping_threshold: settings.free_shipping_threshold,
    delivery_coverage: settings.delivery_coverage,
    delivery_min_days: settings.delivery_min_days?.toString() ?? '',
    delivery_max_days: settings.delivery_max_days?.toString() ?? '',
    delivery_day_type: settings.delivery_day_type ?? '',
  }
}

export function deliveryTerms(values: DeliveryTerms): DeliveryTerms {
  const { delivery_mode, local_shipping_fee, free_shipping_threshold } = values
  return {
    delivery_mode,
    local_shipping_fee: delivery_mode === 'included' ? '0' : local_shipping_fee,
    free_shipping_threshold: delivery_mode === 'threshold' ? free_shipping_threshold : '0',
  }
}

export function settingsPatch(values: SettingsValues): SettingsPatch {
  if (values.section === 'general') return values

  return {
    ...values,
    ...deliveryTerms(values),
    delivery_min_days: values.delivery_min_days ? Number(values.delivery_min_days) : null,
    delivery_max_days: values.delivery_max_days ? Number(values.delivery_max_days) : null,
    delivery_day_type: values.delivery_day_type || null,
  }
}
