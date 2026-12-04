# Attendly — Development Guide

This guide explains how to set up, develop, build, and maintain Attendly.

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 18, TypeScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Routing | React Router DOM |
| Icons | Lucide React |
| Notifications | Sonner |
| Backend Services | Firebase |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| OCR | PaddleOCR.js, Tesseract.js |
| Android | Capacitor |
| Hosting | Firebase Hosting |

## 1. Prerequisites

Install the following tools:

- **Node.js:** 20 LTS recommended.
- **npm:** Included with Node.js.
- **Git:** For source control.
- **Android Studio:** Required for Android development.
- **Android SDK and compatible JDK:** Required for Android builds.

Verify your installation:

```bash
node --version
npm --version
git --version
```

For Android-specific requirements, see [Android Setup](ANDROID_SETUP.md).

## 2. Clone the Repository

```bash
git clone https://github.com/vineel-kolli/Attendence_tracker.git
cd Attendence_tracker
```

## 3. Install Dependencies

```bash
npm install
```

This installs the dependencies defined in `package.json`.

## 4. Configure Firebase

Attendly uses Firebase Authentication and Cloud Firestore.

Create a `.env` file in the project root:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

Replace the placeholder values with the configuration from your Firebase project.

See [Firebase Setup](FIREBASE_SETUP.md) for:
- Firebase project configuration.
- Authentication setup.
- Firestore database setup.
- Security rules and indexes.
- Android Firebase configuration.

**Important:** Vite exposes variables prefixed with `VITE_` in the client application. Do not put private server credentials or secrets in these variables. Protect user data through properly configured Firebase Security Rules.

## 5. Run the Development Server

```bash
npm run dev
```

Vite starts the local development server and displays its URL in the terminal.

Open that URL in your browser to use the application.

## 6. Build the Application

Create a production build:

```bash
npm run build
```

The generated production files are placed in:

```text
dist/
```

Preview the production build locally:

```bash
npm run preview
```

## 7. Android Development

Attendly uses Capacitor to package the web application as an Android application.

After making frontend changes, build and synchronize the Android project:

```bash
npm run build
npx cap sync android
```

Open the Android project in Android Studio:

```bash
npx cap open android
```

You can then build and run the application using Android Studio.

For APK generation, signing, installation, and release instructions, see [Android Setup](ANDROID_SETUP.md).

## 8. Deploy to Firebase Hosting

Install the Firebase CLI if it is not already installed:

```bash
npm install -g firebase-tools
```

Authenticate with Firebase:

```bash
firebase login
```

Build the application:

```bash
npm run build
```

Deploy the hosting build:

```bash
firebase deploy --only hosting
```

Make sure the Firebase project and Hosting configuration are correctly selected before deploying.

## 9. Project Structure

The following is a high-level overview of the source code:

```text
Attendence_tracker/
├── android/              # Capacitor Android project
├── docs/                 # Project documentation
├── public/               # Static public assets
├── src/
│   ├── app/
│   │   ├── components/   # Reusable UI components
│   │   └── screens/      # Application screens
│   ├── assets/           # Images and other assets
│   ├── dev/              # Development-related code
│   ├── styles/           # Application styles
│   ├── types/            # TypeScript definitions
│   ├── utils/            # Application utilities and services
│   └── main.tsx          # Application entry point
├── package.json
├── capacitor.config.*
└── vite.config.*
```

## 10. Key Application Areas

### Attendance Management
- Record present and absent classes.
- Maintain subject-wise attendance.
- Review attendance history.
- Manage holidays and attendance baselines.

### Timetable Management
- Configure weekly schedules.
- Assign subjects to periods.
- Support different weekday schedules.

### Timetable Image Scanning
- Extract timetable information from images using OCR.
- Reconstruct timetable data from recognized text.
- Review and edit extracted information before saving.

OCR accuracy depends on image quality, layout, and text clarity. Extracted information should be reviewed before saving.

### Attendance Prediction
- Select future dates.
- Simulate attendance decisions.
- Calculate projected attendance percentages.

### Authentication and Cloud Sync
- Authenticate users through Firebase Authentication.
- Store user-specific information in Cloud Firestore.
- Synchronize data across devices using the same account.

## 11. Useful npm Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production build |
| `npm run preview` | Preview the production build |
| `npm run cap:sync` | Synchronize web assets and plugins with native projects |
| `npm run cap:open:android` | Open the Android project in Android Studio |
| `npm run android:build` | Build web assets, sync Android, and open Android Studio |

## 12. Contributing

Contributions, bug reports, and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test the application.
5. Submit a pull request.

## License

Attendly is distributed under the MIT License. See the [LICENSE](../LICENSE) file for details.
