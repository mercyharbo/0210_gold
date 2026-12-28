import { Controller, useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { DatePicker } from '@/components/ui/date-picker'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { actorLabel, dateRange, methodLabels, presets, type HistoryFilters as Values } from '@/lib/pricing/history'
import { useStorePricingHistory } from '@/stores/hooks/use-pricing-history'
import type { HistoryActor } from '@/types/pricing-history'

type Props = { actors: HistoryActor[]; owner: boolean }
type Option = [string, string]

export function HistoryFilters({ actors, owner }: Props) {
  const { filters, setFiltering, apply, reset } = useStorePricingHistory()
  const form = useForm<Values>({ defaultValues: filters })

  const methods = Object.entries(methodLabels).filter(([key]) =>
    owner || !['custom', 'market_markup', 'supplier_markup'].includes(key))
  const karats: Option[] = Array.from({ length: 24 }, (_, index) => [String(index + 1) + 'k', String(index + 1) + 'K'])

  function dropdown(name: keyof Values, label: string, options: Option[]) {
    return (
      <Field>
        <FieldLabel htmlFor={'history-' + name}>{label}</FieldLabel>
        <select
          className='h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm focus-visible:outline-primary'
          id={'history-' + name}
          {...form.register(name)}
        >
          <option value=''>All</option>
          {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
        </select>
      </Field>
    )
  }

  function chooseDates(preset: typeof presets[number], now: number) {
    const dates = dateRange(preset, now)
    form.setValue('date_from', dates.date_from)
    form.setValue('date_to', dates.date_to)
    form.clearErrors('date_to')
  }

  return (
    <Sheet open onOpenChange={setFiltering}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>Filter pricing history</SheetTitle>
          <SheetDescription>Dates include the full day in Lagos. Disabled purities remain searchable.</SheetDescription>
        </SheetHeader>
        <form className='grid min-w-0 gap-4 px-4 pb-5' onSubmit={form.handleSubmit(apply)} noValidate>
          {dropdown('karat', 'Karat', karats)}
          {owner && dropdown('basis', 'Rate type', [['supplier', 'Supplier'], ['selling', 'Selling']])}
          {dropdown('method', 'Change method', methods)}
          {dropdown('actor_id', 'Administrator', actors.map(({ name, id }) => [id, actorLabel(name, id)]))}
          <div className='flex flex-wrap gap-2' role='group' aria-label='Date presets'>
            {presets.map((preset) => (
              <Button key={preset} type='button' size='sm' variant='outline' onClick={() => chooseDates(preset, Date.now())}>
                {preset}
              </Button>
            ))}
          </div>
          {(['date_from', 'date_to'] as const).map(name => {
            const start = name === 'date_from'
            const label = start ? 'Start date' : 'End date'
            const id = start ? 'history-start' : 'history-end'

            return (
              <Controller
                key={name}
                name={name}
                control={form.control}
                rules={{
                  validate: (end, values) => start || !end || !values.date_from || end >= values.date_from
                    || 'End date must be on or after the start date.',
                }}
                render={({ field, fieldState }) => (
                  <Field>
                    <FieldLabel htmlFor={id}>{label}</FieldLabel>
                    <DatePicker
                      {...field}
                      id={id}
                      label={label}
                      invalid={!!fieldState.error}
                      describedBy={fieldState.error ? id + '-error' : undefined}
                    />
                    <FieldError id={id + '-error'}>{fieldState.error?.message}</FieldError>
                  </Field>
                )}
              />
            )
          })}
          <Button type='submit'>Apply filters</Button>
          <Button type='button' variant='outline' onClick={reset}>Reset filters</Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}
