import {
    collection, query, where, orderBy, limit, getDocs,
    doc, updateDoc, arrayUnion, getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db, auth } from "./app.js";
import { getUserDoc } from "./auth.js";
import { DAILY_FACTS, DAILY_ACRONYMS } from "./data.js";

function todayIndex(listLength) {
    const d = new Date();
    const dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
    return dayOfYear % listLength;
}

export function renderDailyFact() {
    document.getElementById("daily-fact").textContent = DAILY_FACTS[todayIndex(DAILY_FACTS.length)];
}

export function renderDailyAcronym() {
    const { acronym, meaning } = DAILY_ACRONYMS[todayIndex(DAILY_ACRONYMS.length)];
    document.getElementById("daily-acronym").textContent = `${acronym} — ${meaning}`;
}

function averageGuesses(data) {
    if (!data.totalWins) return "–";
    return ((data.totalGuesses || 0) / data.totalWins).toFixed(2);
}

const TRAILBLAZER_RANKS = [
    { min: 0, label: "Trailhead Newbie", emoji: "🌱" },
    { min: 3, label: "Scout", emoji: "🧭" },
    { min: 10, label: "Ranger", emoji: "🏕️" },
    { min: 25, label: "Mountaineer", emoji: "⛰️" },
    { min: 50, label: "Trailblazer Legend", emoji: "🏆" }
];

export function getRank(totalWins) {
    const wins = totalWins || 0;
    let rank = TRAILBLAZER_RANKS[0];
    for (const r of TRAILBLAZER_RANKS) {
        if (wins >= r.min) rank = r;
    }
    return rank;
}

export function renderRankList() {
    const listEl = document.getElementById("rank-list");
    if (!listEl) return;

    listEl.innerHTML = "";
    TRAILBLAZER_RANKS.forEach((rank) => {
        const li = document.createElement("li");
        li.textContent = `${rank.emoji} ${rank.label} — ${rank.min}+ wins`;
        listEl.appendChild(li);
    });
}

export async function renderProfile() {
    const user = auth.currentUser;
    if (!user) return;
    const data = await getUserDoc(user.uid);
    if (!data) return;

    const rank = getRank(data.totalWins);

    document.getElementById("profile-name").textContent = data.displayName;
    document.getElementById("profile-streak").textContent = data.streak || 0;
    document.getElementById("profile-best-streak").textContent = data.bestStreak || 0;
    document.getElementById("profile-wins").textContent = data.totalWins || 0;
    document.getElementById("profile-played").textContent = data.totalPlayed || 0;
    document.getElementById("profile-avg-guesses").textContent = averageGuesses(data);

    const profileRankEl = document.getElementById("profile-rank");
    if (profileRankEl) profileRankEl.textContent = `${rank.emoji} ${rank.label}`;

    const welcomeRankEl = document.getElementById("welcome-rank");
    if (welcomeRankEl) welcomeRankEl.textContent = `${rank.emoji} ${rank.label}`;
}

export async function renderLeaderboard() {
    const listEl = document.getElementById("leaderboard-list");
    listEl.innerHTML = "Loading...";

    const q = query(collection(db, "users"), orderBy("totalWins", "desc"), limit(10));
    const snap = await getDocs(q);

    listEl.innerHTML = "";
    let rank = 1;
    snap.forEach((docSnap) => {
        const data = docSnap.data();
        const li = document.createElement("li");
        li.textContent = `#${rank} ${data.displayName} — ${data.totalWins || 0} wins, streak ${data.streak || 0}, avg guesses ${averageGuesses(data)}`;
        listEl.appendChild(li);
        rank++;
    });

    if (snap.empty) {
        listEl.innerHTML = "<li>No players yet.</li>";
    }
}

export async function addFriendByEmail(email) {
    const user = auth.currentUser;
    if (!user || !email.trim()) return false;

    const q = query(collection(db, "users"), where("email", "==", email.trim().toLowerCase()));
    const snap = await getDocs(q);
    if (snap.empty) return false;

    const friendDoc = snap.docs[0];
    if (friendDoc.id === user.uid) return false;

    await updateDoc(doc(db, "users", user.uid), {
        friends: arrayUnion(friendDoc.id)
    });
    await updateDoc(doc(db, "users", friendDoc.id), {
        friends: arrayUnion(user.uid)
    });

    return true;
}

export async function renderFriends() {
    const user = auth.currentUser;
    const listEl = document.getElementById("friends-list");
    if (!user) return;

    const data = await getUserDoc(user.uid);
    const friendIds = data.friends || [];
    listEl.innerHTML = "";

    if (friendIds.length === 0) {
        listEl.innerHTML = "<li>No friends added yet.</li>";
        return;
    }

    for (const friendId of friendIds) {
        const fSnap = await getDoc(doc(db, "users", friendId));
        if (!fSnap.exists()) continue;
        const f = fSnap.data();
        const li = document.createElement("li");
        li.textContent = `${f.displayName} — streak ${f.streak || 0}, ${f.totalWins || 0} wins`;
        listEl.appendChild(li);
    }
}

export async function renderFriendsLeaderboard() {
    const user = auth.currentUser;
    const listEl = document.getElementById("friends-leaderboard-list");
    if (!user || !listEl) return;

    listEl.innerHTML = "Loading...";

    const myData = await getUserDoc(user.uid);
    const friendIds = myData.friends || [];

    const entries = [{ ...myData, displayName: myData.displayName + " (you)" }];

    for (const friendId of friendIds) {
        const fSnap = await getDoc(doc(db, "users", friendId));
        if (fSnap.exists()) entries.push(fSnap.data());
    }

    entries.sort((a, b) => (b.totalWins || 0) - (a.totalWins || 0));

    listEl.innerHTML = "";
    entries.forEach((entry, i) => {
        const li = document.createElement("li");
        li.textContent = `#${i + 1} ${entry.displayName} — ${entry.totalWins || 0} wins, streak ${entry.streak || 0}, avg guesses ${averageGuesses(entry)}`;
        listEl.appendChild(li);
    });
}
