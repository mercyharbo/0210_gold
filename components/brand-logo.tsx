import Image from 'next/image'

const marks = {
  primary: { src: '/brand/0210.svg', width: 609, height: 220 },
  inverse: { src: '/brand/0210-ivory.svg', width: 609, height: 220 },
  stacked: { src: '/brand/stacked.svg', width: 327, height: 436 },
  print: { src: '/brand/0210-gold-black.svg', width: 609, height: 320 },
}

type BrandLogoProps = {
  variant?: keyof typeof marks
  className: string
  alt?: string
}

export function BrandLogo({ variant = 'primary', className, alt = '0210' }: BrandLogoProps) {
  return (
    <Image
      {...marks[variant]}
      alt={alt}
      unoptimized
      loading='eager'
      className={className}
    />
  )
}
