import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const FEATURES = ["tonight", "companion", "integrations", "recommender", "rooms"];

// Features talk only through @/lib/contracts (spec §4 rule 3).
const featureBoundaries = FEATURES.map((name) => ({
  files: [`src/features/${name}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{
        group: ["@/features/*", `!@/features/${name}`, `!@/features/${name}/**`, "**/features/*"],
        message: "Features may not import each other. Go through @/lib/contracts.",
      }],
    }],
  },
}));

const sharedMayNotImportFeatures = {
  files: ["src/lib/**/*.{ts,tsx}", "src/ui/**/*.{ts,tsx}", "src/shell/**/*.{ts,tsx}"],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{ group: ["@/features/*", "**/features/*"], message: "Shared code must not depend on features." }],
    }],
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  ...featureBoundaries,
  sharedMayNotImportFeatures,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "src/lib/supabase/database.types.ts", "playwright-report/**", "test-results/**"]),
]);
