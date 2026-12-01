import {
  AboutCollection,
  AboutIntroduction,
  AboutSupport,
} from '@/components/about/about-sections'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'About 0210 Gold',
  'Discover 0210 Gold and explore our gold jewellery collections, product details and customer support.',
  '/about',
)

export default function AboutPage() {
  return (
    <>
      <AboutIntroduction />
      <AboutCollection />
      <AboutSupport />
    </>
  )
}
