/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        coral: {
          400: '#f09070',
          500: '#e87952',
          600: '#d4623d',
        },
        amber: {
          400: '#f0b861',
        },
        surface: {
          50: '#1a1917',
          100: '#151413',
          200: '#111110',
          900: '#0a0a0a',
        },
      },
    },
  },
  plugins: [],
};
