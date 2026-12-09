import type { Config } from "tailwindcss";

/**
 * "Secure Digital Democracy" design tokens.
 * Surfaces are near-black neutrals; emerald is the primary accent (live, verified, success) and cyan the
 * secondary (blockchain, transactions). Amber and red are reserved for warnings and errors.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#08090A", // page background
        panel: "#111113", // sidebar, large containers
        surface: "#18181B", // solid surfaces: modals, inputs
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.05)",
        glow: "0 0 28px -6px rgba(16, 185, 129, 0.55)",
      },
    },
  },
  plugins: [],
};

export default config;
