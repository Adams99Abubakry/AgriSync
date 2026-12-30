# AgriSync

Farm marketplace and transport pilot for Nigeria. Node 24, Express, plain browser JavaScript. Run `npm ci`, `npm test`, then `npm start` and open http://localhost:3000.

## Try the demo

Use Log in and choose Buyer, Farmer, Driver or Admin in separate browser profiles. All sample listings belong to the sample farmer. Place a buyer order, confirm as farmer, select Find a driver as buyer, then accept, start and deliver as driver. Use Dashboard to see trips and chat. Wallet entries simulate escrow, commission and payout. Status updates poll every six seconds. No GPS or real money transfers.

Demo accounts are shared. Only enter fictitious data. Vercel uses temporary per-instance SQLite unless DATABASE_URL is set. Instances can reset or disagree. Local SQLite uses store.db.

## Hosting and verification

Import this repository on Vercel with Node 24. For persistent pilot data add a pooled PostgreSQL DATABASE_URL from Neon or another Postgres provider. The app creates an agrisync table on first use. The single locked JSON record is suitable for small pilots only. Use separate databases for demo and private environments. Set DEMO=0, ADMIN_PHONE and a strong ADMIN_PASSWORD **before** initializing a fresh private database. Changing those values later does not edit existing users. Private mode has no demo credit or live payment funding.

## Firebase email authentication

In Firebase project agrisync-1d790 open Authentication → Sign-in method and enable Email/Password. Use the password option, leaving passwordless email links off. Standard verification and reset emails use Firebase's hosted handler. No SMS or Twilio settings are required.

Register with an email and password. Open the email link, then return and select “I verified my email” or log in. Complete the profile using a contact number. The server verifies the Firebase ID token, provider, project and verified email before creating an AgriSync session. Passwords for new users go directly to Firebase. Existing phone accounts keep their original login. Never grant access based on an unverified contact number.

The Firebase identity persists independently of temporary demo profiles. Configure a persistent database before onboarding users. Disable demo accounts, review session revocation, add shared rate limiting and production monitoring, and replace simulated payments before launch.
