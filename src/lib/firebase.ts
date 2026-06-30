import { initializeApp } from "firebase/app";
import { getAuth, setPersistence, browserLocalPersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? "AIzaSyD-tMUACOKgvmUhVUDsFg9JF7ZcovDt5lw",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? "product-management-webapp.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? "product-management-webapp",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? "product-management-webapp.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? "786165592768",
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? "1:786165592768:web:8f32df9c8ef174eb423325",
};

export const firebaseReady = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export const authPersistenceReady = setPersistence(auth, browserLocalPersistence).catch((error) => {
  console.error("Unable to enable persistent auth session", error);
});
