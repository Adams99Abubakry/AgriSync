const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const client = getAuth(initializeApp({ projectId: "agrisync-1d790" }));
async function verifyPhone(b) {
  if (
    typeof b.idToken !== "string" ||
    !b.idToken ||
    b.idToken.length > 8192 ||
    !/^\+234[789]\d{9}$/.test(b.phone)
  )
    throw Error("Verify your Nigerian mobile number first.");
  const claims = await client.verifyIdToken(b.idToken).catch(() => null);
  if (
    !claims ||
    claims.firebase?.sign_in_provider !== "phone" ||
    claims.phone_number !== b.phone ||
    !(claims.auth_time >= Date.now() / 1000 - 300)
  )
    throw Error("Phone verification failed or expired. Request a new code.");
}
module.exports = { verifyPhone };
