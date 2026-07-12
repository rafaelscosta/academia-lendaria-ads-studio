# Third-party notices and redistribution gate

Status: **HOLD — private evaluation only**.

The public candidate is produced by
`scripts/build-public-creative-factory.mjs`. It copies only the exact
allow-list recorded in `data/source-manifest.json`; it does not copy client
packs, people, photos, logos, generated references, campaign examples or
secrets. The generated `source-manifest.json` keeps the verdict `HOLD`
until rights evidence is recorded.

Client identity and people assets remain in external packs. Those packs are
not a grant of redistribution rights. Local execution must opt into one
explicitly, for example:

```bash
ACF_BRAND_PACK="$PWD/client-packs/example/pack.json" \
  python3 .claude/skills/ads-creative-factory/scripts/factory.py campaign.yaml
```

The following permissions are still absent and therefore block publication:

- redistribution permission for the source code from the private upstream;
- exact upstream license notices and copyright texts for Instrument Serif,
  Inter Tight and JetBrains Mono.

The font files are present in the review candidate so the runtime can be tested
as a self-contained package. The manifest records their license family as
`OFL-1.1` where embedded metadata identifies it, but this is not a substitute
for bundling the exact upstream texts and copyright notices before release.

No item in this file declares a release, sublicense, or ownership transfer.
