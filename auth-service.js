import { getFirebaseServices, isFirebaseConfigured } from "../config/firebase-init.js";

export async function signInStudentAnonymous(studentCode, displayName) {
  if (!isFirebaseConfigured()) {
    const localUid = `local_${studentCode || Math.random().toString(36).slice(2, 8)}`;
    return {
      uid: localUid,
      isAnonymous: true,
      studentCode,
      displayName,
      offlineMode: true
    };
  }
  const { auth, authMod } = await getFirebaseServices();
  if (!auth.currentUser) {
    await authMod.signInAnonymously(auth);
  }
  return {
    uid: auth.currentUser.uid,
    isAnonymous: true,
    studentCode,
    displayName,
    offlineMode: false
  };
}

export async function signInTeacherEmail(email, password) {
  const services = await getFirebaseServices();
  if (!services) {
    throw new Error("ยังไม่ได้ตั้งค่า Firebase Config ใน js/config/firebase-init.js");
  }
  const { auth, authMod } = services;
  const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function signInTeacherGoogle() {
  const services = await getFirebaseServices();
  if (!services) {
    throw new Error("ยังไม่ได้ตั้งค่า Firebase Config ใน js/config/firebase-init.js");
  }
  const { auth, authMod } = services;
  const provider = new authMod.GoogleAuthProvider();
  const cred = await authMod.signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutCurrentUser() {
  const services = await getFirebaseServices();
  if (!services) return;
  await services.authMod.signOut(services.auth);
}

export async function observeAuthState(callback) {
  const services = await getFirebaseServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  return services.authMod.onAuthStateChanged(services.auth, callback);
}
