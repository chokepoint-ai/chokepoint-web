import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  initializeAppCheck,
  getToken as getAppCheckTokenSdk,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from "firebase/app-check";
import {
  getAuth,
  GoogleAuthProvider,
  inMemoryPersistence,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  setPersistence,
  signInWithEmailLink,
  signInWithPopup,
  type Auth,
  type UserCredential,
} from "firebase/auth";

export const DEFAULT_RECAPTCHA_SITE_KEY =
  "6Lffu1QuAAAAAACMwrSMqQss6I8W0ji5eXIHpV4o";

export function resolveRecaptchaSiteKey(raw?: string | undefined): string {
  const trimmed = (raw ?? process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY ?? "").trim();
  return trimmed || DEFAULT_RECAPTCHA_SITE_KEY;
}

let cachedApp: FirebaseApp | null = null;
let cachedAppCheck: AppCheck | null = null;

export function getFirebaseAppOrNull(): FirebaseApp | null {
  if (cachedApp) {
    return cachedApp;
  }
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  if (!apiKey || !projectId) {
    return null;
  }
  const existing = getApps();
  cachedApp =
    existing.length > 0
      ? existing[0]
      : initializeApp({
          apiKey,
          projectId,
          authDomain: authDomain || `${projectId}.firebaseapp.com`,
        });
  return cachedApp;
}

export function initAppCheckObserve(): AppCheck | null {
  if (typeof window === "undefined") {
    return null;
  }
  if (cachedAppCheck) {
    return cachedAppCheck;
  }
  const app = getFirebaseAppOrNull();
  if (!app) {
    return null;
  }
  const siteKey = resolveRecaptchaSiteKey();
  cachedAppCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(siteKey),
    isTokenAutoRefreshEnabled: true,
  });
  return cachedAppCheck;
}

export async function getOptionalAppCheckToken(): Promise<string | null> {
  const ac = initAppCheckObserve();
  if (!ac) {
    return null;
  }
  try {
    const res = await getAppCheckTokenSdk(ac, false);
    return res.token || null;
  } catch {
    // Observe mode: never block client requests if App Check token retrieval fails
    return null;
  }
}

export async function getInMemoryFirebaseAuth(): Promise<Auth | null> {
  const app = getFirebaseAppOrNull();
  if (!app) {
    return null;
  }
  const auth = getAuth(app);
  await setPersistence(auth, inMemoryPersistence);
  return auth;
}

export async function signInWithGoogleInMemory(): Promise<UserCredential> {
  const auth = await getInMemoryFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase Auth non configurato in questo ambiente.");
  }
  await getOptionalAppCheckToken();
  return signInWithPopup(auth, new GoogleAuthProvider());
}

export async function sendEmailMagicLink(email: string, continueUrl: string): Promise<void> {
  const auth = await getInMemoryFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase Auth non configurato in questo ambiente.");
  }
  await getOptionalAppCheckToken();
  await sendSignInLinkToEmail(auth, email, {
    url: continueUrl,
    handleCodeInApp: true,
  });
}

export async function completeEmailMagicLink(
  email: string,
  href: string
): Promise<UserCredential | null> {
  const auth = await getInMemoryFirebaseAuth();
  if (!auth || !isSignInWithEmailLink(auth, href)) {
    return null;
  }
  return signInWithEmailLink(auth, email, href);
}
