---
name: setupvibe-v2-dev
description: Develop SetupVibe 2 on the v2 branch (one Bun binary with seven editions: Remote, macOS, Windows, WSL, Omarchy, Linux and Server, built on Termfy), with tests, container runs, docs and pre-releases.
---

# Develop SetupVibe 2

Use this skill for any change under `shared/`, `linux/`, `server/`, `omarchy/`,
`remote/`, `platforms/`, `scripts/`, `tests/containers/`, `install.sh`, `install.ps1`, `version.json`
or the `v2*.yml` workflows on the `v2` branch.

## Before editing

1. Confirm the branch with `git branch --show-current`; SetupVibe 2 lives on
   `v2` only.
2. Read `V2.md` and the matching file in `shared/docs/`.
3. Read `PROJECT.md`, `.specsfy/Spec.md` and the open specs in
   `specs/<state>/`. When no open spec covers the change, capture the
   request in `specs/inbox/` and write the spec with the `specsfy-*` skills
   first; the Specs section of `V2.md` says what needs a spec, which binary
   to use while Specsfy v2 is in beta and how the template maps to this
   repository. A change to a TUI screen, action or datum carries the web
   module in the same spec, and a web change carries the TUI.
4. Code, identifiers, comments and CLI text are in English. The embedded docs
   in `linux/docs`, `server/docs`, `omarchy/docs`, `remote/docs` and
   `platforms/{macos,windows,wsl}/docs` have a Portuguese file and an `en/`
   copy; change both.

## Rules

- Develop with subagents: every batch of code goes to a Claude Opus 5.5,
  Codex or Antigravity (`agy`) subagent opened with the `herdrfy` skill, one
  new tab each and always asynchronous, as described in the Subagents section
  of `AGENTS.md`. Keep the spec, the review of each
  diff, Git, releases and ClickUp for yourself.

- Every command that changes the machine is a list of `Step`s with argv
  arrays, run by `shared/exec/runner.ts`. Never build shell strings from
  user input; secrets go through `env`, never argv.
- Every file URL comes from `shared/repo.ts`, which points at the `v2`
  branch.
- A new state key goes into `shared/state/schemas.ts`; run
  `bun run state:schemas`.
- A new command needs examples, exit codes, a test and a line in
  `shared/docs/`.
- Work the tasks of the spec in order, record the evidence of each one and
  close the spec with its gates and `specsfy specs transition`.

## Validation

```bash
bun run typecheck
bun test
bun run build
bun run scripts/container-test.ts --system debian:13
bun run scripts/container-test.ts --system ubuntu:24.04 --edition server --as-root
```

Read the container output before claiming a run passed.

## Release

1. Bump `package.json` and `version.json` to the next `2.0.0-dev.N` and add a
   `CHANGELOG.md` entry.
2. Commit on `v2`, then push the branch and the tag together:
   `git push --atomic origin v2 v2.0.0-dev.N`.
3. Watch the run with `gh run watch` and confirm the release assets:
   binaries, `SHA256SUMS`, `SHA256SUMS.sigstore.json` and `sbom.cdx.json`.
