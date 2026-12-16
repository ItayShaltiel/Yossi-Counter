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
const QUOTE_KEY = "yossi-counter-daily-quote";
const CURRENT_NOTE_KEY = "yossi-counter-current-note";
const CURRENT_NAME_KEY = "yossi-counter-current-name";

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
let draggedWordId = null;
let dailyQuote = localStorage.getItem(QUOTE_KEY) || "";
let currentNote = localStorage.getItem(CURRENT_NOTE_KEY) || "";
let currentName = localStorage.getItem(CURRENT_NAME_KEY) || "";
const currentNameInput = document.getElementById("current-name");
currentNameInput.value = currentName;
currentNameInput.addEventListener("input", () => {
  currentName = currentNameInput.value;
  localStorage.setItem(CURRENT_NAME_KEY, currentName);
});
const currentNoteInput = document.getElementById("current-note");
currentNoteInput.value = currentNote;
currentNoteInput.addEventListener("input", () => {
  currentNote = currentNoteInput.value;
  localStorage.setItem(CURRENT_NOTE_KEY, currentNote);
});

localStorage.setItem(SESSION_KEY, sessionStartedAt);

function loadJSON(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}
function saveWords() { localStorage.setItem(STORAGE_KEY, JSON.stringify(words)); }
function saveHistory() { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }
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
    card.draggable = true;
    card.dataset.wordId = word.id;

    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.textContent = "⠿";
    handle.title = "גררו כדי לשנות מיקום";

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

    card.append(handle, name, count, counterActions, manageActions);
    wordList.append(card);
  });
}

function renderHistory() {
  historyList.replaceChildren();
  historyTotal.textContent = history.length
    ? `${history.length} ${history.length === 1 ? "קאונטר שמור" : "קאונטרים שמורים"}`
    : "עדיין אין שיעורים שמורים";
  document.getElementById("clear-history-button").hidden = history.length === 0;

  if (!history.length) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "כשתסיימו שיעור ותיצרו קאונטר חדש, הספירה הקודמת תופיע כאן.";
    historyList.append(empty);
    return;
  }

  history.slice().reverse().forEach((session, reverseIndex) => {
    const sessionIndex = history.length - 1 - reverseIndex;
    const item = document.createElement("article");
    item.className = "history-item";

    const top = document.createElement("div");
    top.className = "history-item-top";
    const toggle = makeButton("", "history-toggle", `הצגת פרטי קאונטר מספר ${sessionIndex + 1}`);
    const date = document.createElement("span");
    date.className = "history-date";
    date.textContent = `${session.name || `קאונטר #${sessionIndex + 1}`} · ${formatDate(session.savedAt)}`;
    const total = (session.words || []).reduce((sum, word) => sum + (Number(word.count) || 0), 0);
    const meta = document.createElement("span");
    meta.className = "history-meta";
    meta.textContent = `${(session.words || []).length} ביטויים · ${total} ספירות · לחצו לצפייה`;
    toggle.append(date, meta);

    const actions = document.createElement("div");
    actions.className = "history-actions";
    const edit = makeButton("פתיחה ועריכה", "icon-button", "פתיחה ועריכת הקאונטר השמור");
    edit.addEventListener("click", () => openHistoryEditor(sessionIndex));
    const remove = makeButton("מחיקה", "icon-button danger-button", "מחיקת הקאונטר השמור");
    remove.addEventListener("click", () => deleteHistoryEntry(sessionIndex));
    const exportMenu = createExportMenu({ type: "session", index: sessionIndex });
    actions.append(edit, remove, exportMenu);
    top.append(toggle, actions);

    const details = document.createElement("div");
    details.className = "history-details";
    details.hidden = true;
    (session.words || []).forEach(word => {
      const row = document.createElement("div");
      row.className = "history-row";
      const label = document.createElement("span");
      label.textContent = word.text;
      const value = document.createElement("strong");
      value.textContent = word.count;
      row.append(label, value);
      details.append(row);
    });
    if (session.note) {
      const note = document.createElement("p");
      note.className = "history-note-display";
      note.textContent = `📝 ${session.note}`;
      details.append(note);
    }
    toggle.addEventListener("click", () => { details.hidden = !details.hidden; });
    item.append(top, details);
    historyList.append(item);
  });
}

function deleteHistoryEntry(index) {
  const session = history[index];
  if (!session) return;
  if (!confirm(`למחוק את קאונטר #${index + 1} מההיסטוריה? אי אפשר לשחזר אותו לאחר המחיקה.`)) return;
  history.splice(index, 1);
  saveHistory();
  renderHistory();
  renderStatsAndRecords();
}

function openHistoryEditor(index) {
  const session = history[index];
  if (!session) return;
  const dialog = document.getElementById("history-editor");
  const noteInput = document.getElementById("history-note");
  const nameInput = document.getElementById("history-name");
  const wordsContainer = document.getElementById("history-editor-words");
  noteInput.value = session.note || "";
  nameInput.value = session.name || `קאונטר #${index + 1}`;
  wordsContainer.replaceChildren();

  (session.words || []).forEach(word => addHistoryEditorRow(word.text, word.count));
  dialog.dataset.sessionIndex = String(index);
  dialog.showModal();
}

function addHistoryEditorRow(text = "", count = 0) {
  const row = document.createElement("div");
  row.className = "history-editor-row";
  const name = document.createElement("input");
  name.type = "text";
  name.maxLength = 50;
  name.value = text;
  name.placeholder = "שם הביטוי";
  name.className = "history-word-name-input";
  const amount = document.createElement("input");
  amount.type = "number";
  amount.min = "0";
  amount.step = "1";
  amount.value = Math.max(0, Number(count) || 0);
  amount.className = "history-word-count-input";
  amount.setAttribute("aria-label", "מספר הפעמים שנאמר הביטוי");
  const remove = makeButton("הסרה", "icon-button danger-button", "הסרת הביטוי מהלוג");
  remove.addEventListener("click", () => row.remove());
  row.append(name, amount, remove);
  document.getElementById("history-editor-words").append(row);
}

document.getElementById("history-editor-form").addEventListener("submit", event => {
  event.preventDefault();
  const dialog = document.getElementById("history-editor");
  const index = Number(dialog.dataset.sessionIndex);
  const session = history[index];
  if (!session) return;

  const rows = [...document.querySelectorAll("#history-editor-words .history-editor-row")];
  const updatedWords = [];
  for (const row of rows) {
    const text = row.querySelector(".history-word-name-input").value.trim();
    const rawCount = row.querySelector(".history-word-count-input").value;
    const count = Number(rawCount);
    if (!text) return alert("יש ביטוי ללא שם. מלאו אותו או הסירו את השורה.");
    if (!Number.isInteger(count) || count < 0) return alert("הספירה חייבת להיות מספר שלם שאינו שלילי.");
    if (updatedWords.some(word => word.text.toLowerCase() === text.toLowerCase())) {
      return alert(`הביטוי "${text}" מופיע יותר מפעם אחת.`);
    }
    updatedWords.push({ text, count });
  }

  const updatedName = document.getElementById("history-name").value.trim();
  if (!updatedName) return alert("צריך לתת ללוג שם.");
  session.name = updatedName;
  session.words = updatedWords;
  session.note = document.getElementById("history-note").value.trim();
  session.updatedAt = new Date().toISOString();
  saveHistory();
  dialog.close();
  renderHistory();
  renderStatsAndRecords();
});

document.getElementById("add-history-word").addEventListener("click", () => addHistoryEditorRow());
document.getElementById("close-history-editor").addEventListener("click", () => document.getElementById("history-editor").close());
document.getElementById("cancel-history-editor").addEventListener("click", () => document.getElementById("history-editor").close());
document.getElementById("clear-history-button").addEventListener("click", () => {
  if (!history.length || !confirm("למחוק את כל הלוגים מההיסטוריה? הפעולה לא ניתנת לשחזור.")) return;
  history = [];
  saveHistory();
  renderHistory();
  renderStatsAndRecords();
});

/* Sharing and exporting current, archived, or all saved counters */
function getExportData(source, index = null) {
  if (source === "current") {
    return {
      title: currentName.trim() || "הקאונטר הנוכחי",
      date: sessionStartedAt,
      note: currentNote,
      words: words.map(word => ({ text: word.text, count: Number(word.count) || 0 }))
    };
  }
  if (source === "session") {
    const session = history[index];
    if (!session) return null;
    return {
      title: session.name || `קאונטר #${index + 1}`,
      date: session.savedAt,
      note: session.note || "",
      words: (session.words || []).map(word => ({ text: word.text, count: Number(word.count) || 0 }))
    };
  }
  return history.map((session, i) => ({
    title: session.name || `קאונטר #${i + 1}`,
    date: session.savedAt,
    note: session.note || "",
    words: (session.words || []).map(word => ({ text: word.text, count: Number(word.count) || 0 }))
  }));
}

function createExportMenu(reference) {
  const menu = document.createElement("details");
  menu.className = "export-menu";
  const summary = document.createElement("summary");
  summary.textContent = "שיתוף / ייצוא";
  const options = document.createElement("div");
  options.className = "export-menu-options";
  const choices = [
    ["text", "שיתוף כטקסט"],
    ["image", "שמירה כתמונה"],
    ["xlsx", "הורדת Excel"],
    ["sheets", "פתיחה ב-Google Sheets"]
  ];
  choices.forEach(([format, label]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", async () => {
      menu.open = false;
      await runExport(format, reference.type, reference.index);
    });
    options.append(button);
  });
  menu.append(summary, options);
  return menu;
}

function getTextForExport(data) {
  const total = data.words.reduce((sum, word) => sum + word.count, 0);
  const lines = [
    `ה-יוסי Counter! | ${data.title}`,
    `תאריך: ${formatDate(data.date)}`,
    `סה״כ ספירות: ${total}`,
    "",
    "ביטוי | מספר פעמים",
    ...data.words.map(word => `${word.text} | ${word.count}`)
  ];
  if (data.note) lines.push("", `הערה: ${data.note}`);
  return lines.join("\n");
}

function makeSpreadsheetRows(data) {
  const sessions = Array.isArray(data) ? data : [data];
  const rows = [["קאונטר", "תאריך", "הערה", "ביטוי", "מספר פעמים"]];
  sessions.forEach(session => {
    session.words.forEach(word => rows.push([
      session.title,
      session.date ? formatDate(session.date) : "",
      session.note || "",
      word.text,
      word.count
    ]));
  });
  return rows;
}

function downloadWorkbook(data) {
  if (!window.XLSX) {
    alert("ספריית Excel לא נטענה. בדקו את החיבור לאינטרנט ונסו שוב.");
    return;
  }
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(makeSpreadsheetRows(data));
  sheet["!cols"] = [{ wch: 18 }, { wch: 20 }, { wch: 30 }, { wch: 24 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(workbook, sheet, "נתוני קאונטר");
  const baseName = Array.isArray(data) ? "yossi-counter-history" : "yossi-counter";
  XLSX.writeFile(workbook, `${baseName}.xlsx`);
}

async function copyForGoogleSheets(data) {
  const tsv = makeSpreadsheetRows(data).map(row => row.map(value =>
    String(value ?? "").replace(/[\t\r\n]/g, " ")
  ).join("\t")).join("\n");
  try {
    await navigator.clipboard.writeText(tsv);
  } catch {
    const temporary = document.createElement("textarea");
    temporary.value = tsv;
    temporary.style.position = "fixed";
    temporary.style.opacity = "0";
    document.body.append(temporary);
    temporary.select();
    const copied = document.execCommand("copy");
    temporary.remove();
    if (!copied) return alert("לא הצלחנו להעתיק את הנתונים. נסו לייצא לקובץ Excel.");
  }
  window.open("https://sheets.new", "_blank", "noopener");
  alert("הנתונים הועתקו! ב-Google Sheets פתחו גיליון חדש והדביקו בתא A1 (Ctrl+V). כל עמודה תיכנס לתא נפרד.");
}

async function downloadShareImage(data) {
  if (!window.html2canvas) {
    alert("ספריית יצירת התמונה לא נטענה. בדקו את החיבור לאינטרנט ונסו שוב.");
    return;
  }
  const card = document.createElement("div");
  card.dir = "rtl";
  card.style.cssText = "position:fixed;left:-10000px;top:0;width:820px;padding:42px;background:#f7f4ff;color:#24143b;font-family:Arial,sans-serif;z-index:-1;";
  const total = data.words.reduce((sum, word) => sum + word.count, 0);
  const title = document.createElement("h1");
  title.textContent = `ה-יוסי Counter! — ${data.title}`;
  title.style.cssText = "margin:0 0 12px;color:#6d28d9;font-size:34px;";
  const subtitle = document.createElement("p");
  subtitle.textContent = `${formatDate(data.date)} · ${total} ספירות`;
  subtitle.style.cssText = "margin:0 0 24px;color:#6b5b7b;font-size:18px;";
  const table = document.createElement("div");
  table.style.cssText = "background:white;border-radius:16px;padding:18px 24px;";
  data.words.forEach(word => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;justify-content:space-between;gap:24px;padding:12px 4px;border-bottom:1px solid #eee8fa;font-size:21px;";
    const name = document.createElement("span"); name.textContent = word.text;
    const count = document.createElement("strong"); count.textContent = String(word.count); count.style.color = "#4c1d95";
    row.append(name, count); table.append(row);
  });
  card.append(title, subtitle, table);
  if (data.note) {
    const note = document.createElement("p"); note.textContent = `הערה: ${data.note}`;
    note.style.cssText = "margin:18px 0 0;font-size:17px;white-space:pre-wrap;";
    card.append(note);
  }
  document.body.append(card);
  try {
    const canvas = await html2canvas(card, { backgroundColor: "#f7f4ff", scale: 2 });
    const link = document.createElement("a");
    link.download = `${data.title.replace(/[^\p{L}\p{N}-]+/gu, "-")}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  } catch (error) {
    console.error(error);
    alert("יצירת התמונה נכשלה. אפשר לנסות שוב או לשתף כטקסט.");
  } finally {
    card.remove();
  }
}

async function runExport(format, source, index = null) {
  const data = getExportData(source, index);
  if (!data || (Array.isArray(data) && !data.length)) {
    alert("אין נתונים לייצוא עדיין.");
    return;
  }
  if (format === "text") {
    const text = Array.isArray(data) ? data.map(getTextForExport).join("\n\n──────────────\n\n") : getTextForExport(data);
    if (navigator.share) {
      try { await navigator.share({ title: "ה-יוסי Counter!", text }); return; }
      catch (error) { if (error.name === "AbortError") return; }
    }
    try {
      await navigator.clipboard.writeText(text);
      alert("הטקסט הועתק ללוח. אפשר להדביק ולשלוח אותו.");
    } catch {
      prompt("העתיקו את הטקסט לשיתוף:", text);
    }
  } else if (format === "image") {
    if (Array.isArray(data)) return alert("ייצוא תמונה זמין לכל קאונטר בנפרד. בחרו לוג מסוים.");
    await downloadShareImage(data);
  } else if (format === "xlsx") {
    downloadWorkbook(data);
  } else if (format === "sheets") {
    await copyForGoogleSheets(data);
  }
}

document.querySelectorAll("[data-export]").forEach(button => {
  button.addEventListener("click", async () => {
    await runExport(button.dataset.export, button.dataset.source);
    const menu = button.closest("details");
    if (menu) menu.open = false;
  });
});

function formatDate(isoDate) {
  return new Date(isoDate).toLocaleString("he-IL", {
    day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit"
  });
}
function changeCount(id, amount) {
  const word = words.find(item => String(item.id) === String(id));
  if (!word) return;
  word.count = Math.max(0, (Number(word.count) || 0) + amount);
  saveWords();
  renderWords();
  renderStatsAndRecords();
}
function addWord(text) {
  words.push({ id: Date.now(), text, count: 0 });
  saveWords();
  renderWords();
  renderStatsAndRecords();
}
function editWord(id) {
  const word = words.find(item => String(item.id) === String(id));
  if (!word) return;
  const updated = prompt("עריכת הביטוי:", word.text);
  if (updated === null) return;
  const cleanText = updated.trim();
  if (!cleanText) return alert("הביטוי לא יכול להיות ריק.");
  if (words.some(item => String(item.id) !== String(id) && item.text.toLowerCase() === cleanText.toLowerCase())) {
    return alert("הביטוי הזה כבר קיים ברשימה.");
  }
  word.text = cleanText;
  saveWords();
  renderWords();
  renderStatsAndRecords();
}
function deleteWord(id) {
  const word = words.find(item => String(item.id) === String(id));
  if (!word || !confirm(`למחוק את "${word.text}" ואת הספירה שלו?`)) return;
  words = words.filter(item => String(item.id) !== String(id));
  saveWords();
  renderWords();
  renderStatsAndRecords();
}
function createNewSession() {
  const hasActivity = words.some(word => Number(word.count) > 0);
  if (!confirm(hasActivity
    ? "לשמור את הקאונטר הנוכחי בהיסטוריה ולהתחיל ספירה חדשה מאפס?"
    : "לשמור גם את הקאונטר הריק הנוכחי ולהתחיל חדש?")) return;
  document.getElementById("save-session-name").value = currentName.trim() || "";
  document.getElementById("save-session-note").value = currentNote;
  document.getElementById("save-session-dialog").showModal();
}

function finishAndSaveSession(name, note) {
  const nextNumber = history.length + 1;
  history.push({
    name: name.trim() || `קאונטר #${nextNumber}`,
    savedAt: new Date().toISOString(),
    startedAt: sessionStartedAt,
    note: note.trim(),
    words: words.map(word => ({ text: word.text, count: Number(word.count) || 0 }))
  });
  saveHistory();
  words.forEach(word => { word.count = 0; });
  currentNote = "";
  currentNoteInput.value = "";
  localStorage.setItem(CURRENT_NOTE_KEY, "");
  currentName = "";
  currentNameInput.value = "";
  localStorage.setItem(CURRENT_NAME_KEY, "");
  sessionStartedAt = new Date().toISOString();
  localStorage.setItem(SESSION_KEY, sessionStartedAt);
  saveWords();
  renderWords();
  renderHistory();
  renderStatsAndRecords();
}

document.getElementById("save-session-form").addEventListener("submit", event => {
  event.preventDefault();
  const dialog = document.getElementById("save-session-dialog");
  const name = document.getElementById("save-session-name").value.trim();
  if (!name) return alert("צריך לתת לקאונטר שם לפני השמירה.");
  const note = document.getElementById("save-session-note").value;
  dialog.close();
  finishAndSaveSession(name, note);
});
document.getElementById("cancel-save-session").addEventListener("click", () => {
  document.getElementById("save-session-dialog").close();
});

/* Navigation between the three views */
document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-button").forEach(item => item.classList.remove("active"));
    document.querySelectorAll(".page").forEach(page => {
      page.classList.remove("active-page");
      page.hidden = true;
    });
    button.classList.add("active");
    const page = document.getElementById(button.dataset.page);
    page.hidden = false;
    page.classList.add("active-page");
    if (button.dataset.page !== "counter-page") renderStatsAndRecords();
  });
});

/* Statistics: archived sessions plus the currently running session */
function collectTotalsAndRecords() {
  const totals = new Map();
  const records = new Map();

  function addSession(sessionWords, sessionLabel) {
    sessionWords.forEach(word => {
      const name = String(word.text || "").trim();
      const count = Math.max(0, Number(word.count) || 0);
      if (!name) return;
      totals.set(name, (totals.get(name) || 0) + count);
      const previous = records.get(name);
      if (!previous || count > previous.count) {
        records.set(name, { count, sessionLabel });
      }
    });
  }

  history.forEach((session, index) => {
    addSession(session.words || [], `קאונטר #${index + 1}`);
  });
  addSession(words, "הקאונטר הנוכחי");

  return { totals, records };
}

function renderStatsAndRecords() {
  const { totals, records } = collectTotalsAndRecords();
  const sortedTotals = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "he"));
  const totalMentions = sortedTotals.reduce((sum, [, count]) => sum + count, 0);
  const statsSummary = document.getElementById("stats-summary");
  const statsList = document.getElementById("stats-list");
  const recordsList = document.getElementById("records-list");

  statsSummary.replaceChildren();
  statsList.replaceChildren();
  recordsList.replaceChildren();

  const summaryItems = [
    ["סה״כ אמירות", totalMentions],
    ["ביטויים שונים", totals.size],
    ["שיעורים שמורים", history.length]
  ];
  summaryItems.forEach(([label, value]) => {
    const card = document.createElement("div");
    card.className = "summary-card";
    const number = document.createElement("strong");
    number.textContent = value;
    const caption = document.createElement("span");
    caption.textContent = label;
    card.append(number, caption);
    statsSummary.append(card);
  });

  if (!sortedTotals.length) {
    statsList.innerHTML = '<div class="history-empty">עדיין אין נתונים להצגה. התחילו לספור!</div>';
  } else {
    const maxTotal = Math.max(1, sortedTotals[0][1]);
    sortedTotals.forEach(([name, count]) => {
      const row = document.createElement("div");
      row.className = "stat-row";
      const label = document.createElement("span");
      label.className = "stat-label";
      label.textContent = name;
      const number = document.createElement("strong");
      number.className = "stat-number";
      number.textContent = `${count} פעמים`;
      const bar = document.createElement("div");
      bar.className = "stat-bar";
      const fill = document.createElement("div");
      fill.className = "stat-bar-fill";
      fill.style.width = `${(count / maxTotal) * 100}%`;
      bar.append(fill);
      row.append(label, number, bar);
      statsList.append(row);
    });
  }

  const sortedRecords = [...records.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], "he"));
  if (!sortedRecords.length) {
    recordsList.innerHTML = '<div class="history-empty">עדיין אין שיאים. השיאים יופיעו אחרי שתתחילו לספור.</div>';
  } else {
    sortedRecords.forEach(([name, record], index) => {
      const row = document.createElement("div");
      row.className = "record-row";
      const rank = document.createElement("span");
      rank.className = "record-rank";
      rank.textContent = index === 0 ? "🥇" : index === 1 ? "🥈" : index === 2 ? "🥉" : `#${index + 1}`;
      const labelWrap = document.createElement("div");
      const label = document.createElement("div");
      label.className = "record-label";
      label.textContent = name;
      const caption = document.createElement("div");
      caption.className = "record-caption";
      caption.textContent = `נקבע ב${record.sessionLabel}`;
      labelWrap.append(label, caption);
      const number = document.createElement("strong");
      number.className = "record-number";
      number.textContent = `${record.count} פעמים`;
      row.append(rank, labelWrap, number);
      recordsList.append(row);
    });
  }
}

/* Daily quote */
function renderQuote() {
  document.getElementById("daily-quote").textContent =
    dailyQuote || "עדיין אין ציטוט יומי. אולי היום יוסי יפתיע אותנו...";
}
document.getElementById("edit-quote-button").addEventListener("click", () => {
  const form = document.getElementById("quote-form");
  const input = document.getElementById("quote-input");
  form.hidden = !form.hidden;
  if (!form.hidden) {
    input.value = dailyQuote;
    input.focus();
  }
});
document.getElementById("quote-form").addEventListener("submit", event => {
  event.preventDefault();
  dailyQuote = document.getElementById("quote-input").value.trim();
  localStorage.setItem(QUOTE_KEY, dailyQuote);
  renderQuote();
  event.currentTarget.hidden = true;
});
document.getElementById("cancel-quote-button").addEventListener("click", () => {
  document.getElementById("quote-form").hidden = true;
});

/* Drag and drop to reorder the tracked phrases */
wordList.addEventListener("dragstart", event => {
  const card = event.target.closest(".word-card");
  if (!card) return;
  draggedWordId = card.dataset.wordId;
  card.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggedWordId);
});
wordList.addEventListener("dragover", event => {
  event.preventDefault();
  const target = event.target.closest(".word-card");
  if (!target || target.dataset.wordId === draggedWordId) return;
  document.querySelectorAll(".word-card").forEach(card => card.classList.remove("drag-over"));
  target.classList.add("drag-over");
});
wordList.addEventListener("drop", event => {
  event.preventDefault();
  const target = event.target.closest(".word-card");
  if (!target || draggedWordId === null) return;
  const fromIndex = words.findIndex(word => String(word.id) === String(draggedWordId));
  const toIndex = words.findIndex(word => String(word.id) === String(target.dataset.wordId));
  if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
  const [moved] = words.splice(fromIndex, 1);
  words.splice(toIndex, 0, moved);
  saveWords();
  renderWords();
});
wordList.addEventListener("dragend", () => {
  draggedWordId = null;
  document.querySelectorAll(".word-card").forEach(card => {
    card.classList.remove("dragging", "drag-over");
  });
});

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
  renderStatsAndRecords();
});
document.getElementById("new-session-button").addEventListener("click", createNewSession);

renderWords();
renderHistory();
renderQuote();
renderStatsAndRecords();
