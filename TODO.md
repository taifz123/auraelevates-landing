# TODO

## Personal Macro Log replaces the AuraElevates marketing site

- [x] “Based on the auraelevates repo scrap everything on it and change it to a a simple basic ai calorie and macro tracker i will personally use.” Replace the current posture-guide marketing experience and related copy with the personal tracker described in `plan.md`.
- [x] “Make it as simple as possible as it is for personal use.” Keep the product to a single-user daily log with no per-user accounts, social features, analytics, or managed database. Do not assume or prescribe daily targets; let the user set them.
- [x] Use a compact responsive dashboard with a selected date, calorie total, protein/carbohydrate/fat totals, meal entries, and straightforward add/edit/delete actions.

## FatSecret food lookup and AI-assisted meal entry

- [x] “i will use factsecret.com 2.0 oauth for searching the calories” (FatSecret Platform API with OAuth 2.0). Search foods and retrieve serving nutrition through server-side calls. Read client ID and secret from environment variables; never expose or commit credentials, OAuth tokens, or nutrition data caches to the browser or repository.
- [x] Add a plain-language meal parser through FatSecret NLP when the configured API account has the separate `nlp` entitlement. If NLP is unavailable, explain that plainly and leave manual food search usable.
- [x] Persist only FatSecret `food_id` and `serving_id` indefinitely. Re-request food names and nutrient values from FatSecret when rendering saved entries. Persist user-owned log details and targets locally in the browser.
- [x] Include the required FatSecret attribution snippet wherever API content is displayed. Explain credentials and the OAuth proxy/IP allow-list requirement in setup documentation.
- [x] Require `APP_PASSWORD` for the Vercel API in production so the personal app’s public endpoint cannot be used without the owner’s passphrase. Keep the passphrase in memory only in the browser. Local development remains loopback-bound.

## Repository handoff

- [x] Replace obsolete site metadata, marketing content, and unused brand/product assets while retaining the React/Vite and Vercel foundation.
- [x] Update `README.md` and `.env.example` with local setup, server credentials, optional NLP, attribution, and protected Vercel configuration. Keep secret placeholders blank.
- [x] Work on a separate feature branch. Do not merge to or publish from production `master`.

## Phone access through a private remote workspace

- [ ] “I do not have a pc only phone” and “Private remote workspace.” Make the tracker usable from the phone without Vercel or a public deployment. Load FatSecret credentials only through GitHub Codespaces secrets scoped to this repository; do not request them in chat, store them in a repository file, or expose a credential-writing endpoint in Codespaces. Keep forwarded port 5173 private, install dependencies and start the app automatically, and stop the Codespace when it is not in use. The repository setup is implemented; the user must create and open the Codespace, and end-to-end use remains unverified because this session's GitHub integration lacks Codespaces API access.


## Verification note

`npm run lint`, `npm run build`, and mocked handler checks for hosted password enforcement, basic-scope search/details, token non-disclosure, and NLP routing pass. Failed food-detail results are kept out of the nutrition cache and can be retried; the current-day total warns when details are missing. Live FatSecret requests remain unverified because no API credentials were provided.
