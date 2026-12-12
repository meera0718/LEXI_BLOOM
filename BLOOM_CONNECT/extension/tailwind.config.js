/** @type {import('tailwindcss').Config} */
export default {
  content: ["./popup.html", "./sidepanel.html", "./options.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bloom: {
          cream: "#FFF8EE",
          paper: "#FFFDF9",
          sand: "#F3ECE0",
          sky: "#DCECF7",
          lavender: "#EAE2F5",
          sage: "#A8CBBE",
          teal: "#719D91",
          "teal-dark": "#384553",
          "teal-action": "#2E5E56",
          "teal-soft": "#E6F3F2",
          ink: "#384553",
          muted: "#566675",
          border: "#D8D1C5",
          amber: "#B45309",
        },
      },
      fontFamily: {
        sans: ["Atkinson Hyperlegible", "Lexend", "Verdana", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
