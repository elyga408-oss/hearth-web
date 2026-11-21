# Hearth

**The family kitchen-table assistant that still works when the internet doesn’t.**

Built for the [#BuildHybridAI](https://firebasehybridaihackathon.devpost.com/) Firebase AI Logic hybrid hackathon.

Demo household: **The Clatterbuck family** (made-up data only — no real family names).

## Value proposition

Families live through fridge papers, group texts, and memory. Cloud assistants vanish in an outage — and they send private notes to a server. Hearth routes each feature through **Firebase AI Logic hybrid inference**:

- Private check-ins → `ONLY_ON_DEVICE` (refuse if Nano isn’t there; never silent cloud)
- Everyday jobs (flyers, binder Q&A) → `PREFER_ON_DEVICE`
- Heavy weekly recaps → `PREFER_IN_CLOUD`

Every answer shows a badge: **on this computer** or **cloud**, from `response.inferenceSource`.

## Stack

- Vite + TypeScript + React
- Firebase JS SDK (`firebase/ai` Hybrid Inference, `GoogleAIBackend`)
- Spark (free) plan only — **no billing account**
- App Check (classic reCAPTCHA v3; debug token OK for judges)
- Auth (Google) + Firestore offline (`persistentLocalCache`)
- Apache-2.0

## Setup

```bash
cd hearth-web
cp .env.example .env.local
# Fill Spark project keys (Liz / elyga408 Google account)
npm install
npm run dev
```

### Chrome on-device (Gemini Nano)

1. Chrome 139+ on desktop, enough free disk (~22 GB) and RAM.
2. Enable: `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`
3. In the app, click **Prepare on-device model** (shows download progress).
4. Generate — badge should read **on this computer** when Nano is ready.

### Cloud fallback test

Open the same page in a browser **without** Gemini Nano (or before the model finishes downloading). Generate again — badge should read **cloud** under `PREFER_ON_DEVICE`.

## AI tools used while building

- **Cursor** (Composer / agent coding on Liz’s Mac)
- Endymion (Grok Bot) — plan, review, video, Devpost (planned)
- Firebase documentation / AI Logic hybrid guides

## Hard rules we follow

1. All AI inference through Firebase AI Logic only.
2. App Check on.
3. Spark plan — never add billing.
4. No real family data.
5. No public push / Hosting deploy / Devpost submit without Liz’s OK.

## Status

- [x] Scaffold + Hello hybrid UI + inference badge (cloud + on this computer verified)
- [x] Firebase Spark project wired (`hearth-clatterbuck`)
- [x] App Check via classic `ReCaptchaV3Provider` (+ debug token for local)
- [x] Family Board (Auth Google + Firestore offline cache + per-family rules)
- [x] Snap-a-Flyer started (photo → JSON schema events, `PREFER_ON_DEVICE` + badge)
- [x] Outage Card / Private Check-in / Weekly Recap
- [x] Remote Config (defaults in code; console params optional)
- [ ] PWA service worker + Hosting

## Console checklist (Liz, Spark only — no billing)

1. Authentication → enable **Google** sign-in.
2. Firestore → create database (production mode) → paste `firestore.rules` (do not deploy from CI without Liz OK).
3. App Check → register **reCAPTCHA** (classic v3 site key + secret), not Fraud Defense / Enterprise.

## License

Apache-2.0 — see [LICENSE](./LICENSE).
