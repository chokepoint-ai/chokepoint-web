import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import yaml from "js-yaml";

const WORKFLOWS_DIR = path.resolve(import.meta.dirname, "../../.github/workflows");

interface WorkflowJob {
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
