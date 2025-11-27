import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

// Configuración de Firebase - "No Me Extrañes"
const firebaseConfig = {
  apiKey: "AIzaSyDMemV2mR8UvtqAfp1kZuh-R5ypaKRKJMY",
  authDomain: "no-me-extranes.firebaseapp.com",
  projectId: "no-me-extranes",
  storageBucket: "no-me-extranes.firebasestorage.app",
  messagingSenderId: "257305934706",
  appId: "1:257305934706:web:b55c696e5afda76d1d3beb"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
