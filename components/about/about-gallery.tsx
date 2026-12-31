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
    <section aria-labelledby='about-editorial-heading' className='flex flex-col gap-5 px-5 py-5'>
      <div className='mx-auto flex w-full max-w-6xl flex-col gap-3'>
        <h2 id='about-editorial-heading' className='text-2xl font-semibold leading-snug md:text-3xl'>
          How we wear gold
        </h2>
        <p className='text-sm leading-6'>
          These editorial portraits show how we style layered necklaces, earrings
          and cuffs. Visit the shop to see which pieces are available.
        </p>
      </div>

      <div className='mx-auto grid w-full max-w-6xl grid-cols-1 gap-5 md:grid-cols-2'>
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
