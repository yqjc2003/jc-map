import { FlatCompat } from "@eslint/eslintrc";
import { fileURLToPath } from "node:url";

const compat = new FlatCompat({ baseDirectory: fileURLToPath(new URL(".", import.meta.url)) });

const config = [
  { ignores: [".next/**", "public/maplibre/**", "build/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals"),
  ...compat.extends("next/typescript").map(config => ({ ...config, files: ["**/*.{ts,tsx}"] })),
];

export default config;
