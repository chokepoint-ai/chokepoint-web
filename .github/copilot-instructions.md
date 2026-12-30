# Istruzioni di Revisione PR — ChokePoint AI Frontend

## Italiano
- **Zero segreti o chiavi:** nessuna API key, token, `.env` o credenziale nel codice o negli artifact statici.
- **Zero `any` in TypeScript:** mantenere `strict: true` e `noImplicitAny: true`; usare tipi espliciti o `unknown` con type guard.
- **BYOK solo lato server:** il front-end non deve mai ricevere, salvare in chiaro o mostrare chiavi BYOK (solo ultimi 4 caratteri e stato).
- **Nessun URL o host interno:** nessun riferimento a reti private, IP interni o infrastruttura non pubblica.
- **Test obbligatori:** ogni modifica deve includere test unitari (`npm test`) e/o E2E Playwright.
- **Conventional Commits & Accessibilità:** commit atomici (`feat:`, `fix:`, `ci:`, `docs:`, `test:`), attributi `aria-*` e contrasto adeguato.

## English (Short)
- Never commit secrets, keys, `.env` files, or internal hostnames/URLs.
- Never use `any` in TypeScript (`strict: true`).
- The frontend must never receive or display plaintext BYOK credentials (only `key_last4` and `key_status`).
- Require unit/E2E tests for every behavioral change, accessible markup, and Conventional Commits.
