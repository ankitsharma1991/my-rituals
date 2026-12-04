# MY RITUALS

**Your Traditions. Your Beliefs. Your Moments.**

MY RITUALS is a mobile-first, multi-religion platform built with React, Vite, Tailwind CSS, Express, and Firebase Authentication/Firestore. It connects communities across India with verified practitioners, household and online services, community events with QR passes, learning programmes, preparation checklists, multi-community calendars, and 1-to-1 messaging.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, `qrcode`
- **Backend:** Express (`server.ts`) running via `tsx` with a persistent JSON data store (`.data/my_rituals_store.json`)
- **Authentication & Security:** Mobile OTP verification + Firebase Google Sign-In (`firebase-applet-config.json`, `firestore.rules`)

---

## Prerequisites

- **Node.js** `v20.x` or later (includes `npm`)
- **For Android builds:** [Android Studio](https://developer.android.com/studio) (includes Android SDK & Gradle) and JDK 17+
- **For iOS builds:** macOS with [Xcode](https://developer.apple.com/xcode/) 15+, CocoaPods (`sudo gem install cocoapods`), and an Apple Developer account (required for physical devices and App Store/TestFlight distribution)

---

## 1. Local Setup & Running the Project

### Step 1: Install dependencies

```bash
npm install
```

### Step 2: Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

Example `.env`:

```env
PORT=3000
APP_URL="http://localhost:3000"
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

### Step 3: Verify Firebase configuration (Google Sign-In)

Ensure `firebase-applet-config.json` exists in the project root with your Firebase web app config (`projectId`, `apiKey`, `authDomain`, `appId`, `firestoreDatabaseId`).

If you run on a new domain or `localhost`, confirm that domain is listed under **Firebase Console → Authentication → Settings → Authorized domains**.

### Step 4: Start the development server

```bash
npm run dev
```

This starts the Express API (`/api/v1/*`) and mounts the Vite dev server on **http://localhost:3000**.

> **Fresh Install Flow:** On first load, the app opens with the 3-screen splash sequence followed by the Login screen (Google Sign-In and Mobile OTP). For local testing with Mobile OTP, the demo OTP code is `482910`. To replay the splash and login screens later, open **Profile → Sign Out / Splash & Login** (or clear browser `localStorage`).

### Step 5: Type-check and build for production

```bash
# Run TypeScript type checks
npm run lint

# Build the frontend bundle into dist/
npm run build

# Run the production server serving dist/ and /api/v1/*
NODE_ENV=production npx tsx server.ts
```

---

## Available Scripts

| Script | Description |
| :--- | :--- |
| `npm run dev` | Runs `server.ts` with `tsx` (Express API + Vite dev middleware on port 3000) |
| `npm run build` | Builds the production client bundle into `dist/` |
| `npm run lint` | Runs TypeScript type checking (`tsc --noEmit`) |
| `npm run preview` | Previews the static Vite production build |
| `npm run clean` | Removes `dist/` build artifacts |

---

## Project Structure

```text
├── server.ts                     # Express API (/api/v1/*) + Vite middleware / static server
├── server/
│   ├── seed.ts                   # Multi-religion seed data (practitioners, services, events, courses)
│   └── store.ts                  # Persistent JSON data store (.data/my_rituals_store.json)
├── src/
│   ├── App.tsx                   # Role-based navigation, fresh-install splash/login gating, overlays
│   ├── firebase.ts               # Firebase Auth (Google Sign-In) & Firestore initialization
│   ├── api/client.ts             # Typed REST API client
│   ├── types/rituals.ts          # Shared TypeScript interfaces
│   └── components/               # OnboardingFlow, HomeView, DiscoverView, EventsView, LearningView, etc.
├── firebase-applet-config.json   # Firebase web app configuration
├── firebase-blueprint.json       # Firestore data model blueprint
└── firestore.rules               # Firestore security rules
```

---

## 2. Generating Android (APK / AAB) and iOS (IPA) Applications

Because MY RITUALS is a React + Vite web application paired with an Express API backend, the fastest way to package it as a native **Android** and **iOS** app is with **[Capacitor](https://capacitorjs.com/)**.

### Important: Hosting the Backend API

Mobile apps installed on a phone cannot run `server.ts` locally inside the device. Before building the mobile app:

1. Deploy this project (the Express server + `/api/v1/*` routes) to a cloud host with HTTPS (e.g., Google Cloud Run, Render, Railway, or Fly.io) — for example, `https://your-my-rituals-backend.example.com`.
2. Choose one of two Capacitor modes:
   - **Option A — Hosted Web Wrapper (Simplest):** Point Capacitor's `server.url` directly to your deployed HTTPS URL. All `/api/v1/*` calls and Firebase Auth work identically to the web app.
   - **Option B — Bundled Local Assets (`dist/`):** Bundle `dist/` inside the APK/IPA, update `src/api/client.ts` to prefix requests with `import.meta.env.VITE_API_BASE_URL` (pointing to your deployed HTTPS server), and enable CORS in `server.ts` for `capacitor://localhost` and `http://localhost`.

---

### Step 1: Install and Initialize Capacitor

Run these commands from the project root:

```bash
npm install @capacitor/core
npm install -D @capacitor/cli
npx cap init "MY RITUALS" "com.myrituals.app" --web-dir dist
```

This creates `capacitor.config.ts`. For **Option A** (pointing to your deployed HTTPS server), update `capacitor.config.ts`:

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myrituals.app',
  appName: 'MY RITUALS',
  webDir: 'dist',
  server: {
    url: 'https://YOUR-DEPLOYED-APP-URL',
    cleartext: false,
  },
};

export default config;
```

*(If using **Option B** with bundled offline web assets, omit the `server.url` property and set `VITE_API_BASE_URL` before running `npm run build`.)*

---

### Step 2: Build the Android App (`.apk` / `.aab`)

1. **Install the Android platform and build web assets:**

   ```bash
   npm install @capacitor/android
   npm run build
   npx cap add android
   npx cap sync android
   ```

2. **Generate a Debug APK via Gradle CLI:**

   ```bash
   cd android
   ./gradlew assembleDebug
   ```

   Your installable debug APK will be generated at:
   `android/app/build/outputs/apk/debug/app-debug.apk`

3. **Generate a Signed Release APK or Play Store Bundle (`.aab`) in Android Studio:**

   ```bash
   npx cap open android
   ```

   In Android Studio:
   - Wait for Gradle sync to finish.
   - Go to **Build → Generate Signed App Bundle / APK**.
   - Select **APK** (for direct device installation) or **Android App Bundle (AAB)** (for Google Play Store).
   - Create or select your keystore (`.jks`), choose the **release** build variant, and click **Create**.

---

### Step 3: Build the iOS App (`.ipa`) — macOS Only

1. **Install the iOS platform and sync:**

   ```bash
   npm install @capacitor/ios
   npm run build
   npx cap add ios
   npx cap sync ios
   ```

2. **Open the project in Xcode:**

   ```bash
   npx cap open ios
   ```

3. **Configure Signing & Run on Simulator or Device:**
   - Select the **App** target in Xcode → **Signing & Capabilities**.
   - Select your **Team** (Apple Developer account) and verify the **Bundle Identifier** (`com.myrituals.app`).
   - Pick an iOS Simulator or connected iPhone and press **Run (`Cmd + R`)** to test.

4. **Export `.ipa` for TestFlight or App Store:**
   - Select **Any iOS Device (arm64)** as the build target.
   - Go to **Product → Archive**.
   - In the **Organizer** window, select the archive and click **Distribute App** → choose **App Store Connect** (for TestFlight/App Store) or **Ad Hoc / Development** (for direct `.ipa` export).

---

### Step 4: Configuring Google Sign-In for Native Android & iOS WebViews

Browser popups (`signInWithPopup`) are restricted inside native Android/iOS WebViews. For production native mobile builds:

1. Install a native Capacitor Firebase Auth plugin such as `@capacitor-firebase/authentication`:
   ```bash
   npm install @capacitor-firebase/authentication
   npx cap sync
   ```
2. **Android:** In **Firebase Console → Project Settings**, register an Android app (`com.myrituals.app`), add your debug and release **SHA-1** and **SHA-256** fingerprints, and place the downloaded `google-services.json` inside `android/app/`.
3. **iOS:** Register an iOS app (`com.myrituals.app`) in Firebase Console, place `GoogleService-Info.plist` inside `ios/App/App/`, and add the `REVERSED_CLIENT_ID` URL scheme in Xcode (`Info.plist`).
4. Call the native plugin's `FirebaseAuthentication.signInWithGoogle()` when `Capacitor.isNativePlatform()` is `true`, and pass the returned Firebase ID token to `/api/v1/auth/google` just like the web flow.

---

### Updating the Mobile Apps After Code Changes

Whenever you update the React app:

```bash
npm run build
npx cap sync
```

Then rebuild in Android Studio or Xcode.
