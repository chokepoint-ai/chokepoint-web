---
applyTo: "src/**/*.{ts,tsx}"
---
- Enforce strict TypeScript with zero `any` (`noImplicitAny: true`).
- Never hardcode backend URLs; always read from `src/lib/config.ts`.
- Never log or render plaintext BYOK credentials in UI components.
