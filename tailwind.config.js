/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Baloo 2"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      colors: {
        felt: { 900: '#0b2a22', 800: '#0f3b2f', 700: '#145040' },
      },
      keyframes: {
        shake: {
          '0%,100%': { transform: 'translateX(0)' },
          '20%,60%': { transform: 'translateX(-6px)' },
          '40%,80%': { transform: 'translateX(6px)' },
        },
        glow: {
          '0%,100%': { boxShadow: '0 0 0 3px rgba(250,204,21,.9), 0 0 18px 4px rgba(250,204,21,.45)' },
          '50%': { boxShadow: '0 0 0 3px rgba(250,204,21,.5), 0 0 8px 2px rgba(250,204,21,.2)' },
        },
      },
      animation: {
        shake: 'shake .4s ease-in-out',
        glow: 'glow 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
