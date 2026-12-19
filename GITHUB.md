# GitHub setup

Verified destination from the owner: `https://github.com/Diablo-Loc/wild-meridian`.
Keep private Sites serving the playable version while the GitHub connection is being set up.

## Source
CI is configured to run the project's `npm test` suite. This workflow does not publish, need secrets, or alter repository visibility. The source tree includes the browser-ready `dist/` output and credits. Before any first push, authenticate to the exact owner repository, read its default branch and history, and check that the destination is empty or can accept a fast-forward. Do not force-push or overwrite a README already present. Prefer a dedicated read/write grant for this repository and confirm the pushed SHA.

## GitHub Pages
Optional after the owner explicitly accepts a public game URL (or confirms a supported private Pages configuration). Standard GitHub Pages publication is public even when some plans permit a private source repository. Do not make the repository public just to make Pages work. See [GitHub's publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

When approved: Settings → Pages → Source: GitHub Actions. Add a separate release workflow, require CI success and deploy only the tested `dist/` artifact with `pages: write` and `id-token: write`. Static links must remain relative for the `/wild-meridian/` project site base. Verify the real deployment URL, module requests, WebGL startup/fallback and gameplay independently. Never put credentials or local config in the build. Until access and visibility are clear, no Pages change.
