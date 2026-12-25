/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        rn: {
          bg: 'var(--rn-bg)',
          surface: 'var(--rn-surface)',
          card: 'var(--rn-card)',
          cardHover: 'var(--rn-card-hover)',
          border: 'var(--rn-border)',
          text: 'var(--rn-text)',
          muted: 'var(--rn-muted)',
          blue: '#2563EB',
          red: '#EF4444',
          green: '#10B981',
          amber: '#F59E0B',
          cyan: '#06B6D4',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Manrope', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        rn: '12px',
        'rn-lg': '16px',
      },
    },
  },
  plugins: [],
};
