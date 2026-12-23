/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ground: '#F2F5F5', surface: '#FFFFFF', sunk: '#E8EEEE', line: '#D3DDDD', control: '#6F858A',
        ink: { DEFAULT: '#10292E', 2: '#45595D', disabled: '#5C6F73' },
        petrol: { DEFAULT: '#0B5C66', hover: '#084A53', active: '#06383F', tint: '#D5E9EA' },
        kept: '#B9C7C8',
        danger: { DEFAULT: '#A8281E', tint: '#FBEAE8' },
        warn: { DEFAULT: '#7A4B00', tint: '#FCF0D9' },
      },
      fontFamily: {
        sans: ['"Schibsted Grotesk"', 'system-ui', 'sans-serif'],
        mono: ['"Spline Sans Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        sheet: '0 1px 2px rgb(16 41 46 / .06), 0 12px 32px -16px rgb(16 41 46 / .18)',
        dialog: '0 24px 64px -16px rgb(16 41 46 / .35)',
      },
      transitionTimingFunction: { out: 'cubic-bezier(0.23, 1, 0.32, 1)' },
    },
  },
  plugins: [],
};
