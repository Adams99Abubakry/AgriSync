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
async function verifyPhone(b) {
  if (
    typeof b.idToken !== "string" ||
    !b.idToken ||
    b.idToken.length > 8192 ||
    !/^\+234[789]\d{9}$/.test(b.phone)
  )
    throw Error("Verify your Nigerian mobile number first.");
  const claims = await module.exports.decode(b.idToken).catch(() => null);
  if (
    !claims?.sub ||
    claims.firebase?.sign_in_provider !== "phone" ||
    claims.phone_number !== b.phone ||
    !(claims.auth_time >= Date.now() / 1000 - 300)
  )
    throw Error("Phone verification failed or expired. Request a new code.");
}
module.exports = { verifyPhone, decode };
