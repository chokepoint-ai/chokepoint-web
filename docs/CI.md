# CI, Firebase Hosting e Revisione PR (`chokepoint-frontend`)

## 1. Workflow configurati
- **`.github/workflows/ci.yml`** (`pull_request` e `push` su `main`, più `workflow_call`):
  - `gitleaks`: scansione storia completa (`fetch-depth: 0`).
  - `lint-and-types`: `tsc --noEmit` (`strict`) e blocco su qualsiasi uso di `any`.
  - `unit-tests`: test unitari su `config` (`NEXT_PUBLIC_API_BASE_URL`), `firebase.json` e sicurezza workflow.
  - `build-static`: export statico Next.js in `out/` con controllo assenza pattern segreti.
  - `e2e-playwright`: E2E su `out/` con upload artifact (`playwright-report/`, `test-results/`) a retention 7 giorni.
- **`.github/workflows/firebase-live.yml`** (solo `push` su `main` e `workflow_dispatch`):
  - Riesegue i controlli CI (`gitleaks`, `lint-and-types`, `unit-tests`, `build-static`, `e2e-playwright`) prima di pubblicare.
  - Esegue il deploy sul canale live di Firebase Hosting (`chokepoint-ai-dev`) autenticandosi tramite **Workload Identity Federation** (`vars.GCP_WORKLOAD_IDENTITY_PROVIDER`, `vars.GCP_SERVICE_ACCOUNT`, `vars.FIREBASE_PROJECT_ID`), senza alcuna chiave JSON.
- **`.github/workflows/firebase-preview.yml`** (`pull_request` interne):
  - Crea un Preview Channel temporaneo (`pr-N`, scadenza `7d`) e pubblica il link nella PR, usando WIF (mai eseguito su PR da fork).
- **Hosting di produzione:** Firebase Hosting (export statico `out/` servito alla radice `/`; GitHub Pages spento e nessun header gestito da Cloudflare).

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
- **Stop e verifica esplicita:** il processo si ferma e richiede conferma esplicita se almeno un controllo è rosso, se emerge un rilievo serio dalla revisione, oppure se la PR modifica workflow (`.github/workflows/`), ruleset (`.github/rulesets/`), licenza o configurazione del dominio.
- **Verifica post-merge:** dopo ogni merge su `main`, verificare il completamento del deploy su Firebase Hosting (`Deploy Firebase Hosting Live`) e la corretta disponibilità del sito.

## 5. Firebase Hosting, Header di Sicurezza & Preview Channels
- **Dominio e sito:** `chokepoint-ai.lucasacchi.net` è servito da **Firebase Hosting** (sito di sviluppo `chokepoint-ai-dev` / `https://chokepoint-ai-dev.web.app`). GitHub Pages è spento e le regole Cloudflare sugli header sono state eliminate.
- **Header esclusivamente in `firebase.json`**: tutta la sicurezza HTTP (`Content-Security-Policy` basata su hash SHA-256 sincronizzati da `scripts/sync-csp-hashes.mjs`, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`), `X-Robots-Tag: noindex, nofollow` (controllato in build da `NEXT_PUBLIC_NOINDEX`), regole di cache (`/_next/static/**` `immutable`, `**/*.html` `no-cache`) e rewrite `/api/**` verso `chokepoint-core` (`us-central1`, servizio chiuso finché non approvato) sono configurati **solo** in `firebase.json`.
- **Deploy live su `main` via WIF (`.github/workflows/firebase-live.yml`):** parte automaticamente su `push` a `main` (dopo il passaggio dei 5 controlli CI), costruisce `out/` con `NEXT_PUBLIC_API_BASE_URL=/api` e pubblica sul canale live tramite `google-github-actions/auth` (WIF, nessuna chiave JSON).
- **Anteprime PR (`.github/workflows/firebase-preview.yml`):** crea un Preview Channel temporaneo (`pr-N`, `expires: 7d`) per ogni PR interna (`head.repo.full_name == github.repository`, mai su fork) autenticandosi via WIF e commentando l'URL di anteprima nella PR.
- **Come provare il login sulle anteprime:** Firebase Authentication **non supporta wildcard** nei domini autorizzati (es. `*--*.web.app`), mentre ogni Preview Channel genera un sottodominio diverso per PR. Per testare il login usare uno di questi due approcci:
  1. **Canale fisso `dev`:** distribuire manualmente su un canale con nome fisso (`firebase hosting:channel:deploy dev`) e aggiungere il relativo hostname fisso (`<site>--dev-<hash>.web.app`) ai domini autorizzati di Firebase Auth.
  2. **Emulatore locale:** eseguire i test di login in locale contro Firebase Auth Emulator (`localhost` è già autorizzato di default).
