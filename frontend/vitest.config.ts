import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// https://vitejs.dev/config/
export default defineConfig({
  // Keep unit tests hermetic: never pick up a developer's .env.local (src/test has no env files).
  envDir: fileURLToPath(new URL('./src/test', import.meta.url)),
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    // Required by env.ts (no default); set here because env files are not read
    env: { VITE_KEYCLOAK_CLIENT_ID: 'test-client-id' },
    exclude: ['**/node_modules/**', '**/e2e/**'],
    globals: true,
    environment: 'jsdom',
    setupFiles: 'src/test-setup.ts',
    // you might want to disable it, if you don't have tests that rely on CSS
    // since parsing CSS is slow
    css: false,
    coverage: {
      reporter: ['lcov', 'text-summary', 'text', 'json', 'html'],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/coverage/**',
        '**/*.config.*',
        'src/routeTree.gen.ts', // Auto-generated file
        'src/**/*.test.ts',
        'src/**/*.spec.ts',
        'src/**/*.test.tsx',
        'src/**/*.spec.tsx',
        'src/__tests__/**',
      ],
    },
  },
})
