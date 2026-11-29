/** Every colour is a CSS variable from src/index.css (the DASH-6 mockup tokens). */
import animate from 'tailwindcss-animate';

const v = (name) => `var(--${name})`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Panel backgrounds (Liquid Glass aware). Lanes use ONLY these for surfaces.
        panel: v('panel'),
        'panel-2': v('panel-2'),
        pane: v('pane'),
        sidebar: v('sidebar'),
        toolbar: v('toolbar'),
        // Solid tokens
        bg: v('bg'),
        surface: v('surface'),
        'surface-2': v('surface-2'),
        'surface-3': v('surface-3'),
        line: v('line'),
        'line-strong': v('line-strong'),
        fg: v('text'),
        muted: v('muted'),
        faint: v('faint'),
        accent: v('accent'),
        'accent-ink': v('accent-ink'),
        'accent-text': v('accent-text'),
        green: v('green'),
        amber: v('amber'),
        red: v('red'),
        blue: v('blue'),
        violet: v('violet'),
        grey: v('grey'),
        fill: v('fill'),
        'fill-strong': v('fill-strong'),
        'seg-on': v('seg-on'),
        // shadcn semantic names mapped onto the same tokens
        background: v('bg'),
        foreground: v('text'),
        card: { DEFAULT: v('panel'), foreground: v('text') },
        popover: { DEFAULT: v('popover'), foreground: v('text') },
        primary: { DEFAULT: v('accent'), foreground: v('accent-ink') },
        secondary: { DEFAULT: v('fill'), foreground: v('text') },
        destructive: { DEFAULT: v('red'), foreground: '#ffffff' },
        border: v('line'),
        input: v('fill'),
        ring: v('accent-text'),
        'muted-foreground': v('muted'),
      },
      borderRadius: { lg: '14px', md: '10px', sm: '7px', xl: '20px', '2xl': '24px' },
      fontFamily: { sans: v('sans'), mono: v('mono') },
      boxShadow: { pop: v('shadow') },
      keyframes: {
        pulse2: { '0%,100%': { opacity: '1' }, '50%': { opacity: '.45' } },
      },
      animation: { pulse2: 'pulse2 2.4s ease-in-out infinite' },
    },
  },
  plugins: [animate],
};
