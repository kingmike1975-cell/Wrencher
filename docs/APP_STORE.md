# Wrencher on the App Store

The iPhone app is the same game as the website, wrapped with [Capacitor](https://capacitorjs.com). Nothing about the
web version changes: `public/index.html` stays the one source, and the app is built from it.

## How it fits together

- `tools/make-app.mjs` builds `app/www/` from `public/index.html`: sounds and the two fonts are bundled (`app/fonts/`),
  the service worker and web manifest are left out, and `/api/*` calls go to the site named in `app/app.json`.
  `npm run build` runs it, and the Playwright test `tests/app.spec.js` checks the result makes no outside requests.
- `capacitor.config.json` + `ios/`: the Xcode project. Bundle ID `com.kingmike.wrencher`, iPhone only, landscape only,
  no status bar, home bar hidden, edge swipes go to the game first (`ios/App/App/App.swift`).
- Icon: `ios/App/App/Assets.xcassets/AppIcon.appiconset` (1024 px, the web icon doubled). Launch screen: `Splash.imageset`.
- CI job `ios` compiles the app for the simulator on every PR (unsigned), so a broken native build shows up early.
- The Worker answers the app across origins (`capacitor://localhost`) and has `DELETE /api/account`, used by the
  in-game DELETE PROFILE button (Apple requires in-app deletion when an app lets you make an account).
- `public/privacy.html` is the privacy policy and support page (served at `/privacy.html`).

## Updating the app after a game change

```
npm run app        # rebuilds app/www and copies it into ios/ (needs Node 24)
npm run app:open   # opens Xcode
```

Then in Xcode raise the build number (target App > General > Build), Product > Archive, and upload.

## Steps that need the Apple developer account (once it is approved)

1. **Set the live site** in `app/app.json` (`"site": "https://..."`, the address the web game is served from) so
   cloud saves, the daily board and feedback work in the app. Empty = the app plays with saves on the phone only.
2. **Register the bundle ID** at developer.apple.com > Certificates, IDs & Profiles > Identifiers:
   `com.kingmike.wrencher` (it cannot be changed after the first upload; change it in `capacitor.config.json` and
   `ios/App/App.xcodeproj` first if you want another).
3. **Create the app** in App Store Connect > Apps > + New App: platform iOS, name "Wrencher" (or another if taken),
   primary language English, that bundle ID, any SKU (e.g. `wrencher1`).
4. **Either** sign and upload from the Mac (below) **or** make an App Store Connect API key (Users and Access >
   Integrations > App Store Connect API, role App Manager) and add it as GitHub secrets so CI can upload to
   TestFlight without the Mac: `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the .p8 file's text), plus `APPLE_TEAM_ID`.

## Steps that need the Mac

1. Install Xcode from the Mac App Store and Node 24.
2. In the repo clone: `git pull`, `npm ci`, `npm run app`, `npm run app:open`.
3. Xcode > Settings > Accounts: sign in with the Apple developer account.
4. Target App > Signing & Capabilities: tick "Automatically manage signing", pick your team.
5. Plug in the iPhone (or pick it over Wi-Fi), press Run to try it on the phone.
6. Product > Archive > Distribute App > App Store Connect > Upload. It shows up in TestFlight after processing
   (10 to 30 minutes).

## App Store Connect listing checklist

- **Screenshots**: 6.9-inch iPhone, landscape 2868 x 1320 (at least 1, up to 10). Can be made from the simulator or
  generated from the game in CI.
- **Description, keywords, promotional text, support URL** (`<site>/privacy.html` works, it has a support section),
  **privacy policy URL** (`<site>/privacy.html`).
- **App Privacy**: data linked to the user, used only for app functionality, not for tracking:
  User Content (feedback text, other user content = profile name), Gameplay Content (saves, scores),
  Identifiers > User ID (the profile). Diagnostics: none. No tracking.
- **Age rating** questionnaire: infrequent/mild cartoon violence (the wrench, the gulag ending), infrequent/mild
  crude humour, infrequent/mild alcohol and tobacco references (bottles, belomor). Likely 12+.
- **Category**: Games > Arcade. Price: free or paid, your choice (paid needs the Paid Apps agreement and banking/tax).
- **Export compliance**: already answered in the app (`ITSAppUsesNonExemptEncryption = NO`; it only uses HTTPS).
