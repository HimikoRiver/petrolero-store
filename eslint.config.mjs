import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Keep the upstream QR implementation intact; app code remains fully checked.
  { files: ["src/lib/vendor/qrcodegen.ts"], rules: {"@typescript-eslint/no-namespace":"off", "prefer-const":"off", "@typescript-eslint/no-unused-vars":"off"} },
  // Three.js uniforms are mutable GPU resources, not React state.
  { files: ["src/features/home/hero/OilVideoSurface.tsx"], rules: {"react-hooks/immutability":"off"} },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    ".next-before-reliability/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
