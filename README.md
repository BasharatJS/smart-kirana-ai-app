# DukaanSaathi AI

Offline-first Smart Kirana & Udhaar Khata manager — Expo SDK 58, Expo Router, NativeWind, expo-sqlite, Supabase, Gemini.

See [docs/PLAN.md](docs/PLAN.md) for the architecture, features and milestones.

## Run

```bash
npm install
cp .env.example .env.local   # optional: Supabase keys
npx expo start --web         # browser
npx expo start               # then press a (Android) — needs a dev build for camera/audio
```

## Checks

```bash
npm run typecheck
npx expo lint
npm run export:web
```
