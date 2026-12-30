# AgriSync

Farm marketplace and transport pilot for Nigeria. Node 24, Express, plain browser JavaScript. Run `npm ci`, `npm test`, then `npm start` and open http://localhost:3000.

## Try the demo

Use Log in and choose Buyer, Farmer, Driver or Admin in separate browser profiles. All sample listings belong to the sample farmer. Place a buyer order, confirm as farmer, select Find a driver as buyer, then accept, start and deliver as driver. Use Dashboard to see trips and chat. Wallet entries simulate escrow, commission and payout. Status updates poll every six seconds. No GPS or real money transfers.

Demo accounts are shared. Only enter fictitious data. Vercel uses temporary per-instance SQLite unless DATABASE_URL is set. Instances can reset or disagree. Local SQLite uses store.db.

## Hosting and verification

Import this repository on Vercel with Node 24. For persistent pilot data add a pooled PostgreSQL DATABASE_URL from Neon or another Postgres provider. The app creates an agrisync table on first use. The single locked JSON record is suitable for small pilots only. Use separate databases for demo and private environments. Set DEMO=0, ADMIN_PHONE and a strong ADMIN_PASSWORD **before** initializing a fresh private database. Changing those values later does not edit existing users. Private mode has no demo credit or live payment funding.

For optional Nigerian signup SMS use [Twilio Verify](https://www.twilio.com/docs/verify/quickstarts/node-express).

1. Create a Twilio account and a Verify service with SMS. Verify your test recipient in the trial console and check Verify geographic permissions for Nigeria. Trial restrictions, country availability and costs depend on the account.
2. In Vercel project Settings → Environment Variables add TWILIO_ACCOUNT_SID (AC…), TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID (VA…). Keep credentials server-side. Configure spend controls and distributed rate limits before enabling SMS publicly. Application limits are per instance.
3. Redeploy. Sign up with +234 followed by ten digits, omitting the leading domestic zero. Select Send SMS code and enter the received code before submitting. Without a Twilio service SID, signup uses Firebase Phone Authentication. Existing users continue to log in with their phone and password.

## Before production

Replace the shared demo with private onboarding. Integrate a regulated payment provider with signed webhook verification, reconciliation and payout controls. Add address privacy controls, managed image storage, normalized database tables, backups, monitoring, abuse protection and an independent security review. Test provider delivery on real Nigerian networks. Chat and notifications are in-app only. No background email or SMS delivery updates.

## Firebase phone verification

Initialize Authentication for agrisync-1d790, enable Phone, authorize agrisync-alpha.vercel.app, and set the SMS region policy to allow Nigeria. Use fictional Nigerian test numbers and codes configured in Firebase for initial tests. Disable test numbers before launch. Real SMS requires billing and may incur charges. Configure provider quotas and abuse protection before going live. The resend timer is a UI convenience only.

The browser loads Firebase Auth on demand. The backend uses jose with Google’s Firebase signing keys to verify the ID token for this project, the phone sign-in provider, number and a five-minute authentication window. Firebase verifies ownership during signup. Passwords and profiles remain in AgriSync storage. Use a persistent database before onboarding anyone. Analytics is disabled.
