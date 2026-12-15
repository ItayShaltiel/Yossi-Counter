const DEFAULT_WORDS = [
    { id: 1, text: "שנייה", count: 0 },
    { id: 2, text: "ש...", count: 0 },
    { id: 3, text: "ליעוז!", count: 0 },
    { id: 4, text: "טוב", count: 0 },
    { id: 5, text: "אה...", count: 0 },
    { id: 6, text: "חבר'ה", count: 0 }
];

const STORAGE_KEY = "yossi-counter-words";
const HISTORY_KEY = "yossi-counter-history";
const SESSION_KEY = "yossi-counter-session-start";

const wordList = document.getElementById("word-list");
const wordTotal = document.getElementById("word-total");
const emptyState = document.getElementById("empty-state");
const addForm = document.getElementById("add-form");
const newWordInput = document.getElementById("new-word");
const formError = document.getElementById("form-error");
const historyList = document.getElementById("history-list");
const historyTotal = document.getElementById("history-total");

let words = loadJSON(STORAGE_KEY, DEFAULT_WORDS).map(word => ({ ...word }));
let history = loadJSON(HISTORY_KEY, []);
let sessionStartedAt = localStorage.getItem(SESSION_KEY) || new Date().toISOString();
localStorage.setItem(SESSION_KEY, sessionStartedAt);

function loadJSON(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function saveWords() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(words));
}

function saveHistory() {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

function makeButton(label, className, ariaLabel) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.setAttribute("aria-label", ariaLabel);
  return button;
}

function renderWords() {
  wordList.replaceChildren();
  wordTotal.textContent = `${words.length} ${words.length === 1 ? "ביטוי" : "ביטויים"} במעקב`;
  emptyState.hidden = words.length !== 0;

  words.forEach(word => {
    const card = document.createElement("article");
    card.className = "word-card";

    const name = document.createElement("div");
    name.className = "word-name";
    name.textContent = word.text;

    const count = document.createElement("div");
    count.className = "word-count";
    count.textContent = word.count;

    const counterActions = document.createElement("div");
    counterActions.className = "counter-actions";

    const minus = makeButton("−", "count-button", `הפחתת ספירה עבור ${word.text}`);
    minus.disabled = word.count === 0;
    minus.addEventListener("click", () => changeCount(word.id, -1));

    const plus = makeButton("+", "count-button", `הוספת ספירה עבור ${word.text}`);
    plus.addEventListener("click", () => changeCount(word.id, 1));
    counterActions.append(minus, plus);

    const manageActions = document.createElement("div");
    manageActions.className = "manage-actions";
    const edit = makeButton("עריכה", "icon-button", `עריכת ${word.text}`);
    edit.addEventListener("click", () => editWord(word.id));
    const remove = makeButton("מחיקה", "icon-button", `מחיקת ${word.text}`);
    remove.addEventListener("click", () => deleteWord(word.id));
    manageActions.append(edit, remove);

    card.append(name, count, counterActions, manageActions);
    wordList.append(card);
  });
}

function renderHistory() {
  historyList.replaceChildren();
  historyTotal.textContent = history.length
    ? `${history.length} ${history.length === 1 ? "קאונטר שמור" : "קאונטרים שמורים"}`
    : "עדיין אין שיעורים שמורים";

  if (history.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "כשתסיימו שיעור ותיצרו קאונטר חדש, הספירה הקודמת תופיע כאן.";
    historyList.append(empty);
    return;
  }

  history.slice().reverse().forEach((session, index) => {
    const item = document.createElement("article");
    item.className = "history-item";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "history-toggle";
    const date = document.createElement("span");
    date.className = "history-date";
    date.textContent = `קאונטר #${history.length - index} · ${formatDate(session.savedAt)}`;
    const total = session.words.reduce((sum, word) => sum + word.count, 0);
    const meta = document.createElement("span");
    meta.className = "history-meta";
    meta.textContent = `${session.words.length} ביטויים · ${total} ספירות · לחצו לצפייה`;
    toggle.append(date, meta);

    const details = document.createElement("div");
    details.className = "history-details";
    details.hidden = true;
    session.words.forEach(word => {
      const row = document.createElement("div");
      row.className = "history-row";
      const label = document.createElement("span");
      label.textContent = word.text;
      const value = document.createElement("strong");
      value.textContent = word.count;
      row.append(label, value);
      details.append(row);
    });
    toggle.addEventListener("click", () => { details.hidden = !details.hidden; });
    item.append(toggle, details);
    historyList.append(item);
  });
}

function formatDate(isoDate) {
  return new Date(isoDate).toLocaleString("he-IL", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}

function changeCount(id, amount) {
  const word = words.find(item => item.id === id);
  if (!word) return;
  word.count = Math.max(0, word.count + amount);
  saveWords();
  renderWords();
}

function addWord(text) {
  words.push({ id: Date.now(), text, count: 0 });
  saveWords();
  renderWords();
}

function editWord(id) {
  const word = words.find(item => item.id === id);
  if (!word) return;
  const updated = prompt("עריכת הביטוי:", word.text);
  if (updated === null) return;
  const cleanText = updated.trim();
  if (!cleanText) return alert("הביטוי לא יכול להיות ריק.");
  if (words.some(item => item.id !== id && item.text.toLowerCase() === cleanText.toLowerCase())) {
    return alert("הביטוי הזה כבר קיים ברשימה.");
  }
  word.text = cleanText;
  saveWords();
  renderWords();
}

function deleteWord(id) {
  const word = words.find(item => item.id === id);
  if (!word || !confirm(`למחוק את "${word.text}" ואת הספירה שלו?`)) return;
  words = words.filter(item => item.id !== id);
  saveWords();
  renderWords();
}

function createNewSession() {
  const hasActivity = words.some(word => word.count > 0);
  if (!confirm(hasActivity
    ? "לשמור את הקאונטר הנוכחי בהיסטוריה ולהתחיל ספירה חדשה מאפס?"
    : "לשמור גם את הקאונטר הריק הנוכחי ולהתחיל חדש?")) return;

  history.push({
    savedAt: new Date().toISOString(),
    startedAt: sessionStartedAt,
    words: words.map(word => ({ text: word.text, count: word.count }))
  });
  saveHistory();

  words.forEach(word => { word.count = 0; });
  sessionStartedAt = new Date().toISOString();
  localStorage.setItem(SESSION_KEY, sessionStartedAt);
  saveWords();
  renderWords();
  renderHistory();
}

document.getElementById("add-word-button").addEventListener("click", () => {
  addForm.hidden = !addForm.hidden;
  formError.textContent = "";
  if (!addForm.hidden) newWordInput.focus();
});

document.getElementById("cancel-add").addEventListener("click", () => {
  addForm.hidden = true;
  newWordInput.value = "";
  formError.textContent = "";
});

addForm.addEventListener("submit", event => {
  event.preventDefault();
  const text = newWordInput.value.trim();
  if (!text) return formError.textContent = "צריך לכתוב ביטוי לפני שמוסיפים אותו.";
  if (words.some(word => word.text.toLowerCase() === text.toLowerCase())) {
    return formError.textContent = "הביטוי הזה כבר נמצא ברשימה.";
  }
  addWord(text);
  newWordInput.value = "";
  formError.textContent = "";
  addForm.hidden = true;
});

document.getElementById("reset-button").addEventListener("click", () => {
  if (!confirm("לאפס את כל הספירות ל-0 בלי לשמור אותן בהיסטוריה?")) return;
  words.forEach(word => { word.count = 0; });
  saveWords();
  renderWords();
});

document.getElementById("new-session-button").addEventListener("click", createNewSession);

renderWords();
renderHistory();
