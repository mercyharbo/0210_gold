import {
  AboutStory,
  AboutIntroduction,
  AboutSupport,
} from '@/components/about/about-sections'
import { AboutGallery } from '@/components/about/about-gallery'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Our story',
  'Discover how 0210 Gold grew from selling gold jewellery on Instagram to an online shop in Nigeria, and how we check and package each piece.',
  '/about',
)

export default function AboutPage() {
  return (
    <>
      <AboutIntroduction />
      <AboutStory />
      <AboutGallery />
      <AboutSupport />
    </>
  )
}
