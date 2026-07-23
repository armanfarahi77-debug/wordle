import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { auth, db } from "./app.js";

export async function signUp(displayName, email, password) {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });

    await setDoc(doc(db, "users", cred.user.uid), {
        displayName,
        email,
        streak: 0,
        bestStreak: 0,
        totalWins: 0,
        totalPlayed: 0,
        totalGuesses: 0,
        lastPlayedDate: null,
        friends: []
    });

    return cred.user;
}

export async function logIn(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return cred.user;
}

export function logOut() {
    return signOut(auth);
}

export async function getUserDoc(uid) {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? snap.data() : null;
}

// Creates the user doc if a prior sign-up's write got lost (e.g. Firestore rules
// hadn't finished propagating yet). Called on every login so the app self-heals.
export async function ensureUserDoc(user) {
    const existing = await getUserDoc(user.uid);
    if (existing) return existing;

    const fallback = {
        displayName: user.displayName || user.email,
        email: user.email,
        streak: 0,
        bestStreak: 0,
        totalWins: 0,
        totalPlayed: 0,
        totalGuesses: 0,
        lastPlayedDate: null,
        friends: []
    };
    await setDoc(doc(db, "users", user.uid), fallback);
    return fallback;
}
