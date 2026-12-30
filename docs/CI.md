# CI, GitHub Pages e Revisione PR (`chokepoint-frontend`)

## 1. Workflow configurati
- **`.github/workflows/ci.yml`** (`pull_request` e `push` su `main`, più `workflow_call`):
  - `gitleaks`: scansione storia completa (`fetch-depth: 0`).
  - `lint-and-types`: `tsc --noEmit` (`strict`) e blocco su qualsiasi uso di `any`.
  - `unit-tests`: test unitari su `config` (`NEXT_PUBLIC_BASE_PATH`, `NEXT_PUBLIC_API_BASE_URL`) e sicurezza workflow.
  - `build-static`: export statico Next.js in `out/` con controllo assenza pattern segreti.
  - `e2e-playwright`: E2E su `out/` con upload artifact (`playwright-report/`, `test-results/`) a retention 7 giorni.
- **`.github/workflows/pages.yml`** (solo `push` su `main`):
  - Riesegue `ci.yml` prima del deploy.
  - Job `deploy` con `environment: github-pages` e `permissions` minimi (`pages: write`, `id-token: write` solo in quel job).
  - Usa la variabile repository opzionale `vars.NEXT_PUBLIC_API_BASE_URL`.
  - Il sito è servito alla radice `/` su dominio personalizzato `chokepoint-ai.lucasacchi.net` (`public/CNAME` -> `out/CNAME`, record DNS CNAME verso `chokepoint-ai.github.io`), senza `basePath`.

## 2. Configurazione Ruleset & Copilot Code Review (da applicare dopo ok di Luca)
La richiesta automatica di Copilot **non** si attiva da solo file nel repo: va abilitata nelle impostazioni del repository GitHub (o importando `.github/rulesets/main.json`):
1. Vai su **Repository -> Settings -> Rules -> Rulesets -> Import a ruleset** e carica `.github/rulesets/main.json` (oppure **New branch ruleset** su `main`).
2. Verifica che siano attivi:
   - **Restrict deletions** e **Block force pushes**.
   - **Require a pull request before merging** (`required_approving_review_count: 0` per sviluppatore singolo, dismiss stale reviews, risoluzione thread richiesta).
   - **Require status checks to pass**: `gitleaks`, `lint-and-types`, `unit-tests`, `build-static`, `e2e-playwright` (nomi esatti dei job di `ci.yml` su `pull_request`, senza prefisso `ci /`).
   - **Bypass list:** ruolo Admin del repository (`RepositoryRole`, `actor_id: 5`, `bypass_mode: "always"`).
   - **Automatically request Copilot code review** con opzioni **Review new pushes** e **Review draft pull requests** abilitate.

## 3. Auto-merge Dependabot (Decisione confermata)
- **`.github/workflows/dependabot-automerge.yml`**: attivo **solo** per PR aperte da `dependabot[bot]` su `main`, con `permissions` minime (`contents: write`, `pull-requests: write` solo in quel job) e `dependabot/fetch-metadata` fissato per SHA.
- **Filtro rigoroso:** abilita `gh pr merge --auto --squash` **esclusivamente** se `update-type` è `version-update:semver-minor` oppure `version-update:semver-patch` (mai `major`, mai gruppi che contengano `major`, mai altre PR).
- **Ordine obbligatorio di attivazione su GitHub (con Luca):**
  1. Verificare il primo **deploy / CI verde** su `main`.
  2. **Importare il ruleset** `.github/rulesets/main.json` su `main` con tutti i check obbligatori.
  3. **Solo dopo** abilitare **"Allow auto-merge"** in *Repository -> Settings -> General -> Pull Requests*, così `main` è già protetto prima che l'auto-merge possa operare.

## 4. Politica di Merge delle PR
- **Merge controllato via auto-merge di GitHub:** ogni PR verso `main` si unisce tramite l'auto-merge nativo di GitHub **solo quando** ricorrono tutte le seguenti condizioni:
  1. Tutti e 5 i controlli obbligatori (`gitleaks`, `lint-and-types`, `unit-tests`, `build-static`, `e2e-playwright`) sono verdi.
  2. La revisione automatica configurata sul repository è completata e tutti gli eventuali rilievi/commenti risultano risolti.
  3. Il diff completo della PR è stato letto e verificato (nessun segreto, nessun dato o riferimento interno, nessuna traccia non pertinente al codice pubblico).
- **Divieto di bypass:** è vietato usare il bypass da amministratore per forzare il merge o abbassare i controlli richiesti.
- **Stop e verifica esplicita:** il processo si ferma e richiede conferma esplicita se almeno un controllo è rosso, se emerge un rilievo serio dalla revisione, oppure se la PR modifica workflow (`.github/workflows/`), ruleset (`.github/rulesets/`), licenza o configurazione del dominio (`public/CNAME`).
- **Verifica post-merge:** dopo ogni merge su `main`, verificare il completamento del deploy su GitHub Pages e la corretta disponibilità del sito pubblico.
