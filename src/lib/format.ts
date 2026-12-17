const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
/** ₹4,999 / ₹1,50,000 (Indian grouping) */
export const inr = (n: number) => `₹${fmt.format(n)}`
export const num = (n: number) => fmt.format(n)
export const pad2 = (n: number) => String(n).padStart(2, '0')
