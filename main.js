import { watchAuth } from "./app.js";
import { signUp, logIn, logOut, ensureUserDoc } from "./auth.js";
import { initWordle } from "./wordle.js";
import {
    renderDailyFact, renderDailyAcronym, renderProfile, renderLeaderboard, renderRankList,
    addFriendByEmail, renderFriends, renderFriendsLeaderboard
} from "./dashboard.js";

const authScreen = document.getElementById("auth-screen");
const appScreen = document.getElementById("app-screen");
const authError = document.getElementById("auth-error");

let wordleStarted = false;

function showView(viewName) {
    document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
    document.getElementById("view-" + viewName).classList.add("active");
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    document.querySelector(`.nav-btn[data-view="${viewName}"]`).classList.add("active");

    if (viewName === "wordle" && !wordleStarted) {
        initWordle();
        wordleStarted = true;
    }
    if (viewName === "dashboard") {
        renderProfile();
        renderDailyFact();
        renderDailyAcronym();
        renderLeaderboard();
    }
    if (viewName === "friends") {
        renderFriends();
        renderFriendsLeaderboard();
    }
}

document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
});

document.getElementById("logout-btn").addEventListener("click", () => logOut());

const rankModal = document.getElementById("rank-modal");
function openRankModal() {
    renderRankList();
    rankModal.classList.remove("hidden");
}
document.getElementById("welcome-rank").addEventListener("click", openRankModal);
document.getElementById("profile-rank").addEventListener("click", openRankModal);
document.getElementById("rank-modal-close").addEventListener("click", () => rankModal.classList.add("hidden"));
rankModal.addEventListener("click", (e) => {
    if (e.target === rankModal) rankModal.classList.add("hidden");
});

document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.textContent = "";
    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;
    try {
        await logIn(email, password);
    } catch (err) {
        authError.textContent = err.message;
    }
});

document.getElementById("signup-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.textContent = "";
    const name = document.getElementById("signup-name").value;
    const email = document.getElementById("signup-email").value;
    const password = document.getElementById("signup-password").value;
    try {
        await signUp(name, email, password);
    } catch (err) {
        authError.textContent = err.message;
    }
});

document.getElementById("show-signup").addEventListener("click", () => {
    document.getElementById("login-form").classList.add("hidden");
    document.getElementById("signup-form").classList.remove("hidden");
});
document.getElementById("show-login").addEventListener("click", () => {
    document.getElementById("signup-form").classList.add("hidden");
    document.getElementById("login-form").classList.remove("hidden");
});

document.getElementById("add-friend-btn").addEventListener("click", async () => {
    const email = document.getElementById("friend-email-input").value;
    const ok = await addFriendByEmail(email);
    document.getElementById("friend-status").textContent = ok
        ? "Friend added!"
        : "No user found with that email.";
    if (ok) {
        document.getElementById("friend-email-input").value = "";
        renderFriends();
        renderFriendsLeaderboard();
    }
});

watchAuth(
    async (user) => {
        const userData = await ensureUserDoc(user);
        authScreen.classList.add("hidden");
        appScreen.classList.remove("hidden");
        document.getElementById("welcome-name").textContent = userData.displayName;
        showView("dashboard");
    },
    () => {
        appScreen.classList.add("hidden");
        authScreen.classList.remove("hidden");
    }
);
