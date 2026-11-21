import { initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  Schema,
  type GenerativeModel,
} from "firebase/ai";
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  type AppCheck,
} from "firebase/app-check";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  type Auth,
  type User,
} from "firebase/auth";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
  type Firestore,
} from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined,
  messagingSenderId: import.meta.env
    .VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID as string | undefined,
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId &&
      firebaseConfig.apiKey !== "REPLACE_ME",
  );
}

let app: FirebaseApp | null = null;
let appCheck: AppCheck | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function getFirebaseApp(): FirebaseApp {
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Firebase is not configured. Copy .env.example → .env.local and fill Spark project keys (no billing).",
    );
  }
  if (!app) {
    app = initializeApp(firebaseConfig);

    const siteKey = import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY as
      | string
      | undefined;
    const debugToken = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN as
      | string
      | undefined;

    // App Check: Fraud Defense / reCAPTCHA Enterprise SCORE key.
    // Classic reCAPTCHA App Check onboarding is closed (Google Q3 2024+); use a
    // localhost SCORE key from Cloud Fraud Defense + ReCaptchaEnterpriseProvider.
    if (typeof self !== "undefined" && debugToken) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken;
    }
    if (siteKey) {
      appCheck = initializeAppCheck(app, {
        provider: new ReCaptchaEnterpriseProvider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    }

    auth = getAuth(app);
    // Offline-first board: IndexedDB persistence + multi-tab manager.
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  }
  return app;
}

export function getFirebaseAuth(): Auth {
  getFirebaseApp();
  return auth!;
}

export function getDb(): Firestore {
  getFirebaseApp();
  return db!;
}

export function watchAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(getFirebaseAuth(), cb);
}

export async function signInWithGoogle(): Promise<User | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const a = getFirebaseAuth();
  try {
    // If the popup is blocked or hangs (Chrome storage partitioning), fall back to a full-page redirect.
    const result = await Promise.race([
      signInWithPopup(a, provider),
      new Promise<never>((_, rej) =>
        setTimeout(() => rej(Object.assign(new Error("popup-timeout"), { code: "auth/popup-timeout" })), 20000),
      ),
    ]);
    return result.user;
  } catch (e) {
    const code = (e as { code?: string })?.code || "";
    console.warn("[Hearth] popup sign-in failed:", code, e);
    if (
      code === "auth/popup-blocked" ||
      code === "auth/popup-timeout" ||
      code === "auth/cancelled-popup-request" ||
      code === "auth/web-storage-unsupported" ||
      code === "auth/operation-not-supported-in-this-environment"
    ) {
      await signInWithRedirect(a, provider);
      return null;
    }
    throw e;
  }
}

export async function finishRedirectSignIn(): Promise<void> {
  try {
    await getRedirectResult(getFirebaseAuth());
  } catch (e) {
    console.warn("[Hearth] redirect sign-in failed:", e);
    throw e;
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(getFirebaseAuth());
}

export function getHybridModel(
  mode: (typeof InferenceMode)[keyof typeof InferenceMode] = InferenceMode.PREFER_ON_DEVICE,
  options?: {
    responseMimeType?: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    responseSchema?: any;
  },
): GenerativeModel {
  const firebaseApp = getFirebaseApp();
  const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
  return getGenerativeModel(ai, {
    mode,
    ...(options?.responseMimeType || options?.responseSchema
      ? {
          generationConfig: {
            responseMimeType: options.responseMimeType,
            responseSchema: options.responseSchema,
          },
        }
      : {}),
  });
}

/** JSON schema for Snap-a-Flyer structured events. */
export const flyerEventSchema = Schema.object({
  properties: {
    events: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          date: Schema.string({
            description: "ISO date YYYY-MM-DD if known, else empty",
          }),
          time: Schema.string({
            description: "Local time range or start, else empty",
          }),
          place: Schema.string(),
          whatToBring: Schema.string(),
          notes: Schema.string(),
        },
        optionalProperties: ["whatToBring", "notes", "date", "time", "place"],
      }),
    }),
  },
});

export type BoardItemType = "note" | "list" | "event";

export type BoardItem = {
  id: string;
  type: BoardItemType;
  title: string;
  body: string;
  createdBy: string;
  createdAtMs: number;
};

export {
  InferenceMode,
  Schema,
  appCheck,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp,
};
