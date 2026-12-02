import Image from 'next/image'

const editorialImages = [
  {
    filename: 'ceo-necklace-portrait',
    alt: '0210 Gold’s CEO wearing layered gold necklaces, with one hand resting near her neckline',
  },
  {
    filename: 'ceo-earring-portrait',
    alt: 'Three-quarter studio portrait showing a gold drop earring against black curls',
  },
  {
    filename: 'ceo-hands-detail',
    alt: 'Gold bracelets and rings on relaxed hands resting against the red gown',
  },
  {
    filename: 'ceo-seated-portrait',
    alt: '0210 Gold’s CEO seated in a red gown, styled with a gold collar necklace, cuff and rings',
  },
]

export function AboutGallery() {
  return (
    <section aria-labelledby='about-editorial-heading' className='flex flex-col gap-6 px-6 py-10 md:py-16'>
      <div className='mx-auto flex w-full max-w-3xl flex-col gap-3'>
        <h2 id='about-editorial-heading' className='text-2xl font-semibold leading-snug md:text-[28px]'>
          A closer look at personal style
        </h2>
        <p className='text-sm leading-6 text-gray-600'>
          Studio portraits exploring gold jewellery through different poses and details.
        </p>
      </div>

      <div className='mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 md:grid-cols-2'>
        {editorialImages.map(({ filename, alt }) => (
          <Image
            key={filename}
            src={`/images/about/${filename}.jpg`}
            alt={alt}
            width={1086}
            height={1448}
            sizes='(max-width: 767px) calc(100vw - 48px), (max-width: 1199px) 50vw, 564px'
            className='h-auto w-full bg-gray-100'
          />
        ))}
      </div>
    </section>
  )
}
