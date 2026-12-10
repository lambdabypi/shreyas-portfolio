// tailwind.config.js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./public/index.html"
  ],
  theme: {
    extend: {
      // Used by the section fade (`duration-800`), which matches changeSection's 800ms delay.
      transitionDuration: { 800: '800ms' },
    },
  },
  plugins: [],
}