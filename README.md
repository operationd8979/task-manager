# Task Manager

An offline-first React Native app that shows the day's tasks on a timeline, built on the
`@chipmobilesdk` SDK packages. Derive the stack from `package.json` and `tsconfig.json`;
nothing here pins a version.

## Where things live

| Layer | Location | Holds |
|---|---|---|
| Engineering standards | `docs/standards.md` | Binding rules every feature must satisfy, plus verification commands and design targets. |
| Agent routing | `AGENTS.md` | How an agent navigates this repo and loads context. Deliberately small — it is always in context. |
| Feature docs | `specs/<NNN>-<slug>/` | Spec, design and plan of each feature. |
| Spec-driven workflow | `factory` plugin (`operationd8979/app-factory`) | `/factory:spec` → `/factory:clarify` → `/factory:design` → `/factory:plan` → `/factory:implement` (clarify and design optional), plus `/factory:design-build-system` and `/factory:status`. Installed once per account, not copied into the repo. |
| Package knowledge | `.claude/skills/sdk-*/` | Skills shipped by installed SDK packages, synced on `npm install` and versioned with each package. Generated and gitignored — never edited by hand. |
| Release materials | `docs/release/` | Store listing, data safety, feature graphic and the developer site. |

## Commands

```sh
npm install                              # also syncs SDK skills (postinstall)
npm run sync:skills                      # re-sync SDK package skills
cat .claude/skills/sdk-manifest.json     # which skills, which versions
npx tsc --noEmit && npm run lint && npm test
```

## How package skills work

An SDK package ships `skills/sdk-<name>/SKILL.md` and lists `"skills"` in its
`package.json` `files` array. On install, `scripts/sync-sdk-skills.mjs` copies each skill
into `.claude/skills/`, stamps it with the **installed** version, and prunes skills whose
package was removed.

The point is context economy: only one description line per package stays loaded, and the
skill body loads when an agent actually invokes it. Skill bodies link into the installed
`README.md` rather than duplicating it, so they cannot drift from the package.
