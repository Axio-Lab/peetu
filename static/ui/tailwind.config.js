/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["IBM Plex Sans", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "monospace"],
      },
      fontSize: {
        xs: ["0.8125rem", { lineHeight: "1.4" }],
        sm: ["1rem", { lineHeight: "1.5" }],
        base: ["1.0625rem", { lineHeight: "1.5" }],
        lg: ["1.25rem", { lineHeight: "1.3" }],
        xl: ["1.5rem", { lineHeight: "1.2" }],
        "2xl": ["2rem", { lineHeight: "1.1", letterSpacing: "-0.015em" }],
      },
      fontWeight: {
        semibold: "500",
        bold: "500",
      },
      colors: {
        border: "var(--line-soft)",
        input: "var(--line)",
        ring: "var(--accent)",
        background: "var(--bg)",
        foreground: "var(--text)",
        primary: { DEFAULT: "var(--accent)", foreground: "var(--on-accent)" },
        secondary: { DEFAULT: "var(--surface-sunk)", foreground: "var(--text)" },
        muted: { DEFAULT: "var(--surface-sunk)", foreground: "var(--text-muted)" },
        accent: { DEFAULT: "var(--surface-sunk)", foreground: "var(--text)" },
        destructive: { DEFAULT: "var(--danger)", foreground: "var(--on-accent)" },
        card: { DEFAULT: "var(--surface)", foreground: "var(--text)" },
        success: "var(--success)",
        warning: "var(--attention)",
        ink: "var(--text)",
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "var(--radius-sm)",
        sm: "2px",
      },
      transitionDuration: {
        DEFAULT: "180ms",
      },
    },
  },
  plugins: [],
};
