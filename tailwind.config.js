/** Tailwind CLI: замінює cdn.tailwindcss.com. Збирає лише ті класи, що є в HTML і JS. */
module.exports = {
  darkMode: ['selector', 'html[data-theme="dark"]'], // dark: працює разом з перемикачем теми (data-theme на <html>)
  content: ["./*.html", "./js/**/*.js"],
  theme: {
    extend: {
      colors: {
        page: "rgb(var(--c-page) / <alpha-value>)",
        tint: "rgb(var(--c-tint) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        dark: "rgb(var(--c-dark) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        primary: "rgb(var(--c-primary) / <alpha-value>)",
        "primary-hover": "rgb(var(--c-primary-hover) / <alpha-value>)",
        warning: "rgb(var(--c-warning) / <alpha-value>)",
        danger: "rgb(var(--c-danger) / <alpha-value>)",
        "input-border": "rgb(var(--c-input-border) / <alpha-value>)",
      },
      fontFamily: {
        display: ['"Cormorant Garamond"', "Georgia", "serif"],
        ui: ["Inter", "system-ui", "sans-serif"],
      },
      boxShadow: { card: "0 2px 8px rgba(92, 58, 66, 0.08)" },
    },
  },
};
