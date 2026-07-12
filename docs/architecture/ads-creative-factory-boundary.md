# Ads Creative Factory: public/private boundary

## Decision

The publishable unit is a generated artifact, not the private working tree.
`brand-packs/academia-lendaria/` is an explicit external pack. The builder
`scripts/build-public-creative-factory.mjs` owns the boundary and copies only
the exact `PUBLIC_ALLOWLIST` declared in the source manifest and in the
builder. Anything not on both lists is excluded by default.

The current repository remains private. Legacy bundled files under the skill
tree are therefore not a public release; the builder excludes them while the
runtime migration in the later agnostic-runtime story removes the remaining
legacy defaults. This keeps the local private operation intact during the
boundary migration without silently redistributing those files.

## Classification

| Material | Location | Public candidate | Redistribution state |
|---|---|---:|---|
| Engine scripts and generic archetype data | `.claude/skills/ads-creative-factory/` | Allow-listed only | Pending code-owner evidence |
| Academia brand config | `brand-packs/academia-lendaria/brand.yaml` | No | Private / not for distribution |
| Logos, symbols and founder photo | `brand-packs/academia-lendaria/assets/brand/` | No | Rights pending |
| Cohort/person photos and persona index | `brand-packs/academia-lendaria/personas*` | No | Rights pending |
| Generated visual references | `brand-packs/academia-lendaria/refs/` | No | Provenance and rights pending |
| Fonts | private skill working tree | No | OFL family identified; exact notices pending |

Every manifest entry carries an origin, license classification and
redistribution status. A binary or source file without that provenance is a
build error. A path that looks private or secret is a build error even when a
manifest entry exists. The builder writes hashes into the candidate manifest
and preserves `HOLD` while any required approval is pending.

## Private execution

The existing Python runtime already supports `ACF_BRAND_PACK`. A private run
must pass the external pack explicitly; there is no public fallback that
silently selects Academia. The copied pack uses repository-relative paths so
the local runtime can resolve its photos and marks without moving them into
the generated artifact.

## Residual risks and release gate

This story does not assert that the source code, marks, likenesses, generated
references or fonts are redistributable. Before release, a later gate must
replace each pending status with evidence, include exact third-party notices,
run a leak scan and verify a clean artifact. Until then the only valid verdict
is `HOLD`; the human owner must make any publication decision explicitly.
