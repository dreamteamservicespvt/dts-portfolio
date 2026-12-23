import FashionStore from '../components/fashion/FashionStore'
import { useSeo } from '../seo/useSeo'

/** /demo/fashion: a live fashion store demo (own nav, no DTS chrome). */
export default function FashionDemo() {
  useSeo({
    title: 'Fashion store demo – Dream Team Services',
    description: 'A live demo online store by Dream Team Services: animated collection hero, product row and product page, built phone-first.',
  })
  return <FashionStore />
}
