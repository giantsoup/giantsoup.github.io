# [giantsoup projects](https://giantsoup.github.io/)

GitHub Actions rebuilds the directory on pushes to main, manually from the Actions tab, and daily at 12:23 UTC. GitHub may disable scheduled workflows after 60 days of repository inactivity. Re-enable the workflow in Actions if needed.

The build reads public repositories owned by giantsoup with Pages enabled, excluding this directory. New sites use their repository name and description until customized in build.mjs. Links use the default Pages address, which GitHub redirects for configured custom domains.

This is a public directory. The robots tag requests no indexing and does not restrict access. Sites with noindex or noimageindex directives get a text cover, as does Rome 2026. These sites still appear in the list.

To build and check locally, run npm ci, npx playwright install chromium, npm run build, then node check.mjs. Open dist/index.html to browse the result.
