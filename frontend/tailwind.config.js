/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#3865B0',
          50: 'rgb(var(--th-surface-alt) / <alpha-value>)',
          100: 'rgb(var(--th-border) / <alpha-value>)',
          200: '#D5E2F4',
          300: '#A9C3E7',
          400: '#6F9FD8',
          500: '#3865B0',
          600: '#2F579B',
          700: '#264987',
          800: '#1E3B73',
          900: '#172F5B',
        },
        secondary: {
          DEFAULT: '#4792CF',
          light: '#8BBCE4',
          dark: '#347CB8',
        },
        accent: {
          DEFAULT: '#6DC283',
          dark: '#53A96A',
        },
        surface: '#F4F7FA',
        ink: 'rgb(var(--th-text) / <alpha-value>)',
        link: 'rgb(var(--th-link) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,46,86,0.06), 0 4px 12px rgba(16,46,86,0.06)',
      },
      borderRadius: {
        xl2: '1rem',
      },
      typography: {
        DEFAULT: {
          css: {
            '--tw-prose-body': '#2C2C2C',
            '--tw-prose-headings': '#2C2C2C',
            '--tw-prose-links': '#1A4D8F',
            '--tw-prose-bold': '#2C2C2C',
            '--tw-prose-bullets': '#1A4D8F',
            '--tw-prose-quotes': '#2C2C2C',
            '--tw-prose-quote-borders': '#D1E1F3',
            maxWidth: 'none',
            fontFamily: 'Inter, system-ui, sans-serif',
            h3: { fontFamily: '"Space Grotesk", Inter, sans-serif', fontWeight: 600, marginTop: '2em' },
            p: { lineHeight: '1.75' },
            'p + p': { marginTop: '1.25em' },
          },
        },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
