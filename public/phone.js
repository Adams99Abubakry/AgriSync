import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import {
  initializeAuth,
  inMemoryPersistence,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signOut,
} from "https://www.gstatic.com/firebasejs/12.4.0/firebase-auth.js";

const app = initializeApp({
  apiKey: "AIzaSyCxE6yWV86rQAtLr9EvZIm6y7XECxugrwg",
  authDomain: "agrisync-1d790.firebaseapp.com",
  projectId: "agrisync-1d790",
  storageBucket: "agrisync-1d790.firebasestorage.app",
  messagingSenderId: "913333707446",
  appId: "1:913333707446:web:2ccea56a91131b55147c17",
});
const client = initializeAuth(app, { persistence: inMemoryPersistence });
const flows = new WeakMap();
export async function requestCode(f, phone) {
  const container = f.querySelector("#captcha");
  container.replaceChildren();
  const verifier = new RecaptchaVerifier(client, container, {
    size: "invisible",
  });
  try {
    const result = await signInWithPhoneNumber(client, phone, verifier);
    flows.set(f, { phone, result });
  } finally {
    verifier.clear();
  }
}
export async function confirmCode(f, phone, code) {
  const flow = flows.get(f);
  if (!flow || flow.phone !== phone)
    throw Error("Request a code for this phone number first.");
  if (!flow.token) {
    const { user } = await flow.result.confirm(code.trim());
    try {
      flow.token = await user.getIdToken();
    } finally {
      await signOut(client);
    }
  }
  return flow.token;
}
