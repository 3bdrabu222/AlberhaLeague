import type { Config } from 'tailwindcss'

const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./src/components/**/*.{ts,tsx}', './src/app/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Match-night tokens, defined for both themes in globals.css
        ground: v('ground'),
        panel: v('panel'),
        raise: v('raise'),
        line: v('line'),
        ink: v('ink'),
        mute: v('mute'),
        lime: v('lime'),
        'on-lime': v('on-lime'),
        gold: v('gold'),
        up: v('up'),
        down: v('down'),
        // Used by the admin page
        primary: { DEFAULT: '#15803D', dark: '#166534', light: '#22C55E' },
        dark: { bg: '#06120C', card: '#0D1F16', hover: '#163022' },
      },
      fontFamily: {
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-body)', 'sans-serif'],
        score: ['var(--font-score)', 'var(--font-body)', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
export default config
