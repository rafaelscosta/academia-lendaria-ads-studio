# 23.W6.4 fixture project

Minimal project used by `scripts/verify-skill-contracts.mjs` sample run / tests.

Present primary artifacts:
- `avatar` → `avatar.md`, `relatorio-avatar.md`
- `competitorDossier` → `espiao/dossie-fitflow.md`
- `offerbook` → `offerbook.md`

Intentionally **absent** (for mismatch demo):
- `copy` → no `copy.md`

Sample:
```bash
node scripts/verify-skill-contracts.mjs \
  --project docs/stories/epic-23/evidence/23.W6.4-fixture-project \
  --skills avatar-funil,espiao-do-concorrente,offerbook

# expect exit 1 (missing copy):
node scripts/verify-skill-contracts.mjs \
  --project docs/stories/epic-23/evidence/23.W6.4-fixture-project \
  --skills avatar-funil,copy-funil
```
