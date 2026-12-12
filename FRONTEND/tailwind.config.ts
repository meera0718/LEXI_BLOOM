import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./index.html",
    "./src/**/*.{ts,tsx}",
    "../BLOOM_READER/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_SIMPLIFY/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_VOICE/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_VISUAL/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_QUIZ/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_WORDS/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_NOTES/frontend/src/**/*.{ts,tsx}",
    "../BLOOM_LENS/frontend/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bloom: {
          cream: "#FFF8EE",
          paper: "#FFFDF9",
          sand: "#F3EDF6",
          sky: "#DCECF7",
          lavender: "#EAE2F5",
          sage: "#A8CBBE",
          teal: "#4F7D72",
          "teal-dark": "#3D6A60",
          "teal-soft": "#DCECF7",
          ink: "#384553",
          muted: "#5A6776",
          border: "#D4DFD9",
          amber: "#9A6732",
        },
      },
      fontFamily: {
        sans: [
          "Atkinson Hyperlegible",
          "Lexend",
          "Verdana",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
