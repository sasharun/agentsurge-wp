module.exports = {
  prefix: 'as-',
  important: '#agentsurge-app',
  content: [ './src/**/*.{js,jsx}' ],
  corePlugins: { preflight: false },
  theme: {
    extend: {
      colors: {
        // Legacy WP colors (kept for any un-migrated classes).
        wp: {
          blue: '#2271b1',
          'blue-hover': '#135e96',
          green: '#00a32a',
          red: '#d63638',
          gray: {
            50: '#f6f7f7', 100: '#f0f0f1', 200: '#dcdcde',
            300: '#c3c4c7', 400: '#8c8f94', 500: '#50575e',
            600: '#3c434a', 700: '#2c3338', 800: '#1d2327', 900: '#101517',
          },
        },
        // New Vercel/Linear neutral scale.
        neutral: {
          0:   '#FFFFFF',
          50:  '#FAFAFA',
          100: '#F5F5F5',
          200: '#E5E5E5',
          300: '#D4D4D4',
          400: '#A3A3A3',
          500: '#737373',
          600: '#525252',
          700: '#404040',
          800: '#262626',
          900: '#171717',
          950: '#0A0A0A',
        },
        green:  { 100: '#DCFCE7', 500: '#16A34A' },
        amber:  { 50: '#FFFBEB', 500: '#F59E0B' },
        red:    { 500: '#DC2626' },
      },
      fontFamily: {
        mono: [ '"SF Mono"', '"Fira Code"', '"Fira Mono"', 'Consolas', 'monospace' ],
      },
      fontSize: {
        '2xs': [ '11px', { lineHeight: '1.4', letterSpacing: '0.06em' } ],
      },
    },
  },
  plugins: [],
};
