/**
 * Firebase Modular SDK v10+ Configuration
 * วิธีตั้งค่าเพื่อเปิดใช้งานโหมดออนไลน์บน GitHub Pages:
 * 1. สร้างโปรเจกต์ที่ https://console.firebase.google.com
 * 2. เปิดใช้งาน Authentication (Anonymous + Email/Password หรือ Google),
 *    Realtime Database และ Cloud Firestore
 * 3. นำค่า firebaseConfig จาก Project Settings > Your apps (Web App) มาแทนที่ด้านล่าง
 */
export const FIREBASE_CONFIG = {
  apiKey: "PASTE_YOUR_API_KEY",
  authDomain: "PASTE_YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://PASTE_YOUR_PROJECT-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "PASTE_YOUR_PROJECT",
  storageBucket: "PASTE_YOUR_PROJECT.appspot.com",
  messagingSenderId: "PASTE_YOUR_SENDER_ID",
  appId: "PASTE_YOUR_APP_ID"
};

let cachedServices = null;

export function isFirebaseConfigured() {
  return (
    Boolean(FIREBASE_CONFIG.apiKey) &&
    !FIREBASE_CONFIG.apiKey.startsWith("PASTE_") &&
    Boolean(FIREBASE_CONFIG.databaseURL) &&
    !FIREBASE_CONFIG.databaseURL.includes("PASTE_")
  );
}

export async function getFirebaseServices() {
  if (!isFirebaseConfigured()) {
    return null;
  }
  if (cachedServices) {
    return cachedServices;
  }

  const SDK = "https://www.gstatic.com/firebasejs/10.14.1";
  const [appMod, authMod, rtdbMod, fsMod] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-database.js`),
    import(`${SDK}/firebase-firestore.js`)
  ]);

  const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  const rtdb = rtdbMod.getDatabase(app);
  const db = fsMod.getFirestore(app);

  cachedServices = { app, auth, rtdb, db, authMod, rtdbMod, fsMod };
  return cachedServices;
}
