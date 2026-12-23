import { useParams } from 'react-router-dom'
import SoftStore from '../components/softstore/SoftStore'
import { useContent } from '../data/content'
import { useSeo } from '../seo/useSeo'
import NotFound from './NotFound'

/** /software and /software/:slug: one reel-style store (fan deck -> screen row -> product page); the slug opens the product page */
export default function Software() {
  useSeo()
  const { slug } = useParams()
  const c = useContent()
  if (slug && !c.software.some((x) => x.slug === slug)) return <NotFound />
  return <SoftStore slug={slug} />
}
