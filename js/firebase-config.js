import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyA3bc30whH4SCTISYJLSLfmV18FiEzwB1U",
  authDomain: "my-universe-c8633.firebaseapp.com",
  projectId: "my-universe-c8633",
  storageBucket: "my-universe-c8633.firebasestorage.app",
  messagingSenderId: "415047532619",
  appId: "1:415047532619:web:0fcb61c9d39cfa92128dce"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export const ADMIN_USERNAME = "sanjaygt";
export const ADMIN_EMAIL = "sanjaygt@myuniverse.app";