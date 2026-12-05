# Junie guidelines for Hold the Line
- TypeScript strict, Vite, Vitest. No runtime dependencies. No network calls. No Math.random inside src/sim.
- Do not touch files outside the task. Keep the sim pure and deterministic.
- Run `npx vitest run` and `npx tsc --noEmit` before finishing.
