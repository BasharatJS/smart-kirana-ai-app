/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' (not 'media') — NativeWind on web throws if the color scheme is set while in media mode.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // DukaanSaathi brand: haldi (turmeric) saffron + kirana green
        brand: {
          50: '#FFF8EB',
          100: '#FEEBC8',
          500: '#F59E0B',
          600: '#D97706',
          700: '#B45309',
        },
        khata: {
          credit: '#DC2626', // udhaar due
          paid: '#16A34A', // payment received
        },
        ink: '#1C1917',
      },
    },
  },
  plugins: [],
};
