module.exports = {
  prefix: 'as-',
  important: '#agentsurge-app',
  content: ['./src/**/*.{js,jsx}'],
  corePlugins: {
    preflight: false,
  },
  theme: {
    extend: {
      colors: {
        wp: {
          blue: '#2271b1',
          'blue-hover': '#135e96',
          green: '#00a32a',
          red: '#d63638',
          gray: {
            50: '#f6f7f7',
            100: '#f0f0f1',
            200: '#dcdcde',
            300: '#c3c4c7',
            400: '#8c8f94',
            500: '#50575e',
            600: '#3c434a',
            700: '#2c3338',
            800: '#1d2327',
            900: '#101517',
          },
        },
      },
    },
  },
  plugins: [],
};
