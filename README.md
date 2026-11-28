# Macro Log

A deliberately small personal calorie and macro diary. The existing AuraElevates marketing page has been replaced with one daily view, editable targets, FatSecret food search, and optional natural-language meal parsing.

## Run it locally

Use Node.js 20.19+ or 22.12+ (the minimum supported by Vite 8). Copy `.env.example` to `.env` and fill in your FatSecret Platform API client ID and client secret. Keep `.env` private. Do not add a `VITE_` prefix to either credential.

```bash
npm install
npm run dev
```

The local Vite server binds to `127.0.0.1`. Food search and detail requests use the local server-side middleware, so the FatSecret client secret and access tokens are never sent to the browser. Without credentials, the diary layout still opens, but food lookup cannot work.

## FatSecret setup

Register an application in the FatSecret Platform API, copy its client ID and client secret, and put them in the server environment as `FATSECRET_CLIENT_ID` and `FATSECRET_CLIENT_SECRET`. The server requests OAuth 2.0 client-credentials tokens and calls FatSecret with Bearer authentication. FatSecret requires token requests to pass through a proxy and restricts which server IP addresses may request tokens. Allow-list the actual outbound IP address or range for the environment that will run this app. A serverless host may not have a stable outbound IP, so confirm this with FatSecret before relying on Vercel.

Ordinary food search and serving details use the `basic` scope through method-based calls to `/rest/server.api`. FatSecret’s [OAuth 2.0 guide](https://platform.fatsecret.com/docs/guides/authentication/oauth2) demonstrates method-based `foods.search` with `basic`; some versioned docs show `premier` for URL-path endpoints. This app uses method-based calls, so confirm account entitlements before switching endpoint styles. The “Describe a meal” feature uses the `nlp` scope. FatSecret lists Natural Language Processing as a separately enabled add-on and may charge separately for usage. If the account does not have NLP access, use the Search food tab instead.

FatSecret requires the following attribution snippet when its API content is displayed:

```html
<a href="https://platform.fatsecret.com">Powered by fatsecret Platform API</a>
```

## Personal data and targets

Diary entries and the targets you set are saved in this browser's local storage. Entries keep only your date, meal, quantity, and FatSecret food/serving IDs. Food names and nutrient values are fetched again from FatSecret and kept in memory, not saved to disk. The log is local to this browser and is not synchronized across devices.

The app does not assume a calorie or macro target. Set your own targets if you want progress indicators.

## Vercel

The Vercel function at `/api/fatsecret` keeps OAuth on the server. Before using a Vercel deployment, add these environment variables in the Vercel project settings:

- `FATSECRET_CLIENT_ID`
- `FATSECRET_CLIENT_SECRET`
- `APP_PASSWORD` (required; use a strong passphrase)

The hosted API fails closed if `APP_PASSWORD` is missing. The app asks for that passphrase, keeps it in memory for the current page session, and sends it only over the same-origin HTTPS API. This protects the FatSecret proxy from anonymous use; it does not create user accounts or sync the local diary. Also verify FatSecret allows the deployment's outbound IP. Do not publish or configure credentials until the FatSecret IP allow-list and app password are in place.

```bash
npm run lint
npm run build
```
