import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // NestJS injection and DTO validation rely on decorator metadata.
  plugins: [swc.vite({ module: { type: 'es6' } })],
});
