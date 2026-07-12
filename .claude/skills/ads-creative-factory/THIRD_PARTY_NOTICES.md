# Third-party notices and redistribution gate

Status: **HOLD — private evaluation only**.

The public candidate is produced by
`scripts/build-public-creative-factory.mjs`. It copies only the exact
allow-list recorded in `data/source-manifest.json`; it does not copy brand
packs, people, photos, logos, generated references, fonts, campaign examples,
or secrets. The generated `source-manifest.json` keeps the verdict `HOLD`
until rights evidence is recorded.

The Academia Lendaria configuration and all people/brand assets are kept in
the private external pack at `brand-packs/academia-lendaria/`. The pack is
not a grant of redistribution rights. Local execution must opt into it
explicitly, for example:

```bash
ACF_BRAND_PACK="$PWD/brand-packs/academia-lendaria/brand.yaml" \
  python3 .claude/skills/ads-creative-factory/scripts/factory.py campaign.yaml
```

The following permissions are still absent and therefore block publication:

- redistribution permission for the source code from the private upstream;
- permission for Academia Lendaria names, logos, symbols and brand defaults;
- permission for the Alan Nicolas and cohort photos/likenesses;
- provenance and redistribution permission for generated reference images;
- exact upstream license notices and copyright texts for Instrument Serif,
  Inter Tight and JetBrains Mono.

The font files remain available only in the private working tree for local
operation and are not copied by the public builder. The manifest records their
license family as `OFL-1.1` where embedded font metadata identifies it, but
this is not a substitute for bundling the exact upstream OFL texts.

No item in this file declares a release, sublicense, or ownership transfer.
