/** Demo catalogue for /demo/fashion. Photos: Unsplash (free licence), hot-linked at display size. */
export type Product = {
  id: string
  name: string
  price: number
  rating: number
  photo: string
  desc: string
  colors: string[]
}

const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=75`

export const PRODUCTS: Product[] = [
  { id: 'summer', name: 'Summer Cloths', price: 1299, rating: 4.5, photo: u('photo-1515886657613-9f3515b0c78f'), desc: 'Light, breathable cotton set for hot days. Relaxed fit, soft brushed finish, easy to layer.', colors: ['#f2c230', '#141414', '#67c6cf'] },
  { id: 'winter', name: 'Winter Cloths', price: 2199, rating: 4.5, photo: u('photo-1520975954732-35dd22299614'), desc: 'Heavyweight layered look for the cold. Water-repellent outer shell with a warm fleece lining.', colors: ['#141414', '#c9622d', '#f6f6f6'] },
  { id: 'shorts', name: 'Modern Shorts', price: 1699, rating: 4.0, photo: u('photo-1562157873-818bc0726f68'), desc: 'Everyday streetwear pair with a clean drop. Mid-weight cotton, deep pockets, no-fuss fit.', colors: ['#f6f6f6', '#141414', '#3a72f5'] },
  { id: 'woolan', name: 'Woolan Fashion', price: 2799, rating: 4.5, photo: u('photo-1479064555552-3ef4979f8908'), desc: 'Soft wool-blend knit made for layering. Oversized shoulders, ribbed cuffs, warm without the weight.', colors: ['#e4312b', '#f6f6f6', '#17a7b5'] },
  { id: 'jogger', name: 'Jogger Outfit', price: 3499, rating: 4.5, photo: u('photo-1509631179647-0177331693ae'), desc: 'Matching jogger set in brushed French terry. Tapered leg, elastic waist, built for all-day comfort.', colors: ['#17a7b5', '#141414', '#f2c230'] },
  { id: 'model', name: 'Model Outfit', price: 2499, rating: 4.0, photo: u('photo-1521341957697-b93449760f30'), desc: 'Statement graphic tee with a relaxed cut. Pre-washed cotton that keeps its shape wash after wash.', colors: ['#141414', '#f6f6f6', '#e79fb6'] },
]

export const SIZES = ['S', 'M', 'L', 'XL', '2XL']

export const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`

export const srcSet = (photo: string, w: number) => ({
  src: `${photo}&w=${w}&h=${Math.round(w * 1.333)}`,
  srcSet: `${photo}&w=${w}&h=${Math.round(w * 1.333)} 1x, ${photo}&w=${w * 2}&h=${Math.round(w * 2.666)} 2x`,
})
