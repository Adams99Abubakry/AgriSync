import { initializeApp } from "https://www.gstatic.com/firebasejs/12.4.0/firebase-app.js";
import {
  initializeAuth,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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

export async function authenticate(mode, email, password) {
  if (mode === "reset") return sendPasswordResetEmail(client, email);
  const method =
    mode === "register"
      ? createUserWithEmailAndPassword
      : signInWithEmailAndPassword;
  const { user } = await method(client, email, password);
  if (!user.emailVerified) {
    if (mode === "register") await sendEmailVerification(user);
    return false;
  }
  return token();
}
export async function resend() {
  await sendEmailVerification(client.currentUser);
}
export async function token() {
  const user = client.currentUser;
  if (!user) throw Error("Log in again to continue.");
  await user.reload();
  if (!user.emailVerified)
    throw Error("Open the link in your inbox first, then try again.");
  return user.getIdToken(true);
}
export async function clear() {
  await signOut(client);
}
