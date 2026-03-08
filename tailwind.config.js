/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}", // Include all React components
  ],
  theme: {
    extend: {
      colors: {
        // You can customize these or add more
        primary: "#4F46E5", // Indigo
        secondary: "#F59E0B", // Amber
        success: "#16A34A", // Green
        danger: "#DC2626", // Red
        background: "#F1F5F9", // Slate-50
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui"],
        mono: ["Fira Code", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
