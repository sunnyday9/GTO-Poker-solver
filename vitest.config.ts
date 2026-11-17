import {defineConfig} from 'vitest/config';

// Archived validation sources are immutable evidence, not runnable suites.
// Discover the project's maintained tests without traversing output snapshots.
export default defineConfig({test:{include:['tests/**/*.test.ts','tests/**/*.test.tsx']}});
