# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Common Changelog](https://common-changelog.org/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-12-30

### Added
- Standalone Next.js static export (`output: "export"`) with configurable `NEXT_PUBLIC_BASE_PATH` and `NEXT_PUBLIC_API_BASE_URL`.
- 3-panel workspace UI (`BottleneckMapper`, `LlmSettingsModal`, `StreamWorkspace`, `ProofInspector`) with strict TypeScript (zero `any`).
- Unit tests (`node:test`) and Playwright E2E suite against static `out/` build.
