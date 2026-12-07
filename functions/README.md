# HR Assistant deployment

The AI assistant calls the `askHrAssistant` Firebase callable function. Gemini credentials stay in Secret Manager and are never included in the browser bundle.

## One-time setup

1. Upgrade the Firebase project to the Blaze plan. Deploying Cloud Functions requires a billing account.
2. Install and authenticate the Firebase CLI:

   ```powershell
   npm install --global firebase-tools
   firebase login
   ```

3. Create a Gemini API key in Google AI Studio. Do not put this key in `.env.local`, source code, or chat.
4. Store it as a Firebase function secret:

   ```powershell
   firebase functions:secrets:set GEMINI_API_KEY --project hr-nexus-7fb58
   ```

   Paste the key only into the CLI prompt.

5. From the project root, deploy the callable function:

   ```powershell
   firebase deploy --only functions:askHrAssistant --project hr-nexus-7fb58
   ```

The function is deployed in `asia-south1`. The app uses the same region. It requires a signed-in Firebase user, limits requests to 12 messages, and provides general HR information; it does not read private employee records or company policies.

## Chat privacy

Only the recent chat messages are sent to Gemini. Avoid entering sensitive employee, medical, payroll, or other confidential personal information. Answers are general information, not legal advice or a substitute for company policy.
