import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const clean = (v) =>
  (v ?? "").toString().trim().replace(/^["']|["'],?$|,$/g, "");

const cfg = {
  apiKey: clean(import.meta.env.VITE_FIREBASE_API_KEY),
  authDomain: clean(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN),
  projectId: clean(import.meta.env.VITE_FIREBASE_PROJECT_ID),
  storageBucket: clean(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: clean(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
  appId: clean(import.meta.env.VITE_FIREBASE_APP_ID),
};

export const configured = Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId && cfg.appId);
console.log("KEY CHECK:", {
  length: cfg.apiKey?.length,
  starts: cfg.apiKey?.slice(0, 6),
  projectId: cfg.projectId,
});

let auth = null;
let googleProvider = null;
if (configured) {
  auth = getAuth(initializeApp(cfg));
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: "select_account" });
}
export { auth, googleProvider };