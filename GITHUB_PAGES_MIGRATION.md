# GitHub Pages + existing Netlify backend

Prepared on 2026-12-06. Source: jopaslona112-prog/h3h main at df3a75e1836157aa286dcebf6d8fef561f3118f5.

Frontend: GitHub Pages artifact generated from public by scripts/build-pages.mjs, base /h3h/. The workflow pages.yml handles publication from main. Enable Settings > Pages > Source > GitHub Actions. Backend URL is configured in workflow; no secrets are required in Pages.

Backend: existing iridescent-lolly-73cae4 Netlify project. CMS, uploaded media, Telegram configuration and cookie-based admin remain there. Pages /admin/ redirects to Netlify /admin/ so OTP login and visual preview stay first party. Existing localStorage save keys are unchanged; browser saves from the old domain do not automatically follow a domain change.

On 2026-12-06 published Netlify deploy 6b14da44d87e8f8afe9c9668. All original production public files were checksum-verified against the previously published manifest and retained. Only function bundles updated. Public content GET and visit/letter POST allow the exact origin https://jopaslona112-prog.github.io. Cross-origin admin requests and content writes rejected; credentials stripped from allowed public requests. No secrets changed or copied to Pages.

Verified: 11 existing regression suites; Pages CORS security tests; six compiled Netlify function entrypoints imported offline; 37 HTML resource references in generated artifact; live production health configured:true, content without fallback, preflight 204, untrusted origins and cross-origin admin 403, homepage/spider/micro/editor HTTP200. Telegram delivery and actual OTP login have not been exercised with a real message. GPU/mobile play and Pages runtime checks remain pending publication.

Current blocker: connected GitHub account Holy3holy-dev has pull only. Owner must grant Write and invitation must be accepted. Push prepared changes, enable Pages, wait for successful workflow, then verify all games and notifications in the published Pages browser. Do not disable Netlify: it remains the backend by user decision.

The previous Netlify production deploy is 6afcb8d40abb883a71139d31 for rollback. Evidence JSON is stored in the chat outputs directory, outside this repository.

## Branch publication

The owner selected branch publication because the stored Git credential lacks workflow scope. The generated frontend was pushed to gh-pages at 114c6e681f201650d224a257034d0a43ccb54069. Owner must select Settings > Pages > Deploy from a branch > gh-pages > /(root). Original .github workflows are preserved in main; the proposed Pages Actions workflow is stored as tools/pages-workflow.yml for later owner installation. Updates to main do not yet automatically update gh-pages. Rebuild with H3H_BACKEND_URL=https://iridescent-lolly-73cae4.netlify.app node scripts/build-pages.mjs and publish dist-pages to gh-pages, or have the owner install the proposed workflow and switch Pages source to GitHub Actions. Never merge gh-pages into main: it is only the generated frontend.

## Active configuration — 2026-12-06

GitHub Pages now uses GitHub Actions. .github/workflows/pages.yml runs on every push to main and can be started manually. Google AI Studio must commit/sync changes to main in jopaslona112-prog/h3h; changes left only in its preview are not published. The job runs the existing regression suites and Pages CORS security checks, builds public into dist-pages with the configured Pages base path, uploads only that frontend, and deploys it. No npm install is needed for these dependency-free checks and static build.

Netlify remains the backend at https://iridescent-lolly-73cae4.netlify.app for Telegram, admin and CMS/media storage. Never deploy the repository root or secrets to Pages. The workflow does not modify Netlify configuration or server-side secrets. Backend code changes require a separate Netlify deployment. A failed frontend check prevents the new version from replacing the published site. The old gh-pages branch is retained as a previous artifact; it is no longer the active publishing source.

Current public URL remains https://jopaslona112-prog.github.io/h3h/. Custom domain was discussed and declined.
