let keys;
const project = "agrisync-1d790";
async function decode(token) {
  const { jwtVerify, createRemoteJWKSet } = await import("jose");
  keys ??= createRemoteJWKSet(
    new URL(
      "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
    ),
  );

  const { payload } = await jwtVerify(token, keys, {
    algorithms: ["RS256"],
    issuer: "https://securetoken.google.com/" + project,
    audience: project,
    requiredClaims: ["exp", "iat", "sub", "auth_time"],
    maxTokenAge: "5m",
  });
  return payload;
}

async function verifyEmail(b) {
  if (typeof b.idToken !== "string" || !b.idToken || b.idToken.length > 8192)
    throw Error("Log in with your verified email.");
  const claims = await module.exports.decode(b.idToken).catch(() => null);
  if (
    !claims?.sub ||
    claims.firebase?.sign_in_provider !== "password" ||
    claims.email_verified !== true ||
    !claims.email
  )
    throw Error("Verify your email and log in again.");
  return { firebaseUid: claims.sub, email: claims.email };
}
module.exports = { verifyEmail, decode };
