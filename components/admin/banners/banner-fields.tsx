'use client'

import Image from 'next/image'
import { useState } from 'react'
import { Controller, useFormContext, useWatch } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { StatusBadge } from '@/components/ui/status-badge'
import type { BannerFormValues } from '@/lib/validations/admin-banner'

export function BannerDetailsFields() {
  const { register, formState: { errors } } = useFormContext<BannerFormValues>()

  return (
    <section className='flex min-w-0 flex-col gap-5 rounded-lg border border-border p-5 sm:p-6'>
      <div className='flex flex-col gap-2'>
        <h2 className='text-base font-semibold'>Banner details</h2>
        <p className='text-sm'>Write the message customers will see on the homepage.</p>
      </div>
      <Field>
        <FieldLabel htmlFor='banner-title'>Title</FieldLabel>
        <Input
          id='banner-title'
          maxLength={200}
          {...register('title')}
          aria-invalid={Boolean(errors.title)}
          className='h-10 rounded-md'
        />
        <FieldError>{errors.title?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor='banner-description'>Description</FieldLabel>
        <Textarea
          id='banner-description'
          rows={6}
          maxLength={5000}
          {...register('description')}
          aria-invalid={Boolean(errors.description)}
          className='rounded-md'
        />
        <FieldError>{errors.description?.message}</FieldError>
      </Field>
      <Field>
        <FieldLabel htmlFor='banner-route'>Internal destination</FieldLabel>
        <Input
          id='banner-route'
          maxLength={300}
          placeholder='/shop'
          {...register('route')}
          aria-invalid={Boolean(errors.route)}
          className='h-10 rounded-md'
        />
        <p className='text-xs leading-5'>Use an existing destination such as /shop or /collections.</p>
        <FieldError>{errors.route?.message}</FieldError>
      </Field>
    </section>
  )
}

export function BannerSettingsFields() {
  const { control, register, formState: { errors } } = useFormContext<BannerFormValues>()

  return (
    <section className='flex flex-col gap-5 rounded-lg border border-border p-5'>
      <h2 className='text-base font-semibold'>Visibility and order</h2>
      <Controller control={control} name='is_active' render={({ field }) => (
        <Field orientation='horizontal'>
          <div className='flex min-w-0 flex-1 flex-col gap-2'>
            <FieldLabel htmlFor='banner-active'>Active on homepage</FieldLabel>
            <p className='text-xs leading-5'>Active saved banners appear on the homepage. New banners start inactive.</p>
          </div>
          <Switch
            id='banner-active'
            ref={field.ref}
            checked={field.value}
            onCheckedChange={field.onChange}
          />
        </Field>
      )} />
      <Field>
        <FieldLabel htmlFor='banner-order'>Display order</FieldLabel>
        <Input
          id='banner-order'
          type='number'
          min={0}
          max={2147483647}
          step={1}
          {...register('sort_order', { valueAsNumber: true })}
          aria-invalid={Boolean(errors.sort_order)}
          className='h-10 rounded-md'
        />
        <p className='text-xs leading-5'>Lower values appear first. Banners with the same order keep a stable creation order.</p>
        <FieldError>{errors.sort_order?.message}</FieldError>
      </Field>
    </section>
  )
}

export function BannerPreview() {
  const { control } = useFormContext<BannerFormValues>()
  const values = useWatch({ control })
  const image = values.images?.[0]
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  return (
    <section className='flex min-w-0 flex-col gap-4 rounded-lg border border-border p-5'>
      <div className='flex items-center justify-between gap-3'>
        <h2 className='text-base font-semibold'>Draft preview</h2>
        <StatusBadge status={values.is_active ? 'active' : 'inactive'} tone={values.is_active ? 'success' : 'neutral'} />
      </div>
      <div className='relative flex aspect-video items-center justify-center overflow-hidden rounded-md bg-gray-100'>
        {image?.url && image.url !== failedUrl ? (
          <Image
            src={image.url}
            alt={image.alt || 'Draft banner image'}
            fill
            sizes='(min-width: 1024px) 30vw, 100vw'
            className='object-cover'
            onError={() => setFailedUrl(image.url ?? '')}
          />
        ) : <p className='p-5 text-center text-xs'>Your banner image will appear here.</p>}
      </div>
      <div className='flex min-w-0 flex-col gap-2'>
        <p className='text-base font-semibold wrap-anywhere'>{values.title || 'Banner title'}</p>
        <p className='whitespace-pre-line text-sm leading-6 wrap-anywhere'>{values.description || 'Your banner description.'}</p>
        <p className='text-xs wrap-anywhere'>Destination: {values.route || 'Not set'}</p>
      </div>
      <p className='text-xs leading-5'>Preview only. Changes reach the homepage after you save an active banner.</p>
    </section>
  )
}
