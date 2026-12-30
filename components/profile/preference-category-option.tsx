import { Checkbox } from '@/components/ui/checkbox'
import type { CatalogCategory } from '@/types/catalog'

interface PreferenceCategoryOptionProps {
  category: CatalogCategory
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

export function PreferenceCategoryOption({
  category,
  checked,
  onCheckedChange,
}: PreferenceCategoryOptionProps) {
  const checkboxId = `preference-category-${category.id}`

  return (
    <label
      htmlFor={checkboxId}
      className={`flex cursor-pointer items-start gap-3 border p-4 transition-colors motion-reduce:transition-none ${
        checked
          ? 'border-foreground bg-gray-50'
          : 'border-gray-200 bg-background hover:border-gray-400'
      }`}
    >
      <Checkbox
        id={checkboxId}
        value={category.id}
        checked={checked}
        onCheckedChange={(state) => onCheckedChange(state === true)}
        className='rounded-none border-gray-400 data-[state=checked]:border-foreground data-[state=checked]:bg-background data-[state=checked]:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
      />
      <span className='flex min-w-0 flex-col gap-1 wrap-anywhere'>
        <span className='text-sm font-medium text-foreground'>
          {category.name}
        </span>
        {category.description && (
          <span className='text-xs'>
            {category.description}
          </span>
        )}
      </span>
    </label>
  )
}
