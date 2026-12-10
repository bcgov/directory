/**
 * Loads backend/.env.local for local development, if it exists. Imported
 * first in main.ts so the values are in place before any module reads them.
 *
 * Variables already set in the environment win (docker compose, OpenShift),
 * so the file only fills gaps. Deployed images never contain it.
 */
try {
  process.loadEnvFile('.env.local')
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
}
