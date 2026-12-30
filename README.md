# ChokePoint AI - Front-end

Front-end di ChokePoint AI, un assistente AI per solopreneur e microimprese.

Questo repository contiene l'interfaccia web statica Next.js (export statico) del progetto.

## Stato

Progetto in fase di sviluppo iniziale.

## Architettura UI (3 Pannelli)
1. **Bottleneck Mapper** (sinistra): 4 fasi del funnel, un solo collo di bottiglia attivo, Unit Economics e configurazione LLM **BYOK** (la credenziale è cifrata e gestita esclusivamente dal backend; il front-end non riceve né mostra mai chiavi in chiaro).
2. **Stream Orchestrator** (centro): massimo 3 tab attivi, blocco azioni dispersive, card didattica Skill-Up (`strategic_rationale`).
3. **Ispettore Proof Artifact** (destra): Diff Viewer, Tabella Unit Economics e approvazione umana esplicita.

## Avvio in locale
```bash
cp .env.example .env.local
npm install
npm run dev
```

## Build statica & Test
```bash
npm test              # Test unitari (Node test runner)
npm run typecheck     # TypeScript strict (zero any)
npm run build         # Export statico in out/
npx playwright test   # Test E2E su out/ con API simulate
```

## Variabili d'ambiente, Hosting & Dominio
- `NEXT_PUBLIC_API_BASE_URL`: URL base del backend API (vuoto = percorso relativo `/api` sullo stesso host Firebase Hosting; `http://127.0.0.1:8000` solo in sviluppo locale).
- **Hosting & Dominio:** il sito statico (`out/`) è servito da **Firebase Hosting** alla radice `/` sul dominio `chokepoint-ai.lucasacchi.net` (e sull'indirizzo di sviluppo `chokepoint-ai-dev.web.app`). Gli header di sicurezza risiedono esclusivamente in `firebase.json` (nessun deploy su GitHub Pages, nessuna regola Cloudflare). Il deploy live su `main` e le anteprime temporanee delle PR avvengono via GitHub Actions tramite Workload Identity Federation (nessuna chiave JSON).

## Licenza

Tutti i diritti sono riservati. Il codice è pubblico per trasparenza, ma non è concesso alcun diritto di uso, copia, modifica o distribuzione. Per licenze commerciali contattare lo sviluppatore: [lucasacchiricciardi](https://github.com/lucasacchiricciardi). Vedi il file LICENSE.
