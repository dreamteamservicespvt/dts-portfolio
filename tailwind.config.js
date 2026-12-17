/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', '"SF Pro Text"', '"Inter Variable"', 'Inter', '"Noto Sans Telugu Variable"', '"Noto Sans Telugu"', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: { DEFAULT: 'rgb(var(--ink) / <alpha-value>)', 2: 'rgb(var(--ink-2) / <alpha-value>)', 3: 'rgb(var(--ink-3) / <alpha-value>)' },
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: { DEFAULT: 'rgb(var(--surface) / <alpha-value>)', 2: 'rgb(var(--surface-2) / <alpha-value>)' },
        line: 'rgb(var(--line) / <alpha-value>)',
        accent: { DEFAULT: 'rgb(var(--accent) / <alpha-value>)', ink: 'rgb(var(--accent-ink) / <alpha-value>)' },
        wa: { DEFAULT: '#0B8045', glyph: '#25D366' },
      },
      borderRadius: { '4xl': '2rem', '5xl': '2.5rem' },
      boxShadow: {
        card: '0 1px 1px rgb(0 0 0 / 0.03), 0 4px 12px -2px rgb(16 24 40 / 0.06), 0 16px 40px -12px rgb(16 24 40 / 0.10)',
        lift: '0 2px 4px rgb(0 0 0 / 0.04), 0 12px 28px -6px rgb(16 24 40 / 0.14), 0 36px 72px -24px rgb(16 24 40 / 0.22)',
        glow: '0 10px 30px -8px rgb(var(--accent) / 0.45)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(0.23, 1, 0.32, 1)', 'in-out-strong': 'cubic-bezier(0.77, 0, 0.175, 1)' },
    },
  },
  plugins: [],
}
