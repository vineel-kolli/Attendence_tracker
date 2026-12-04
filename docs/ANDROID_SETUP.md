# Android Setup

Attendly uses [Capacitor](https://capacitorjs.com/) to package the React application as an Android application.

The web application is the primary source of the UI and application logic. Capacitor synchronizes the production web build and native plugins with the Android project.

## 1. Requirements

Install the following tools:

- Node.js 20 LTS recommended
- npm
- Android Studio
- Android SDK
- Java JDK 21 (used for the current Android build configuration)

Check your Java and Node.js installations:

```bash
java -version
node --version
npm --version
```

## 2. Initial Setup

Clone the repository and install dependencies:

```bash
git clone https://github.com/vineel-kolli/Attendence_tracker.git
cd Attendence_tracker
npm install
```

Build the web application:

```bash
npm run build
```

Synchronize the Android project:

```bash
npx cap sync android
```

Open the project in Android Studio:

```bash
npx cap open android
```

Select a connected Android device or emulator and run the application.

## 3. Development Workflow

After changing the web application, rebuild and synchronize the Android project:

```bash
npm run build
npx cap sync android
```

Then run the application again from Android Studio.

Alternatively, use the configured npm command:

```bash
npm run android:build
```

This command builds the web application, synchronizes Android, and opens the Android project in Android Studio.

## 4. Build APK

Run the Gradle commands from the `android/` directory.

### Debug APK

**Linux / macOS**

```bash
cd android
./gradlew assembleDebug
```

**Windows**

```powershell
cd android
gradlew.bat assembleDebug
```

The debug APK is generated at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

### Release APK

Before building a release APK, configure Android release signing for your local environment.

Do not commit signing keys, passwords, or private signing configuration to the repository.

**Linux / macOS**

```bash
cd android
./gradlew clean assembleRelease
```

**Windows**

```powershell
cd android
gradlew.bat clean assembleRelease
```

With release signing configured, the signed APK is generated at:

```text
android/app/build/outputs/apk/release/app-release.apk
```

If signing is not configured, Gradle may generate an unsigned APK instead. An unsigned APK is not ready for normal release distribution.

## 5. Android Version Management

Android application version information is maintained in:

```text
android/app/build.gradle
```

Two important values are:

| Property | Purpose |
|---|---|
| `versionCode` | Internal integer used by Android to identify application updates |
| `versionName` | User-facing application version |

Example:

```gradle
versionCode 2
versionName "1.1.0"
```

Before publishing a new release:

1. Increment `versionCode`.
2. Update `versionName`.
3. Build the release APK.
4. Verify the APK version and signature.
5. Test installation and application functionality.

Every update must use the same application ID and compatible signing identity as the previously installed version.

The Android application ID is:

```text
com.student.attendance.calculator
```

The npm package version in `package.json` is separate from the Android application version.

## 6. Verify the Release APK

After building, navigate to the project root and verify the APK.

### Check application metadata

Using Android SDK Build Tools:

```bash
aapt dump badging android/app/build/outputs/apk/release/app-release.apk | head -n 1
```

Check the package name, version code, and version name in the output.

### Verify the APK signature

```bash
apksigner verify --verbose --print-certs android/app/build/outputs/apk/release/app-release.apk
```

The verification should complete successfully and display the signing certificate information.

## 7. Install and Test

Connect an Android device with USB debugging enabled.

Install the release APK:

```bash
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

The `-r` option reinstalls the application while normally preserving its existing app data, provided the package ID and signing identity are compatible.

Test the application on the device before distributing the APK.

**Minimum supported Android version:** Android 7.0 (API 24).

## 8. Release Distribution

Production APKs should be distributed through [GitHub Releases](https://github.com/vineel-kolli/Attendence_tracker/releases).

Release workflow:

1. Update Android version information.
2. Build the signed release APK.
3. Verify its metadata and signature.
4. Install and test the APK.
5. Create a GitHub Release with the corresponding version tag.
6. Attach `app-release.apk` to the release.

Users can download the APK from the release page and install it manually.

Publishing a GitHub Release does not automatically update existing installations. Users must download and install newer APK versions themselves.

## 9. Android Project Structure

The native Android project is located in:

```text
android/
```

High-level repository structure:

```text
Attendence_tracker/
├── android/                 # Native Android project
├── src/                     # React application source
├── public/                  # Static public assets
├── docs/                    # Project documentation
├── capacitor.config.*
└── package.json
```

The web application remains the primary source. Capacitor synchronizes the production web build and native plugins into the Android project.

## 10. Notes

- Run `npm run build` before `npx cap sync android` whenever web changes need to be reflected in Android.
- Do not commit generated APK files to the repository.
- Never commit signing keys or private signing credentials.
- Use a consistent signing identity for application updates.
- Test release APKs on a physical Android device before distribution.
- Distribute production APKs through GitHub Releases.
