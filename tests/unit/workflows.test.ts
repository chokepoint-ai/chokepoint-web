import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import yaml from "js-yaml";

const WORKFLOWS_DIR = path.resolve(import.meta.dirname, "../../.github/workflows");

interface WorkflowJob {
  name?: string;
  if?: string;
  permissions?: Record<string, string>;
  steps?: Array<{ uses?: string; if?: string; run?: string }>;
}

interface WorkflowDoc {
  permissions?: Record<string, string>;
  on?: Record<string, unknown>;
  jobs?: Record<string, WorkflowJob>;
}

test("all GitHub Actions workflows enforce minimal permissions, no pull_request_target, and pinned SHAs", () => {
  assert.ok(fs.existsSync(WORKFLOWS_DIR), ".github/workflows directory must exist");
  const files = fs
    .readdirSync(WORKFLOWS_DIR)
    .filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"));
  assert.ok(files.length >= 3, "Expected ci.yml, pages.yml, and dependabot-automerge.yml");

  for (const file of files) {
    const raw = fs.readFileSync(path.join(WORKFLOWS_DIR, file), "utf-8");
    const doc = yaml.load(raw) as WorkflowDoc;

    assert.equal(
      doc.permissions?.contents,
      "read",
      `${file} must have default permissions.contents: read`
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(doc.on ?? {}, "pull_request_target"),
      false,
      `${file} must NEVER use pull_request_target`
    );

    if (file === "ci.yml") {
      assert.equal(
        raw.includes("gitleaks-action"),
        false,
        "ci.yml must NOT use paid gitleaks-action"
      );
      assert.ok(
        raw.includes("sha256sum -c") &&
          raw.includes("gitleaks detect --source . --redact --verbose"),
        "ci.yml must verify SHA-256 of open-source gitleaks binary and run detect"
      );
    }

    if (file !== "dependabot-automerge.yml") {
      assert.equal(
        raw.includes("gh pr merge --auto"),
        false,
        `${file} must NOT enable auto-merge`
      );
    }

    for (const [jobName, job] of Object.entries(doc.jobs ?? {})) {
      for (const step of job.steps ?? []) {
        if (!step.uses || step.uses.startsWith("./")) continue;
        const hasFullSha = /@[0-9a-f]{40}$/.test(step.uses);
        const isPagesUnverifiedTodo =
          step.uses.startsWith("actions/configure-pages@") ||
          step.uses.startsWith("actions/upload-pages-artifact@") ||
          step.uses.startsWith("actions/deploy-pages@");
        assert.ok(
          hasFullSha || isPagesUnverifiedTodo,
          `${file} job '${jobName}' action '${step.uses}' must be pinned to 40-char SHA`
        );
      }
    }
  }
});

test("dependabot-automerge.yml restricts auto-merge to dependabot minor/patch updates only", () => {
  const filePath = path.join(WORKFLOWS_DIR, "dependabot-automerge.yml");
  assert.ok(fs.existsSync(filePath), "dependabot-automerge.yml must exist");
  const raw = fs.readFileSync(filePath, "utf-8");
  const doc = yaml.load(raw) as WorkflowDoc;

  const job = doc.jobs?.automerge;
  assert.ok(job, "Expected 'automerge' job");
  assert.equal(job.if, "github.actor == 'dependabot[bot]'");
  assert.equal(job.permissions?.contents, "write");
  assert.equal(job.permissions?.["pull-requests"], "write");

  const mergeStep = (job.steps ?? []).find((s) => (s.run ?? "").includes("gh pr merge --auto --squash"));
  assert.ok(mergeStep, "Expected gh pr merge --auto --squash step");
  assert.equal((mergeStep.run ?? "").includes("--admin"), false, "Must never use --admin");
  assert.ok(
    (mergeStep.if ?? "").includes("version-update:semver-minor") &&
      (mergeStep.if ?? "").includes("version-update:semver-patch"),
    "Auto-merge step must filter strictly on semver-minor and semver-patch"
  );
  assert.equal(
    (mergeStep.if ?? "").includes("semver-major"),
    false,
    "Auto-merge must NEVER allow semver-major"
  );
});

test("dependabot.yml ignores semver-major and groups minor/patch updates", () => {
  const depPath = path.resolve(WORKFLOWS_DIR, "../dependabot.yml");
  const raw = fs.readFileSync(depPath, "utf-8");
  const doc = yaml.load(raw) as {
    updates?: Array<{
      "package-ecosystem"?: string;
      ignore?: Array<{ "update-types"?: string[] }>;
      groups?: Record<string, { "update-types"?: string[] }>;
    }>;
  };
  assert.equal(doc.updates?.length, 2);
  for (const upd of doc.updates ?? []) {
    const ignored = upd.ignore?.flatMap((i) => i["update-types"] ?? []) ?? [];
    assert.ok(
      ignored.includes("version-update:semver-major"),
      `${upd["package-ecosystem"]} must ignore semver-major`
    );
    const grouped = upd.groups?.["minor-and-patch"]?.["update-types"] ?? [];
    assert.ok(
      grouped.includes("minor") && grouped.includes("patch"),
      `${upd["package-ecosystem"]} must group minor and patch`
    );
  }
});

test("ruleset main.json contexts match ci.yml PR job names, pages.yml skips PRs, and admin bypass is configured", () => {
  const ciRaw = fs.readFileSync(path.join(WORKFLOWS_DIR, "ci.yml"), "utf-8");
  const pagesRaw = fs.readFileSync(path.join(WORKFLOWS_DIR, "pages.yml"), "utf-8");
  const ciDoc = yaml.load(ciRaw) as WorkflowDoc;
  const pagesDoc = yaml.load(pagesRaw) as WorkflowDoc;

  assert.ok(
    Object.prototype.hasOwnProperty.call(ciDoc.on ?? {}, "pull_request"),
    "ci.yml must run on pull_request"
  );
  assert.equal(
    Object.prototype.hasOwnProperty.call(pagesDoc.on ?? {}, "pull_request"),
    false,
    "pages.yml must NOT run on pull_request"
  );

  const ciJobNames = new Set(
    Object.entries(ciDoc.jobs ?? {}).map(([jobId, job]) => job.name ?? jobId)
  );

  const rulesetPath = path.resolve(WORKFLOWS_DIR, "../rulesets/main.json");
  const ruleset = JSON.parse(fs.readFileSync(rulesetPath, "utf-8")) as {
    bypass_actors?: Array<{ actor_id?: number; actor_type?: string; bypass_mode?: string }>;
    rules?: Array<{
      type?: string;
      parameters?: {
        required_approving_review_count?: number;
        required_status_checks?: Array<{ context?: string }>;
      };
    }>;
  };

  const adminBypass = ruleset.bypass_actors?.find(
    (a) => a.actor_type === "RepositoryRole" && a.actor_id === 5 && a.bypass_mode === "always"
  );
  assert.ok(adminBypass, "Ruleset must include Admin RepositoryRole (id 5) bypass");

  const prRule = ruleset.rules?.find((r) => r.type === "pull_request");
  assert.equal(prRule?.parameters?.required_approving_review_count, 0);

  const checksRule = ruleset.rules?.find((r) => r.type === "required_status_checks");
  const contexts = (checksRule?.parameters?.required_status_checks ?? []).map((c) => c.context ?? "");
  assert.equal(contexts.length, 5);
  for (const ctx of contexts) {
    assert.ok(
      ciJobNames.has(ctx),
      `Ruleset required check context '${ctx}' must match a ci.yml job name`
    );
  }
});

test("firebase-live.yml deploys live from main after CI gate using WIF and pinned firebase-tools", () => {
  const filePath = path.join(WORKFLOWS_DIR, "firebase-live.yml");
  assert.ok(fs.existsSync(filePath), "firebase-live.yml must exist");
  const raw = fs.readFileSync(filePath, "utf-8");
  const doc = yaml.load(raw) as WorkflowDoc;

  assert.equal(doc.permissions?.contents, "read");
  assert.ok(
    Object.prototype.hasOwnProperty.call(doc.on ?? {}, "push"),
    "firebase-live.yml must trigger on push to main"
  );
  assert.ok(
    Object.prototype.hasOwnProperty.call(doc.on ?? {}, "workflow_dispatch"),
    "firebase-live.yml must support workflow_dispatch"
  );
  assert.equal(
    Object.prototype.hasOwnProperty.call(doc.on ?? {}, "pull_request"),
    false,
    "firebase-live.yml must NOT run on pull_request"
  );

  const deployJob = doc.jobs?.deploy;
  assert.ok(deployJob, "Expected 'deploy' job");
  assert.equal(deployJob.permissions?.contents, "read");
  assert.equal(deployJob.permissions?.["id-token"], "write");
  assert.match(raw, /needs:\s*ci/);
  assert.match(raw, /vars\.GCP_WORKLOAD_IDENTITY_PROVIDER/);
  assert.match(raw, /vars\.GCP_SERVICE_ACCOUNT/);
  assert.match(raw, /vars\.FIREBASE_PROJECT_ID/);
  assert.match(raw, /NEXT_PUBLIC_API_BASE_URL/);
  assert.match(raw, /NEXT_PUBLIC_NOINDEX/);
  assert.match(raw, /npx --yes firebase-tools@[0-9]+\.[0-9]+\.[0-9]+ deploy\s+--only hosting/);
});
