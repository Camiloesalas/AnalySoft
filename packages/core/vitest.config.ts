import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/neural/**/*.ts', 'src/advisor/**/*.ts', 'src/uml/**/*.ts'],
      exclude: [
        'src/neural/index.ts',
        'src/neural/neural-types.ts',
        'src/advisor/index.ts',
        'src/advisor/advisor-types.ts',
        'src/uml/index.ts',
        'src/uml/uml-types.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 80,
        statements: 80,
      },
    },
  },
});

