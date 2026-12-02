import {
  AboutStory,
  AboutIntroduction,
  AboutSupport,
} from '@/components/about/about-sections'
import { AboutGallery } from '@/components/about/about-gallery'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'About 0210 Gold',
  'Explore 0210 Gold’s approach to personal style, discover our jewellery collection and learn what to look for when choosing a piece.',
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
