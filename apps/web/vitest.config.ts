import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@analysoft/core': path.resolve(__dirname, '../../packages/core/src/index.ts'),
      '@analysoft/types': path.resolve(__dirname, '../../packages/types/src/index.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    include: [
      'src/components/__tests__/**/*.test.{ts,tsx}',
      'src/components/{neural,binary,advisor,uml}/__tests__/**/*.test.{ts,tsx}',
    ],
    coverage: {
      provider: 'v8',
      include: ['src/components/neural/**/*.{ts,tsx}'],
      exclude: [
        'src/components/neural/__tests__/**',
        'src/components/neural/neural-theme.ts',
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
  },
});

