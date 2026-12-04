<div align="center">

<img src="./src/assets/logo.png" alt="Attendly Logo" width="96" />

# Attendly

### Smart Attendance Tracking for Students

Track attendance, manage timetables, scan timetable images, and predict your future attendance — all in one place.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Attendly-111827?style=for-the-badge)](https://attendence-tracker2.web.app)
[![Latest Release](https://img.shields.io/github/v/release/vineel-kolli/Attendence_tracker?style=for-the-badge)](https://github.com/vineel-kolli/Attendence_tracker/releases)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Backend-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com/)
[![Capacitor](https://img.shields.io/badge/Capacitor-Android-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)](https://capacitorjs.com/)

</div>

---

## Overview

**Attendly** is a student-focused attendance tracking application designed to help students monitor academic attendance and make informed decisions.

Instead of manually calculating percentages or maintaining attendance records in spreadsheets, Attendly provides a centralized place to:

- Record and review attendance.
- Monitor subject-wise attendance.
- Manage weekly timetables.
- Import timetable information from images using OCR.
- Predict how future classes affect attendance.
- Synchronize data across devices.

Attendly is built as a mobile-first web application and packaged as an Android app using Capacitor.

> **Know your attendance before it becomes a problem.**

## Features

### 📊 Dashboard

Get an overview of your academic attendance.

- Overall attendance percentage.
- Total, attended, and missed classes.
- Subject-wise attendance statistics.
- Attendance status indicators.
- Support for entering an existing attendance baseline.

### ✅ Attendance Tracking

Record attendance period by period.

- Mark classes as present or absent.
- Support for theory and laboratory subjects.
- Review daily attendance.
- Edit previously recorded attendance.
- Maintain attendance history.
- Exclude holidays from attendance calculations.

### 📅 Calendar

Review attendance through a monthly calendar.

- Monthly attendance overview.
- Color-coded attendance information.
- Select individual dates.
- Review and edit attendance records.
- Mark holidays with custom reasons.

### 📈 Attendance Prediction

Understand how future attendance decisions affect your percentage.

- Select future dates.
- Plan attendance for upcoming classes.
- Calculate projected attendance.
- Compare current and predicted percentages.
- Simulate attending or missing upcoming classes.

### 🗓️ Timetable Management

Create and manage a weekly class schedule.

- Configure periods for individual weekdays.
- Assign subjects to timetable periods.
- Support different weekday schedules.
- Configure theory and laboratory subjects.
- Use timetable information for attendance calculations.

### 🖼️ Timetable Image Scanning

Import timetable information from an image instead of entering every period manually.

- Select a timetable image for scanning.
- Extract timetable text using OCR.
- Reconstruct timetable information.
- Review and edit extracted information before saving.

OCR results should be reviewed before saving because image quality, handwriting, and timetable layouts can affect recognition accuracy.

### ☁️ Authentication and Cloud Sync

Attendly uses Firebase services for user authentication and cloud data storage.

- User accounts and authentication.
- User-specific Firestore data.
- Synchronization across devices using the same account.
- Local data handling and cloud synchronization.

### ⚙️ Settings and Configuration

Customize the application to match your academic schedule.

- Configure period duration.
- Configure periods per weekday.
- Manage subjects.
- Set subject types.
- Configure attendance baseline.
- Manage timetable settings.

## Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 18, TypeScript |
| Build tool | Vite |
| Styling | Tailwind CSS |
| Routing | React Router |
| UI icons | Lucide React |
| Backend services | Firebase |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| OCR | PaddleOCR.js and Tesseract.js |
| Android integration | Capacitor |
| Hosting | Firebase Hosting |

## Live Demo

Try Attendly in your browser:

**[Open Attendly Web App](https://attendence-tracker2.web.app)**

## Android Application

Attendly is also available as an Android APK.

Visit the repository's [GitHub Releases](https://github.com/vineel-kolli/Attendence_tracker/releases) page to find available versions and download the APK attached to a release.

### Installation

1. Open the GitHub Releases page.
2. Download the APK asset from the release.
3. Open the downloaded APK on your Android device.
4. Allow installation from the relevant source if Android requests it.
5. Follow the installation prompts.

**Minimum Android version:** Android 7.0 (API 24).

### Updating an Existing Installation

When installing a newer compatible APK:

- Install it over the existing application.
- Keep the same application package and signing identity.
- Android will prompt you to confirm the update.
- Existing application data is normally preserved.

Updates are currently distributed through APK downloads; publishing a GitHub release does not automatically install updates on users' devices.

## Getting Started

### Prerequisites

- Node.js (20 LTS recommended).
- npm.
- Git.
- Android Studio and Android SDK (only for Android development).
- Compatible Java JDK (for Android builds).

### Clone the Repository

```bash
git clone https://github.com/vineel-kolli/Attendence_tracker.git
cd Attendence_tracker
```

### Install Dependencies

```bash
npm install
```

### Configure Firebase

Create a `.env` file in the project root and configure the Firebase web application settings.

Refer to the [Firebase Setup Guide](docs/FIREBASE_SETUP.md) for the complete configuration instructions.

### Start Development Server

```bash
npm run dev
```

Vite will provide a local development URL in the terminal.

### Build for Production

```bash
npm run build
```

The production web build is generated in the `dist/` directory.

## Android Development

Attendly uses Capacitor to package the web application for Android.

Build and synchronize the Android project:

```bash
npm run build
npx cap sync android
```

Open the Android project:

```bash
npx cap open android
```

For detailed Android setup and APK build instructions, see [Android Setup](docs/ANDROID_SETUP.md).

## Attendance Baseline

Students who already have attendance records before using Attendly can enter their existing attendance information.

For example:

```text
Total classes:      120
Classes attended:    95
```

This helps the application calculate attendance using previously accumulated academic records rather than starting from zero.

## Documentation

Detailed guides for developers:

| Document | Description |
|---|---|
| [Development Guide](docs/DEVELOPMENT.md) | Project setup, structure, development, and build workflow |
| [Firebase Setup](docs/FIREBASE_SETUP.md) | Firebase Authentication, Firestore, and configuration |
| [Android Setup](docs/ANDROID_SETUP.md) | Capacitor setup, Android builds, and APK distribution |

## Project Structure

```text
Attendence_tracker/
├── android/                 # Native Android project
├── docs/                    # Project documentation
├── public/                  # Static assets
├── src/
│   ├── app/
│   │   ├── components/       # Reusable UI components
│   │   └── screens/          # Application screens
│   ├── assets/               # Application assets
│   ├── types/                # TypeScript types
│   ├── utils/                # Attendance, OCR, Firebase utilities
│   └── main.tsx              # Application entry point
├── package.json
├── capacitor.config.*
└── vite.config.*
```

## Releases

See [GitHub Releases](https://github.com/vineel-kolli/Attendence_tracker/releases) for published versions and APK downloads.

## Contributing

Contributions, bug reports, and suggestions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Make your changes.
4. Test your changes.
5. Submit a pull request.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.

