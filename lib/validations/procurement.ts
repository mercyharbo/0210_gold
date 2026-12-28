import { z } from 'zod'
import { procurementLabels } from '@/lib/commerce/order-workflow'
import type { components, operations } from '@/types/api-schema'

export type Procurement = components['schemas']['ProcurementData']
export type SupplierLine = Procurement['lines'][number]
export type Update = operations['recordOrderProcurement']['requestBody']['content']['application/json']
export type Action = Update['action']

const stage = z.enum(Object.keys(procurementLabels) as Procurement['status'][])
const text = z.string().nullish()
const karat = z.string().regex(/^(?:[1-9]|1\d|2[0-4])k$/)
const position = z.number().int().nonnegative()
const decimal = z.string().regex(/^\d+(?:\.\d+)?$/)

const details = z.discriminatedUnion('action', [
  z.object({ action: z.literal('ordered'), supplier_reference: z.string() }),
  z.object({
    action: z.literal('supplier_paid'),
    payment_reference: z.string(),
    amount: decimal,
    currency: z.string().regex(/^[A-Z]{3}$/),
  }),
  z.object({ action: z.literal('in_transit'), shipment_reference: z.string() }),
  z.object({ action: z.literal('received'), receipt_reference: z.string() }),
  z.object({
    action: z.literal('inspect'),
    note: z.string(),
    lines: z.array(z.object({
      position,
      pieces: z.array(z.object({
        design_matches: z.boolean(),
        weight_grams: decimal.nullish(),
        karat: karat.nullish(),
      })),
    })),
  }),
  z.object({ action: z.literal('packaged'), package_reference: z.string() }),
])

export const procurementSchema = z.object({
  order_id: z.uuid(),
  status: stage,
  lines: z.array(z.object({
    position,
    name: z.string(),
    quantity: z.number().int().positive(),
    variant_id: z.uuid().nullish(),
    variant_sku: text,
    color: text,
    size: text,
    karat: karat.nullish(),
    weight_grams: decimal.nullish(),
  })).min(1),
  history: z.array(z.object({
    sequence: z.number().int().positive(),
    actor_id: z.string(),
    created_at: z.iso.datetime({ offset: true }),
    status: stage,
    details,
  })),
}).refine(data => new Set(data.lines.map(line => line.position)).size === data.lines.length) satisfies z.ZodType<Procurement>
