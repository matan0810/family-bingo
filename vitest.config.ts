import { defineConfig } from 'vitest/config';

// The app's own unit tests (tests/unit) still run on node:test until the move to TypeScript.
export default defineConfig({ test: { include: ['scripts/**/*.test.ts'] } });
