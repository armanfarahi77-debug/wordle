import { doc, updateDoc, increment } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db, auth } from "./app.js";
import { ANSWER_WORDS } from "./data.js";

const WORD_LENGTH = 5;
const MAX_ROWS = 6;

// Loaded once at module init so the game doesn't need to re-fetch on every guess.
let validGuesses = new Set(ANSWER_WORDS);
const validWordsLoaded = fetch("validWords.txt")
    .then((res) => res.text())
    .then((text) => {
        text.split(/\r?\n/).forEach((word) => {
            const w = word.trim().toUpperCase();
            if (w.length === WORD_LENGTH) validGuesses.add(w);
        });
    })
    .catch(() => {
        // If the word list fails to load, fall back to only accepting the answer words.
    });

let answer = "";
let currentGuess = "";
let currentTile = 0;
let currentRow = 0;
let gameOver = false;

function todaySeed() {
    const d = new Date();
    return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

function pickDailyAnswer() {
    const seed = todaySeed();
    return ANSWER_WORDS[seed % ANSWER_WORDS.length];
}

function tile(index) {
    return document.getElementById("tile" + index);
}

function setMessage(text) {
    const el = document.getElementById("message");
    if (el) el.textContent = text;
}

function shakeRow() {
    for (let i = 0; i < WORD_LENGTH; i++) {
        const t = tile(currentRow * WORD_LENGTH + i);
        if (!t) continue;
        t.style.animation = "shake 0.4s";
        t.addEventListener("animationend", () => { t.style.animation = ""; }, { once: true });
    }
}

function addLetter(letter) {
    if (gameOver || currentGuess.length >= WORD_LENGTH) return;
    tile(currentTile).textContent = letter;
    currentGuess += letter;
    currentTile++;
}

function deleteLetter() {
    if (gameOver || currentGuess.length === 0) return;
    currentTile--;
    currentGuess = currentGuess.slice(0, -1);
    tile(currentTile).textContent = "";
}

async function recordResult(won, guessesUsed) {
    const user = auth.currentUser;
    if (!user) return;

    const today = todaySeed();
    const userRef = doc(db, "users", user.uid);

    // Simplified streak update: relies on lastPlayedDate to avoid double-counting same day.
    const { getUserDoc } = await import("./auth.js");
    const data = await getUserDoc(user.uid);
    if (!data) return;

    let streak = data.streak || 0;
    if (data.lastPlayedDate === today - 1) {
        streak = won ? streak + 1 : 0;
    } else if (data.lastPlayedDate !== today) {
        streak = won ? 1 : 0;
    }

    await updateDoc(userRef, {
        streak,
        bestStreak: Math.max(streak, data.bestStreak || 0),
        totalWins: increment(won ? 1 : 0),
        totalPlayed: increment(1),
        totalGuesses: increment(won ? guessesUsed : 0),
        lastPlayedDate: today
    });
}

function submitGuess() {
    if (gameOver) return;

    if (currentGuess.length !== WORD_LENGTH) {
        shakeRow();
        return;
    }

    if (!validGuesses.has(currentGuess) && currentGuess !== answer) {
        setMessage("Not in word list!");
        shakeRow();
        setTimeout(() => setMessage(""), 2000);
        return;
    }

    const result = Array(WORD_LENGTH).fill("absent");
    const remaining = answer.split("");

    for (let i = 0; i < WORD_LENGTH; i++) {
        if (currentGuess[i] === remaining[i]) {
            result[i] = "correct";
            remaining[i] = null;
        }
    }
    for (let i = 0; i < WORD_LENGTH; i++) {
        if (result[i] === "correct") continue;
        const idx = remaining.indexOf(currentGuess[i]);
        if (idx !== -1) {
            result[i] = "present";
            remaining[idx] = null;
        }
    }

    for (let i = 0; i < WORD_LENGTH; i++) {
        const t = tile(currentRow * WORD_LENGTH + i);
        t.classList.add(result[i]);
        t.style.animation = "flip 0.5s";
        updateKey(currentGuess[i], result[i]);
    }

    if (currentGuess === answer) {
        setMessage("🎉 You got it!");
        gameOver = true;
        recordResult(true, currentRow + 1);
        return;
    }

    currentRow++;
    currentGuess = "";
    currentTile = currentRow * WORD_LENGTH;

    if (currentRow === MAX_ROWS) {
        setMessage("Out of guesses! The word was " + answer);
        gameOver = true;
        recordResult(false, MAX_ROWS);
    }
}

function updateKey(letter, status) {
    const key = [...document.querySelectorAll(".key")].find(k => k.textContent === letter);
    if (!key) return;
    if (key.classList.contains("correct")) return;
    if (key.classList.contains("present") && status === "absent") return;
    key.classList.remove("correct", "present", "absent");
    key.classList.add(status);
}

export async function initWordle() {
    answer = pickDailyAnswer();
    currentGuess = "";
    currentTile = 0;
    currentRow = 0;
    gameOver = false;
    setMessage("Loading word list...");
    await validWordsLoaded;
    setMessage("");

    const user = auth.currentUser;
    if (user) {
        const { getUserDoc } = await import("./auth.js");
        const data = await getUserDoc(user.uid);
        if (data && data.lastPlayedDate === todaySeed()) {
            gameOver = true;
            setMessage("You already played today's word. Come back tomorrow!");
            return;
        }
    }

    document.addEventListener("keydown", (event) => {
        if (event.key.length === 1 && /[a-z]/i.test(event.key)) {
            addLetter(event.key.toUpperCase());
        } else if (event.key === "Backspace") {
            deleteLetter();
        } else if (event.key === "Enter") {
            submitGuess();
        }
    });

    document.querySelectorAll(".key").forEach((key) => {
        key.addEventListener("click", () => {
            const value = key.textContent;
            if (value === "ENTER") submitGuess();
            else if (value === "⌫") deleteLetter();
            else if (value.length === 1) addLetter(value);
        });
    });
}
