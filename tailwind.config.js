module.exports = {
  content: ['./index.html', './js/**/*.js'],
  theme: {
    extend: {
      fontFamily: { sans: ['Cairo', 'sans-serif'] },
      colors: {
        brand: { 50: '#f0fdfa', 100: '#ccfbf1', 200: '#99f6e4', 500: '#14b8a6', 600: '#0d9488', 700: '#0f766e', 800: '#115e59', 900: '#134e4a' },
        gold: { 300: '#e7ce8b', 400: '#d9b45b', 500: '#c9a227', 600: '#a9861f', 700: '#86691a' },
      },
    },
  },
  plugins: [],
};
