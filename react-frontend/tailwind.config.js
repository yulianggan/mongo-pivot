/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#f8fafc',
        card: '#ffffff',
        muted: '#64748b',
        'hl-row': '#f1f5f9',
        'hl-col': '#e2e8f0',
        'hl-hit': '#dbeafe',
      },
      fontFamily: {
        sans: ['system-ui', 'Segoe UI', 'Roboto', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}