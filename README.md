# HR NEXUS

HR NEXUS is a React-based HR management app prototype. It combines Firebase authentication and Firestore-backed HR workflows with sample data, CSV exchange, PDF reports, and an optional Gemini-powered HR assistant.

## Live demo

Visit the production app: [HR NEXUS](https://hr-nexus-alpha.vercel.app).

## Features

- Sign in with Firebase Authentication, including Google sign-in when enabled in Firebase.
- Manage employee records, leave requests, approvals, and workspace records with Firestore.
- Import/export supported records as CSV files that open in Excel and Google Sheets.
- Download PDF reports from supported workspaces.
- Ask general HR questions with the assistant after deploying the Firebase callable function.
- Explore sample records in the UI; demo records are not automatically written to Firestore.

The AI assistant provides general HR information. It does not read private employee records or company policy documents. CSV is the spreadsheet exchange format; native `.xlsx` export and live Google Sheets synchronization are not included.

## Technology

- React 19, TypeScript, Vite
- Tailwind CSS v4
- Firebase Authentication, Cloud Firestore, and Cloud Functions
- Gemini API for the optional HR assistant

## Run locally

Requirements: Node.js and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set the `VITE_FIREBASE_*` values in `.env.local` using your Firebase project's web app configuration. Keep `.env.local` private; it is ignored by Git.

To check the frontend:

```powershell
npm run build
npx tsc --noEmit
```

## Firebase setup

Configure Firebase Authentication and Firestore for your project. Firestore security rules are in [`firestore.rules`](./firestore.rules), and deployment configuration is in [`firebase.json`](./firebase.json).

The HR assistant requires Firebase Cloud Functions on the Blaze plan and a Gemini API key stored as a Firebase Secret. Follow [`functions/README.md`](./functions/README.md) to configure and deploy it. Never add the Gemini key to frontend environment variables or source code.

## Project layout

```text
src/                  React app, Firebase integration, and HR workflows
functions/src/         Secure callable function for the HR assistant
public/               Static assets, including the app favicon
firestore.rules        Firestore access-control rules
firebase.json         Firebase deployment configuration
```
