import type { AudioRef } from './onboarding-audio';
import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';

const config = {
  apiKey: import.meta.env.PUBLIC_FIREBASE_API_KEY,
  authDomain: import.meta.env.PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.PUBLIC_FIREBASE_APP_ID,
};

/** E-mail(s) com acesso ao /admin, separados por vírgula. A proteção real está em firestore.rules. */
export const adminEmails: string[] = (import.meta.env.PUBLIC_ADMIN_EMAILS ?? '')
  .split(',')
  .map((e: string) => e.trim().toLowerCase())
  .filter(Boolean);

export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId && config.appId);

export const ONBOARDINGS_COLLECTION = 'onboardings';

export function getFirebaseApp(): FirebaseApp {
  return getApps()[0] ?? initializeApp(config);
}

export type OnboardingAnswer = { name: string; label: string; value: string; audio?: AudioRef };

export type OnboardingSubmission = {
  slug: string;
  client: string;
  answers: OnboardingAnswer[];
  createdAt: unknown;
};
