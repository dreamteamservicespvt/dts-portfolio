import maplibregl, { type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import apOutline from './ap-outline.json'

/**
 * The footer's real map (founder 23 Dec: "zoom in chesinapudu open source maps vaadu"; "Andhra clear ga, Kakinada highlight").
 * MapLibre (open source) with open imagery: NASA Blue Marble (public domain) for the state view, Sentinel-2 cloudless 2016
 * by EOX (CC BY 4.0) for the city, OpenFreeMap / OpenStreetMap for roads and town names, and the Andhra Pradesh outline
 * from OpenStreetMap. No country borders are drawn. The footer's scroll drives the camera through view(t).
 * Loaded on demand (dynamic import), so the library costs nothing until someone reaches the footer.
 */
export const OFFICE: [number, number] = [82.2330859, 16.9388698]
const AP_BOUNDS: [[number, number], [number, number]] = [
  [76.76, 12.62],
  [84.77, 19.17],
]
const AP_LABEL: [number, number] = [80.15, 15.3]
const EARTH_M = 40075016.686

export type MapLabels = { state: string; city: string; brand: string }
export type Pad = { top: number; bottom: number; left: number; right: number }
export type OfficeMap = {
  /** t: 0 = Andhra in view (just after the clouds), 1 = landed on the office */
  view: (t: number) => void
  setPadding: (p: Pad) => void
  setLabels: (l: MapLabels) => void
  destroy: () => void
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const out = (t: number) => 1 - Math.pow(1 - t, 3)
const ramp = (v: number, a: number, b: number) => {
  const x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}
// web mercator, in world units of one tile (0..1)
const mx = (lng: number) => (lng + 180) / 360
const my = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180)
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)
}
const lngOf = (x: number) => x * 360 - 180
const latOf = (y: number) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI

function style(): StyleSpecification {
  const fade = (stops: number[]) => ['interpolate', ['linear'], ['zoom'], ...stops] as unknown as number
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      nasa: {
        type: 'raster',
        tiles: ['https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_NextGeneration/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg'],
        tileSize: 256,
        maxzoom: 8,
        attribution: 'Imagery <a href="https://earthdata.nasa.gov/gibs" target="_blank" rel="noopener">NASA Blue Marble, GIBS</a>',
      },
      s2: {
        type: 'raster',
        tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
        tileSize: 256,
        minzoom: 7,
        maxzoom: 15,
        attribution:
          '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless 2016</a> by <a href="https://eox.at" target="_blank" rel="noopener">EOX</a> (Copernicus data)',
      },
      omt: {
        type: 'vector',
        url: 'https://tiles.openfreemap.org/planet',
        attribution:
          '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
      },
      ap: { type: 'geojson', data: apOutline as never },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#03060d' } },
      { id: 'nasa', type: 'raster', source: 'nasa', maxzoom: 10, paint: { 'raster-opacity': fade([8, 1, 9.4, 0]), 'raster-fade-duration': 200 } },
      { id: 's2', type: 'raster', source: 's2', minzoom: 7.5, paint: { 'raster-opacity': fade([7.8, 0, 9.2, 1]), 'raster-fade-duration': 200, 'raster-brightness-max': 0.92 } },
      {
        id: 'roads',
        type: 'line',
        source: 'omt',
        'source-layer': 'transportation',
        minzoom: 9.5,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']]],
        paint: { 'line-color': '#ffffff', 'line-opacity': fade([9.5, 0, 11, 0.38]), 'line-width': fade([10, 0.5, 14, 1.8]) },
      },
      { id: 'ap-fill', type: 'fill', source: 'ap', paint: { 'fill-color': '#8587e3', 'fill-opacity': fade([5, 0.2, 8, 0.12, 9.5, 0]) } },
      { id: 'ap-glow', type: 'line', source: 'ap', paint: { 'line-color': '#8f91ff', 'line-width': 10, 'line-blur': 8, 'line-opacity': fade([5, 0.95, 8.5, 0.55, 10, 0]) } },
      { id: 'ap-line', type: 'line', source: 'ap', paint: { 'line-color': '#e4e5ff', 'line-width': 1.8, 'line-opacity': fade([5, 1, 8.5, 0.75, 10, 0]) } },
      {
        id: 'places',
        type: 'symbol',
        source: 'omt',
        'source-layer': 'place',
        minzoom: 5,
        filter: [
          'all',
          ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'neighbourhood']]],
          ['!=', ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']], 'Kakinada'],
        ],
        layout: {
          'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name']],
          'text-font': ['Noto Sans Regular'],
          'text-size': fade([5, 11, 10, 12.5, 14, 13]),
          'text-letter-spacing': 0.06,
          'text-max-width': 8,
        },
        paint: { 'text-color': 'rgba(255,255,255,0.88)', 'text-halo-color': 'rgba(0,0,0,0.75)', 'text-halo-width': 1.4 },
      },
    ],
  }
}

export function createOfficeMap(el: HTMLElement, labels: MapLabels): OfficeMap {
  const map = new maplibregl.Map({
    container: el,
    style: style(),
    bounds: AP_BOUNDS,
    interactive: false,
    attributionControl: false,
    renderWorldCopies: false,
    pixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    fadeDuration: 150,
  })
  map.addControl(new maplibregl.AttributionControl({ compact: true }), 'top-right')
  // phones: the credits fold into the (i) button, they would cover a third of the screen
  if (el.clientWidth < 900) map.once('load', () => el.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'))

  // Andhra Pradesh: a tracked label over the glowing outline
  const stateEl = document.createElement('div')
  stateEl.className = 'fs-mk-state'
  const state = new maplibregl.Marker({ element: stateEl }).setLngLat(AP_LABEL).addTo(map)
  // Kakinada / our office: a pulsing pin, "KAKINADA" from afar, our name once we are in the city
  const pinEl = document.createElement('div')
  pinEl.className = 'fs-mk-pin'
  pinEl.innerHTML =
    '<span class="fs-pin-ring"></span><span class="fs-pin-ring is-late"></span><span class="fs-pin-dot"></span><span class="fs-mk-label is-city"></span><span class="fs-mk-label is-brand"></span>'
  const pin = new maplibregl.Marker({ element: pinEl }).setLngLat(OFFICE).addTo(map)
  const cityEl = pinEl.querySelector<HTMLElement>('.is-city')!
  const brandEl = pinEl.querySelector<HTMLElement>('.is-brand')!
  const setLabels = (l: MapLabels) => {
    stateEl.textContent = l.state
    cityEl.textContent = l.city
    brandEl.textContent = l.brand
  }
  setLabels(labels)

  // padK = the final view's free area (the page passes it: clear of the header, the card, the bottom row);
  // padA = the Andhra view's (no card yet, only the header and the bottom row)
  let padK: Pad = { top: 0, bottom: 0, left: 0, right: 0 }
  let padA: Pad = padK
  let zA = 5.5
  const cA: [number, number] = [lngOf((mx(AP_BOUNDS[0][0]) + mx(AP_BOUNDS[1][0])) / 2), latOf((my(AP_BOUNDS[0][1]) + my(AP_BOUNDS[1][1])) / 2)]
  let zK = 13
  let lastKey = ''
  const fit = () => {
    const W = el.clientWidth
    const H = el.clientHeight
    if (!W || !H) return
    padA = { top: padK.top, bottom: Math.min(padK.bottom, 96), left: 0, right: 0 }
    // the whole state with a margin, in the free area (web mercator: 512 px per world at zoom 0)
    const bw = mx(AP_BOUNDS[1][0]) - mx(AP_BOUNDS[0][0])
    const bh = my(AP_BOUNDS[0][1]) - my(AP_BOUNDS[1][1])
    const aw = (W - padA.left - padA.right) * 0.86
    const ah = (H - padA.top - padA.bottom) * 0.86
    zA = Math.log2(Math.min(aw / (bw * 512), ah / (bh * 512)))
    // the city: about 12 km across on a laptop, 6 km on a phone
    const span = W >= 900 ? 12000 : 6000
    zK = Math.log2((EARTH_M * Math.cos((OFFICE[1] * Math.PI) / 180) * (W - padK.left - padK.right)) / (512 * span))
    lastKey = ''
  }
  map.on('resize', fit)
  fit()

  const view = (t: number) => {
    // Andhra: a slow push-in while the clouds clear, a short hold, then the flight to the office
    const ta = out(clamp(t / 0.36))
    const tk = inOut(clamp((t - 0.42) / 0.58))
    const zoom = lerp(zA - 0.55, zA, ta) + (zK - zA) * tk
    // the office glides to the centre: its screen offset shrinks while the zoom grows (a smooth "fly to")
    const m = ramp(tk, 0, 0.75)
    const k = (1 - m) * Math.pow(2, zA - zoom)
    const px = mx(OFFICE[0])
    const py = my(OFFICE[1])
    const cx = px - (px - mx(cA[0])) * k
    const cy = py - (py - my(cA[1])) * k
    const key = `${zoom.toFixed(4)}|${cx.toFixed(7)}|${cy.toFixed(7)}`
    if (key === lastKey) return
    lastKey = key
    const kp = ramp(tk, 0.25, 1)
    const padding = {
      top: lerp(padA.top, padK.top, kp),
      bottom: lerp(padA.bottom, padK.bottom, kp),
      left: lerp(padA.left, padK.left, kp),
      right: lerp(padA.right, padK.right, kp),
    }
    map.jumpTo({ zoom, center: [lngOf(cx), latOf(cy)], padding })
    // labels by zoom: the state from afar, "KAKINADA" on the way, our name in the city
    stateEl.style.opacity = String(1 - ramp(zoom, zA + 1.1, zA + 2))
    cityEl.style.opacity = String(1 - ramp(zoom, 10.2, 11))
    brandEl.style.opacity = String(ramp(zoom, 10.4, 11.2))
    pin.getElement().style.setProperty('--mk-s', (0.9 + 0.3 * ramp(zoom, 8, 12)).toFixed(3))
  }
  view(0)

  // warm the cache for the city view (EOX tiles are cached for a week), so the landing is sharp
  map.once('idle', () => {
    for (let z = 10; z <= 14; z++) {
      const n = 2 ** z
      const tx = Math.floor(mx(OFFICE[0]) * n)
      const ty = Math.floor(my(OFFICE[1]) * n)
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const i = new Image()
          i.crossOrigin = 'anonymous'
          i.src = `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${ty + dy}/${tx + dx}.jpg`
        }
    }
  })

  return {
    view,
    setPadding: (p) => {
      if (p.top === padK.top && p.bottom === padK.bottom && p.left === padK.left && p.right === padK.right) return
      padK = p
      fit()
    },
    setLabels,
    destroy: () => {
      state.remove()
      pin.remove()
      map.remove()
    },
  }
}
