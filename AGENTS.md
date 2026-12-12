# Project context

Task Manager: an offline-first React Native app that shows the day's tasks on a timeline,
built on the `@chipmobilesdk` SDK. **Derive the stack from `package.json` and
`tsconfig.json` rather than assuming versions** — nothing in this file is version-pinned,
deliberately, so it stays correct as the app upgrades.

Binding engineering rules live in `docs/standards.md`; read it before planning or
implementing a feature, not before every edit.

# Feature workflow (factory plugin)

The workflow skills come from the `factory` plugin (marketplace
`operationd8979/app-factory`), not from this repository. Non-trivial features go
`/factory:spec` → `/factory:clarify` (optional) → `/factory:design` (UI, optional) →
`/factory:plan` → `/factory:implement`; any step can be re-run to refine. This app uses the
small-feature lane: no `product/` docs. Feature docs live in `specs/<NNN>-<slug>/`.

- The plugin's `shared/conventions.md` defines IDs, revisions, `gate` and `approved_rev`,
  and how to ask when the owner is away. Read it before editing a spec, plan or design doc
  by hand. The owner approves a gated doc (`G3` design, `G4` plan) by merging its PR.
- Spec 001 predates the factory and keeps its older layout (`tasks.md`, `research.md`, no
  slices or `AC-n.m` IDs); only its frontmatter follows the conventions.
- `/factory:status` shows where each feature stands and what is next; `--check` must pass
  before a PR. `.github/workflows/factory-status.yml` publishes the same report on every
  push to `master` for the factory portal.
- `/factory:design-build-system` builds the Claude Design system from the theming source
  and records it in `docs/standards.md`.

# SDK packages (@chipmobilesdk/*)

This app consumes first-party SDK packages that **ship their own agent skill**,
versioned with the package. After `npm install`, `scripts/sync-sdk-skills.mjs` copies
them into `.claude/skills/sdk-*/` and stamps the installed version into each one.

`@chipmobilesdk` is the default scope and needs no configuration. A project that also
consumes skill-bearing packages from another org overrides this in `package.json` under
`agentSkills.scopes`; check there before assuming the default applies.

## Rules

1. **Do not read package source in `node_modules` to learn an API.** Invoke the
   package's skill instead — it is the maintained entry point and it matches the
   installed version.
2. **Load on demand, never in bulk.** The skill list already carries one description
   line per package; that is all that belongs in context by default. Pull the full
   skill body only when actually working with that package.
3. **Never edit files under `.claude/skills/sdk-*/`.** They are generated and are
   overwritten on every install. Fix the source in the package repo, publish, reinstall.
4. **Trust the stamped version.** Each synced `SKILL.md` carries
   `metadata.packageVersion`. If it disagrees with `node_modules/<pkg>/package.json`,
   re-run `npm run sync:skills` before relying on the content.
5. **Deep detail lives in the installed README.** A skill body links to sections of
   `node_modules/@chipmobilesdk/<pkg>/README.md`. Read that section, not the whole file.

## Progressive disclosure

| Layer | Cost | Loaded |
|---|---|---|
| This file | ~40 lines | always |
| Skill `description` (frontmatter) | 1 line per package | always |
| Skill body (`SKILL.md`) | ~60 lines | on invoke |
| `references/*.md` in the skill | varies | only if the body says to |
| Installed `README.md` | up to 700 lines | only the section a skill points to |

Adding a package therefore costs one line of always-on context, not a document.

## Commands

- `npm run sync:skills` — re-sync SDK skills (also runs automatically on `postinstall`)
- `cat .claude/skills/sdk-manifest.json` — which skills are installed, at which versions
