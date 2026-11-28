# Macro Log implementation plan

## Product scope

Replace the existing AuraElevates posture-guide marketing site with a small, single-user calorie and macro diary. The app will have no per-user accounts, social features, analytics, or managed database. The main screen will show a selected day, calories consumed, protein/carbohydrate/fat totals, optional user-entered targets, and meal entries. Food can be added by searching FatSecret or by describing a meal in plain language when the FatSecret account has Natural Language Processing access. Manual search remains available if that add-on is unavailable.

## Design

Use a restrained personal-dashboard style, retaining the repo's midnight-navy and mineral-teal palette while removing the marketing-page structure. The screen is number-first and calm: compact header and date control, a calorie summary, simple macro progress lines, then a direct meal list. The same content stacks on phones. User-entered goals are optional; the app will not assume a calorie target or prescribe a diet. Keep motion minimal and respect reduced-motion settings. Use Space Grotesk for the app name and totals, Inter for labels and controls, and system fallbacks. The wordmark is “Macro Log” with a small outlined circle mark. Its voice is practical and neutral, with lines such as “Add what you ate” and “Set your own targets whenever you’re ready.” The existing mineral teal `#7FB3AB` remains the signature color.

## Implementation and data flow

Keep React 19, Vite, and the existing Vercel setup. Replace the landing-page components, styling, metadata, and unused brand photography with the tracker UI and a focused API client. Keep dependencies minimal.

FatSecret OAuth work stays on the server. A Vercel function and local Vite middleware will accept only the app's food-search, food-detail, and meal-parse actions. They will request client-credentials tokens from `https://oauth.fatsecret.com/connect/token`, call fixed FatSecret endpoints with Bearer tokens, and never return tokens or client secrets to the browser. The app reads `FATSECRET_CLIENT_ID` and `FATSECRET_CLIENT_SECRET` from server environment variables; `.env.example` contains blank placeholders only. Ordinary lookup uses the basic scope. Meal parsing requests the separate `nlp` scope and reports a clear manual-search fallback if that optional FatSecret add-on is not enabled. Setup notes will explain the FatSecret proxy/IP allow-list requirement and the possibility of separate NLP usage charges.

Persist the diary and user-entered macro targets in browser local storage. Each diary entry stores only its entry ID, date, meal, quantity, FatSecret `food_id`, and `serving_id`. Do not persist FatSecret food names or nutrient values. Re-fetch details from FatSecret when a saved day is shown and keep those returned details in memory only. Include FatSecret's required attribution snippet in the app.

Because this is personal use, the local development API will bind to loopback and provide a local-only credentials form that writes to ignored `.env`. In GitHub Codespaces, client ID and secret will instead be supplied as Codespaces secrets scoped to this repository; the local file-writing route is disabled, and the forwarded app port is configured private. The Codespaces devcontainer installs dependencies and starts the app. If deployed to Vercel, the API will fail closed unless an `APP_PASSWORD` is configured; the UI will request that password for API calls and hold it in memory only. This prevents an unprotected public endpoint from consuming the owner's FatSecret quota. The source change will be delivered on a separate feature branch, not merged to or published from the production `master` branch.

## Main project structure

`src/App.jsx` will own the tracker shell, date selection, daily summary, meal list, target editing, and add-food flow. `src/lib/` will hold browser storage, date and nutrition helpers, and the browser API client. `src/index.css` will replace the landing-page CSS with the compact responsive visual system. `api/fatsecret.js` will be the Vercel function entry point, while `server/fatsecret.js` will contain shared server-only OAuth, request validation, and FatSecret API handling. `vite.config.js` will provide local API middleware without exposing server credentials to Vite's client environment. `.devcontainer/devcontainer.json` will configure Codespaces dependencies, startup, and private port forwarding. `.env.example` and `README.md` will document credentials, local use, attribution, and protected Vercel setup.

Retire the old marketing sections, posture-guide copy and unused product/brand images. Keep the Vite and Vercel foundation, routing API requests to the function and serving the tracker SPA for the app route.

## Sources

- [FatSecret OAuth 2.0](https://platform.fatsecret.com/docs/guides/authentication/oauth2): client-credentials tokens, server-side proxy, Bearer use, IP allow-listing, and token expiry.
- [FatSecret API guide](https://platform.fatsecret.com/docs/guides): method-based REST requests and OAuth 2.0 headers.
- [FatSecret OAuth 2.0 guide](https://platform.fatsecret.com/docs/guides/authentication/oauth2) demonstrates `foods.search` as a method-based `server.api` call with the `basic` scope. Versioned food-search docs also describe URL-path integration scopes; keep those endpoint styles distinct and confirm entitlement before switching.
- [FatSecret Natural Language Processing](https://platform.fatsecret.com/docs/v1/natural.language.processing): NLP scope, request/response, and optional add-on.
- [FatSecret Platform Editions](https://platform.fatsecret.com/api-editions): Basic/Premier availability and separately enabled NLP.
- [FatSecret Storable Data](https://platform.fatsecret.com/docs/guides/storable-data): food and serving IDs may be stored indefinitely; other API-returned information must be requested again.
- [FatSecret Attribution Policy](https://platform.fatsecret.com/attribution): required in-app attribution for API-driven content.
- [GitHub Codespaces secrets](https://docs.github.com/en/codespaces/managing-your-codespaces/managing-secrets-for-your-codespaces): personal secrets can be scoped to selected repositories and are available to Codespaces as environment variables after creation or restart.
- [GitHub Codespaces forwarded ports](https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace): private visibility limits a forwarded port to its owner; port forwarding is configured for the app's devcontainer.
- [GitHub Codespaces billing](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-codespaces): compute and storage usage, included quotas, and possible billing beyond quotas.
- [Opening a Codespace in a browser](https://docs.github.com/en/codespaces/developing-in-a-codespace/opening-an-existing-codespace): GitHub's browser editor and Codespace access flow.
