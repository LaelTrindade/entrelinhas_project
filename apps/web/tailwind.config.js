/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          primary: '#174A68',
          secondary: '#286C8B',
          light: '#EAF3F8',
        },
        surface: {
          bg: '#F7F9FC',
          card: '#FFFFFF',
        },
        ink: {
          primary: '#263746',
          secondary: '#718096',
        },
        status: {
          success: '#27865B',
          warning: '#D99A32',
          danger: '#D9534F',
        },
      },
    },
  },
  plugins: [],
};