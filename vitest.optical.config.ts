import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/opticalPhotonics.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/kernel/opticalPhotonics.ts'],
      reporter: ['text', 'json-summary', 'lcov'],
      reportsDirectory: './coverage/optical',
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100,
      },
    },
  },
});
