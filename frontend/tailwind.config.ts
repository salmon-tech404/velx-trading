import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      borderRadius: {
        pill: "9999px",
        "card-lg": "24px",
        "card-md": "16px",
        "card-sm": "8px",
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        subtle: "0 2px 8px rgba(0, 0, 0, 0.04)",
        card: "0 8px 24px rgba(0, 0, 0, 0.06)",
        floating: "0 16px 48px rgba(0, 0, 0, 0.16)",
        "glow-yellow": "0 0 20px rgba(240, 185, 11, 0.25)",
        "glow-green": "0 0 20px rgba(14, 203, 129, 0.25)",
        "glow-red": "0 0 20px rgba(246, 70, 93, 0.25)",
      },
      colors: {
        border: "hsl(var(--border))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        success: "hsl(var(--success))",
        danger: "hsl(var(--danger))",
        warning: "hsl(var(--warning))",
        info: "hsl(var(--info))",
        brand: {
          yellow: "#F0B90B",
          "yellow-hover": "#FCD535",
          "yellow-active": "#D9A70A",
          dark: "#0B0E11",
          "card-dark": "#181A20",
          "slate-dark": "#1E2329",
          "border-dark": "#2B313A",
        },
        financial: {
          up: "#0ECB81",
          "up-hover": "#2CD993",
          down: "#F6465D",
          "down-hover": "#FA6B7E",
          warning: "#F0B90B",
        },
      },
      fontSize: {
        "3xs": ["0.625rem", { lineHeight: "0.875rem" }], // 10px (standardized minimum)
        "2xs": ["0.625rem", { lineHeight: "0.875rem" }], // 10px
        "display-hero": ["4.5rem", { lineHeight: "1.1", letterSpacing: "-0.03em" }],
        "display-mobile": ["2.75rem", { lineHeight: "1.15", letterSpacing: "-0.02em" }],
        h1: ["3.25rem", { lineHeight: "1.15", letterSpacing: "-0.025em" }],
        h2: ["2.25rem", { lineHeight: "1.2", letterSpacing: "-0.02em" }],
        h3: ["1.625rem", { lineHeight: "1.25", letterSpacing: "-0.01em" }],
        "body-lead": ["1.25rem", { lineHeight: "1.5", letterSpacing: "0" }],
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        serif: ["Inter", "system-ui", "sans-serif"],
        mono: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
} satisfies Config;
