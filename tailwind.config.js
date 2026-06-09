/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        ink: "#111111",
        cloud: "#f5f5f4",
        flame: "#ef4444",
        background: "#0a0a0a",
        surface: "#141414",
        "surface-container": "#221f19",
        "surface-container-high": "#2d2a23",
        "surface-container-low": "#1e1b15",
        primary: "#e6c364",
        "primary-container": "#c9a84c",
        "on-surface": "#e9e1d7",
        "on-surface-variant": "#d0c5b2",
        "on-secondary-container": "#bab8b7",
        "outline-variant": "#4d4637",
        error: "#ffb4ab",
        "error-container": "#93000a",
      }
    }
  },
  plugins: []
};
