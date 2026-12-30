const env = process.env;
const sms = Boolean(env.TWILIO_VERIFY_SERVICE_SID);
const limits = new Map();
function allow(key, count) {
  const now = Date.now();
  let times = (limits.get(key) || []).filter((t) => now - t < 600000);
  if (times.length >= count)
    throw Error("Too many attempts. Try again after ten minutes.");
  limits.set(key, [...times, now]);
}
async function verify(b, ip) {
  const phone = String(b.phone || "").trim();
  if (!/^\+234[789]\d{9}$/.test(phone))
    throw Error("Use a Nigerian mobile number such as +2348012345678");
  const send = b.action === "otp";
  allow(ip + send, send ? 6 : 15);
  allow(phone + send, send ? 3 : 6);
  if (!send && !/^\d{4,10}$/.test(b.code))
    throw Error("Enter your verification code");
  const url =
    "https://verify.twilio.com/v2/Services/" +
    env.TWILIO_VERIFY_SERVICE_SID +
    "/" +
    (send ? "Verifications" : "VerificationCheck");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(
          env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN,
        ).toString("base64"),
    },
    body: new URLSearchParams({
      To: phone,
      ...(send ? { Channel: "sms" } : { Code: b.code }),
    }),
    signal: AbortSignal.timeout(9000),
  });
  if (
    !response.ok ||
    (await response.json()).status !== (send ? "pending" : "approved")
  )
    throw Error(
      send
        ? "SMS unavailable. Check the number and Verify settings."
        : "Verification failed. Check the code or request another.",
    );
}
module.exports = { sms, verify, allow };
