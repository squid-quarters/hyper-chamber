# Hyper Chamber

Read the [adopted common review and integration rules](https://github.com/squid-quarters/.github/blob/9efdabfe3ffe356c9bd82f7f8ef0a71ef0531b7b/REVIEW.md) before working on changes. Apply the local rules below.

Project work uses the common tier. The public delivery tier applies to the
desktop installers and to the published Pages site, including changes that can
reach either output.

## Local content and release rules

Keep this a quick visual compendium. Put individual demonstrations and execution notes with their references; link out for long guides and lessons.

Preserve source provenance and distinguish source review from in-game verification. Never invent inputs, timings, resources, or current-patch guarantees. Keep uncertain extraction out of reviewed content.

Keep shared references separate from learner notes and progress. Preserve stable reference IDs when improving wording or footage. Record material execution changes as a new revision.

Keep media originals and tooling workfiles out of version control. Do not introduce deployment, public publication, accounts, synchronization, or analytics without task authority.

Target `develop` for routine changes and run the repository's Husky checks.
Consult the [installer release procedure](docs/beta-release.md) for reviewed
source, draft installer hashes, platform verification and the separate tap PR.
Check the [Pages workflow](.github/workflows/pages.yml) path filters before
merging changes to `develop`. Obtain owner approval for production publishing.
