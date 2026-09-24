import { fileURLToPath } from "node:url";
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const repoRoot = fileURLToPath(new URL(".", import.meta.url));

// Each feature owns its folder plus its app routes (spec §4).
const FEATURE_PATHS = {
  tonight: ["src/features/tonight", "src/app/page.tsx", "src/app/api/tonight"],
  companion: ["src/features/companion", "src/app/library", "src/app/api/library"],
  integrations: ["src/features/integrations", "src/app/settings/connections", "src/app/api/integrations"],
  recommender: ["src/features/recommender", "src/app/api/recommend"],
  rooms: ["src/features/rooms", "src/app/room", "src/app/api/rooms"],
};
const FEATURES = Object.keys(FEATURE_PATHS);

// Features talk only through @/lib/contracts (spec §4 rule 3). import/no-restricted-paths works on
// resolved paths, so it catches aliased and relative imports alike. The plugin is registered by
// eslint-config-next.
const featureBoundaries = {
  files: ["src/**/*.{ts,tsx}"],
  rules: {
    "import/no-restricted-paths": ["error", {
      basePath: repoRoot,
      zones: FEATURES.map((name) => ({
        target: FEATURE_PATHS[name],
        from: FEATURES.filter((other) => other !== name).map((other) => `src/features/${other}`),
        message: "Features may not import each other. Go through @/lib/contracts.",
      })),
    }],
  },
};

const sharedMayNotImportFeatures = {
  files: ["src/lib/**/*.{ts,tsx}", "src/ui/**/*.{ts,tsx}", "src/shell/**/*.{ts,tsx}"],
  // The wiring points: Wave 2 swaps these to feature implementations.
  ignores: ["src/lib/contracts/registry.ts", "src/lib/contracts/components.tsx"],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{ group: ["@/features/*", "**/features/*"], message: "Shared code must not depend on features." }],
    }],
  },
};

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  featureBoundaries,
  sharedMayNotImportFeatures,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts", "src/lib/supabase/database.types.ts", "playwright-report/**", "test-results/**"]),
]);
