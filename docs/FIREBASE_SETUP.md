# Firebase Setup Guide

This guide explains how to configure Firebase Authentication, Cloud Firestore, and Firebase Hosting for Attendly.

## Table of Contents

1. [Firebase Project](#1-create-a-firebase-project)
2. [Authentication](#2-enable-authentication)
3. [Cloud Firestore](#3-create-cloud-firestore)
4. [Web App Configuration](#4-register-the-web-app)
5. [Environment Variables](#5-configure-environment-variables)
6. [Android Firebase Configuration](#6-configure-the-android-app)
7. [Firestore Security Rules](#7-configure-firestore-security-rules)
8. [Firestore Indexes](#8-firestore-indexes)
9. [Firebase Hosting](#9-deploy-to-firebase-hosting)
10. [Data Structure](#10-firestore-data-structure)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Create a Firebase Project

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Sign in with your Google account.
3. Select **Create a project** or **Add project**.
4. Enter a project name.
5. Complete the project creation steps.

Google Analytics is optional for this application.

> If you are configuring the existing Attendly deployment, use the existing Firebase project instead of creating another one. The repository's `.firebaserc` currently selects `attendence-tracker2` as its default project.

## 2. Enable Authentication

Attendly supports email/password authentication and Google sign-in.

1. Open **Firebase Console → Authentication**.
2. Select **Get started**, if prompted.
3. Open the **Sign-in method** section.
4. Enable **Email/Password**.
5. Enable **Google** sign-in.
6. For Google sign-in, select a project support email.
7. Save the changes.

The application sends an email verification message after email/password registration.

## 3. Create Cloud Firestore

1. Open **Firebase Console → Firestore Database**.
2. Select **Create database**.
3. Choose a production-oriented setup.
4. Select a database location.
5. Complete database creation.

For users primarily in India, `asia-south1` (Mumbai) may be a suitable location.

**Important:** Choose the location carefully. A Firestore database location cannot simply be changed after creation.

Do not leave the database accessible through open test-mode rules. Configure the restrictive rules in Section 7 before using the application with real user data.

## 4. Register the Web App

1. Open **Firebase Console → Project settings**.
2. Find the **Your apps** section.
3. Select the Web (`</>`) icon.
4. Enter an app nickname, such as `Attendly Web`.
5. Register the app.
6. Copy the Firebase configuration values.

The configuration contains values such as:

- API key
- Auth domain
- Project ID
- Storage bucket
- Messaging sender ID
- App ID

You will use these values in the environment file.

## 5. Configure Environment Variables

### Create `.env`

Create a `.env` file in the project root:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

Replace the placeholder values with the configuration from your Firebase Web App.

The application explicitly checks for these required variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

The remaining configuration values should also be populated from your Firebase project.

### Protect local environment files

Ensure the following entries are present in `.gitignore`:

```gitignore
.env
.env.local
.env.*.local
```

Restart the Vite development server after changing environment variables:

```bash
npm run dev
```

**Security note:** Vite exposes variables prefixed with `VITE_` in the client-side application. Firebase web configuration values, including the API key, are not server-side secrets. Never put private service-account keys, private credentials, or other server secrets in these variables. Protect user data with Firebase Authentication and Firestore Security Rules.

## 6. Configure the Android App

Attendly uses Capacitor and the `@capacitor-firebase/authentication` plugin for native Google sign-in.

The Android application ID is:

```text
com.student.attendance.calculator
```

### 6.1 Register the Android app

1. Open **Firebase Console → Project settings**.
2. Under **Your apps**, select **Add app**.
3. Choose **Android**.
4. Enter this Android package name:

   `com.student.attendance.calculator`

5. Complete registration.

The package name must match the Android application's `applicationId` in:

```text
android/app/build.gradle
```

### 6.2 Register signing certificate fingerprints

Google sign-in on Android requires the appropriate signing certificate fingerprints to be registered with the Firebase Android app.

From the project root, run:

```bash
cd android
./gradlew signingReport
```

Find the SHA-1 and SHA-256 fingerprints for the debug and release signing configurations.

In Firebase Console:

1. Open **Project settings**.
2. Select the registered Android app.
3. Add the relevant SHA certificate fingerprints.
4. Save the changes.

Register fingerprints for every signing configuration you intend to use, including the release certificate.

### 6.3 Download `google-services.json`

1. Open the registered Android app in Firebase Console.
2. Download `google-services.json`.
3. Place it at:

```text
android/app/google-services.json
```

Do not rename the file or place it in `src/`.

The Android Gradle configuration applies the Google Services plugin when this file is present. The file supplies Android Firebase configuration to the native build and is relevant to the native authentication setup.

It is Firebase configuration, not a server-side secret. Do not confuse it with a service-account private key.

### 6.4 Synchronize the Android project

From the project root:

```bash
npm run build
npx cap sync android
npx cap open android
```

### 6.5 How Google sign-in works

Attendly uses different Google sign-in flows depending on the platform:

- **Web:** Uses Firebase Authentication's `signInWithPopup`.
- **Android:** Uses `FirebaseAuthentication.signInWithGoogle()` to obtain a native Google ID token. The application converts that token into a Firebase credential using `GoogleAuthProvider.credential()` and signs in with `signInWithCredential()`.

After authentication, the application reads or creates the user's Firestore profile.

If Google sign-in fails on Android, check the package name, SHA fingerprints, Google provider configuration, and `google-services.json`.

## 7. Configure Firestore Security Rules

Attendly stores each user's profile and application data under that user's Firebase Authentication UID.

### 7.1 Open the Rules editor

1. Open **Firebase Console → Firestore Database**.
2. Select the **Rules** tab.

### 7.2 Configure the rules

Use the following rules for the current application data paths:

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // A user can access only their own profile document.
    match /users/{userId} {
      allow read, write: if request.auth != null
                         && request.auth.uid == userId;

      // A user can access only their own application data.
      match /data/{documentId} {
        allow read, write: if request.auth != null
                           && request.auth.uid == userId;
      }
    }

    // Deny access to all other documents.
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

### 7.3 Publish and verify

1. Review the rules.
2. Select **Publish**.
3. Test the application with an authenticated account.
4. Confirm that one account cannot read or modify another account's data.

These rules enforce ownership based on the document path and authenticated UID. They do not provide field-level validation of profile or application data; add validation rules if the application later needs stricter restrictions on which fields users can modify.

Never use unrestricted rules such as:

```javascript
allow read, write: if true;
```

## 8. Firestore Indexes

The current implementation reads and writes individual documents using document references.

No custom composite indexes are currently required by the application's existing Firestore operations.

If a future query requires a composite index, Firestore will return an error with a link to create the required index.

You can also manage indexes from **Firestore Database → Indexes**.

## 9. Deploy to Firebase Hosting

The repository already contains a `firebase.json` configuration that:

- Uses `dist` as the public directory.
- Ignores configuration files and dependencies.
- Rewrites application routes to `/index.html` for single-page application routing.

### 9.1 Install Firebase CLI

```bash
npm install -g firebase-tools
```

### 9.2 Sign in

```bash
firebase login
```

### 9.3 Verify the selected Firebase project

```bash
firebase projects:list
firebase use
```

The repository's current default project is `attendence-tracker2`.

Before deploying, make sure you are targeting the intended Firebase project. If necessary, select another project explicitly:

```bash
firebase use YOUR_PROJECT_ID
```

### 9.4 Build and deploy

```bash
npm run build
firebase deploy --only hosting
```

The generated production files are deployed from `dist/`.

After deployment, Firebase displays the Hosting URL, typically:

```text
https://YOUR_PROJECT_ID.web.app
```

## 10. Firestore Data Structure

The current application stores data using the following document paths:

```text
users/
└── {userId}/
    ├── User profile document
    │
    └── data/
        ├── settings
        ├── subjects
        ├── timetable
        └── attendance
```

The profile document is stored at:

```text
users/{userId}
```

Application data documents are stored at:

```text
users/{userId}/data/settings
users/{userId}/data/subjects
users/{userId}/data/timetable
users/{userId}/data/attendance
```

The profile document contains user account information such as UID, email, verification status, and profile completion status.

The application data documents store the corresponding settings, subjects, timetable, and attendance information.

Each user's data is separated using their Firebase Authentication UID.

## 11. Troubleshooting

### Firebase configuration errors

**Possible causes:**
- Missing or incorrect environment variables.
- Incorrect Firebase project configuration.
- Development server not restarted after changing `.env`.

**Check:**
1. Verify the `.env` file is in the project root.
2. Compare its values with Firebase Project Settings.
3. Restart the development server.
4. Check the browser console for the actual error.

### Missing or insufficient permissions

**Possible causes:**
- The user is not authenticated.
- Firestore rules do not match the requested document path.
- The rules have not been published.
- The application is connected to a different Firebase project.

**Check:**
1. Confirm the user is signed in.
2. Verify the requested document path.
3. Check the Firestore Rules tab.
4. Confirm the active Firebase project.

### Google sign-in not working on Android

**Check:**
1. Confirm Google sign-in is enabled in Firebase Authentication.
2. Confirm the Android package name is `com.student.attendance.calculator`.
3. Verify the relevant SHA-1 and SHA-256 fingerprints.
4. Confirm `google-services.json` is in `android/app/`.
5. Rebuild and synchronize the Android project.

### Data not syncing

**Check:**
1. Confirm both devices use the same account.
2. Check the browser or Android logs for Firestore errors.
3. Verify network connectivity.
4. Confirm Firestore is enabled.
5. Verify the published security rules.

### Firebase initialization errors

Check that Firebase is initialized only once in:

```text
src/utils/firebase.ts
```

The application initializes Firebase and exports the Authentication and Firestore instances for other services to use.

---

## Security Best Practices

1. Never commit private service-account keys or private credentials.
2. Keep local environment files out of version control.
3. Remember that `VITE_` variables are exposed to the client.
4. Enforce user data access through Firestore Security Rules.
5. Register the correct Android signing certificate fingerprints.
6. Verify the Firebase project before deploying.
7. Monitor Firebase usage and billing.
8. Consider Firebase App Check as an additional protection after configuring and testing it.

## Useful Firebase Console Links

Replace `YOUR_PROJECT_ID` with your Firebase project ID:

- [Authentication users](https://console.firebase.google.com/project/YOUR_PROJECT_ID/authentication/users)
- [Firestore data](https://console.firebase.google.com/project/YOUR_PROJECT_ID/firestore)
- [Firebase Hosting](https://console.firebase.google.com/project/YOUR_PROJECT_ID/hosting)
- [Firebase usage and billing](https://console.firebase.google.com/project/YOUR_PROJECT_ID/usage)

For current pricing and quotas, consult the [Firebase pricing page](https://firebase.google.com/pricing). Limits and plan details can change, so this guide intentionally does not hardcode free-tier quotas.

## Setup Checklist

- [ ] Firebase project created or existing project selected.
- [ ] Email/Password authentication enabled.
- [ ] Google authentication enabled.
- [ ] Cloud Firestore database created.
- [ ] Firestore security rules published.
- [ ] Web app registered.
- [ ] `.env` configured locally.
- [ ] `.env` excluded from Git.
- [ ] Android app registered with the correct package name.
- [ ] Android signing fingerprints registered.
- [ ] `google-services.json` placed in `android/app/`.
- [ ] Production build completes successfully.
- [ ] Login and Google sign-in tested on the relevant platforms.
- [ ] User data sync tested across sessions.
