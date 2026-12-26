import { Theatre } from '../components/theatre/Theatre'
import { useSeo } from '../seo/useSeo'

/** /cinematic: the 3D theatre; films (YouTube) in src/data/cinematic.json */
export default function Cinematic() {
  useSeo()
  return <Theatre />
}
