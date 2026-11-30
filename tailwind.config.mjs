import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        space: "#050508",
        midnight: "#080F24",
        electric: "#397BFF",
        platinum: "#C8CDD5",
        gold: "#D4AF37",
        pure: "#FFFFFF",
      },
      fontFamily: {
        display: ["var(--font-space-grotesk)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      backgroundImage: {
        "radial-electric":
          "radial-gradient(circle at 50% 50%, rgba(57, 123, 255, 0.16), transparent 65%)",
        "radial-gold":
          "radial-gradient(circle at 50% 50%, rgba(212, 175, 55, 0.14), transparent 65%)",
      },
      animation: {
        "spin-slow": "spin 24s linear infinite",
        "spin-reverse": "spin 36s linear infinite reverse",
        "pulse-glow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },
    },
  },
  plugins: [],
};

export default config;
