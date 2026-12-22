/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        nabd: {
          green: '#0FA968',
          greenDark: '#0A7D4D',
          red: '#E5254B',
          ink: '#0F1E2E',
          bg: '#F5F7FA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Tahoma', 'system-ui', 'sans-serif'],
        arabic: ['Tahoma', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};