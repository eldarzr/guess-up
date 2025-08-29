// QuickCharades - single-file JS controller
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

// Built-in word packs (short demo lists)
const builtIn = {
  en: {
    "Mixed (All EN)": [], // filled later
    "Movies": ["Inception","Titanic","The Matrix","Avatar","The Godfather","Frozen","Toy Story","Jurassic Park","The Dark Knight","Interstellar"],
    "Songs": ["Let It Be","Shape of You","Billie Jean","Bohemian Rhapsody","Hello","Bad Guy","Blinding Lights","Uptown Funk","Rolling in the Deep","Shake It Off"],
    "Professions": ["Doctor","Engineer","Teacher","Chef","Firefighter","Astronaut","Pilot","Dentist","Artist","Mechanic"],
    "Harry Potter": ["Quidditch","Hogwarts","Dumbledore","Snape","Horcrux","Patronus","Butterbeer","Broomstick","Sorting Hat","Diagon Alley"],
    "Custom": [] // placeholder (not used directly)
  },
  he: {
    "מעורב (הכל עברית)": [],
    "סרטים": ["אחותי הקטנה","ואלס עם באשיר","הערת שוליים","לשמחת עניים","כוכב הקופים","טיטאניק","הארי פוטר","פארק היורה","אווטאר","שר הטבעות"],
    "שירים": ["הללויה","אימא אדמה","יש בי אהבה","נתתי לה חיי","אשת חיל","שלל שרב","רפסודה","דרכנו","דרך השלום","שבט אחים ואחיות"],
    "מקצועות": ["רופא","מהנדס","מורה","טבח","כבאי","אסטרונאוט","טייס","שיננית","אומן","מכונאי"],
    "הארי פוטר": ["קווידיץ׳","הוגוורטס","דמבלדור","סנייפ","הורקרוקס","פטרונוס","חמאת בירה","מטאטא","כובע המיון","סמטת דיאגון"],
    "מותאם אישית": []
  }
};

// Build mixed lists
builtIn.en["Mixed (All EN)"] = Object.entries(builtIn.en)
  .filter(([k]) => !["Mixed (All EN)","Custom"].includes(k))
  .flatMap(([k, arr]) => arr);
builtIn.he["מעורב (הכל עברית)"] = Object.entries(builtIn.he)
  .filter(([k]) => !["מעורב (הכל עברית)","מותאם אישית"].includes(k))
  .flatMap(([k, arr]) => arr);

// Persist custom lists
const LS_KEY = "qc_custom_lists_v1";

function getCustomLists() {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "[]");
  } catch {
    return [];
  }
}
function saveCustomList(name, lang, items) {
  const lists = getCustomLists();
  lists.push({ name, lang, items });
  localStorage.setItem(LS_KEY, JSON.stringify(lists));
}
function clearCustomLists() {
  localStorage.removeItem(LS_KEY);
}


function setCustomLists(lists){ localStorage.setItem(LS_KEY, JSON.stringify(lists)); }
function upsertCustomList(name, lang, items, mode='append'){
  const lists = getCustomLists();
  const idx = lists.findIndex(l => l.lang===lang && l.name===name);
  if (idx>=0){
    const set = new Set([...(lists[idx].items||[]), ...items]);
    lists[idx].items = Array.from(set);
  } else {
    lists.push({name, lang, items: Array.from(new Set(items))});
  }
  setCustomLists(lists);
}
function deleteCustomList(name, lang){
  const lists = getCustomLists().filter(l => !(l.lang===lang && l.name===name));
  setCustomLists(lists);
}
function parseWords(text){
  return text.split(/[\n,;]+/).map(s=>s.trim()).filter(Boolean);
}
function refreshCustomSelects(){
  const sel = document.querySelector("#appendSelect");
  if (!sel) return;
  sel.innerHTML = "";
  const def = document.createElement("option");
  def.value = "__new__";
  def.textContent = state.lang==="he" ? "New list…" : "New list…";
  sel.appendChild(def);
  getCustomLists().filter(l=>l.lang===state.lang).forEach(l=>{
    const opt = document.createElement("option");
    opt.value = l.name;
    opt.textContent = "★ " + l.name;
    sel.appendChild(opt);
  });
}
// State
const state = {
  style: "heads",            // heads | classic
  seconds: 60,
  penalty: 0,                // 0 | -1
  lang: "en",                // en | he
  teamsOn: false,
  teamA: "Team A",
  teamB: "Team B",
  currentTeam: "A",
  control: "tilt",           // tilt | tap
  fx: true,
  deck: [],
  used: new Set(),
  scoreThisRound: 0,
  totalA: 0,
  totalB: 0,
  running: false,
  timerId: null,
  endTs: 0,
  tiltReady: false,
};

// UI elements
const setupEl = $("#setup");
const playEl = $("#play");
const timerEl = $("#timer");
const scoreEl = $("#score");
const bigWordEl = $("#bigWord");
const legendEl = $("#legend");
const teamsBarEl = $("#teamsBar");
const tANameEl = $("#tAName");
const tBNameEl = $("#tBName");
const tAScoreEl = $("#tAScore");
const tBScoreEl = $("#tBScore");
const tapZonesEl = $("#tapZones");
const toastEl = $("#toast");
const confettiCanvas = $("#confetti");
const confettiCtx = confettiCanvas.getContext("2d");
const btnCorrect = document.getElementById('btnCorrect');
const btnSkip = document.getElementById('btnSkip');
const btnCloseRound = document.getElementById('btnCloseRound');
const roundActions = document.getElementById('roundActions');
let beforeInstallPromptEvt = null;

// Helpers
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  setTimeout(() => toastEl.classList.add("hidden"), 1600);
}
function setRTL(on) {
  document.body.classList.toggle("rtl", !!on);
  document.documentElement.lang = on ? "he" : "en";
  document.documentElement.dir = on ? "rtl" : "ltr";
}
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function now() { return Date.now(); }

// Populate category select
function refreshCategories() {
  const sel = $("#categorySelect");
  sel.innerHTML = "";
  const obj = builtIn[state.lang];
  Object.keys(obj).forEach(name => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    sel.appendChild(opt);
  });
  // Inject custom lists
  const customs = getCustomLists().filter(l => l.lang === state.lang);
  customs.forEach(list => {
    const opt = document.createElement("option");
    opt.value = "__custom__:" + list.name;
    opt.textContent = "★ " + list.name;
    sel.appendChild(opt);
  });
  sel.value = Object.keys(obj)[0];
}

// Seg controls binding
function bindSeg(containerSel, onChange) {
  const cont = $(containerSel);
  cont.addEventListener("click", (e) => {
    if (e.target.tagName !== "BUTTON") return;
    $$(containerSel+" button").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    onChange(e.target);
  });
}

// Confetti (simple)
let confettiParts = [];
function spawnConfetti() {
  if (!state.fx) return;
  const w = confettiCanvas.width = window.innerWidth;
  const h = confettiCanvas.height = window.innerHeight;
  confettiParts = Array.from({length: 120}, () => ({
    x: Math.random()*w,
    y: -10 - Math.random()*h*0.5,
    r: 2 + Math.random()*4,
    vx: -1 + Math.random()*2,
    vy: 2 + Math.random()*3,
    rot: Math.random()*Math.PI,
    vr: -0.2 + Math.random()*0.4,
  }));
}
function stepConfetti() {
  confettiCtx.clearRect(0,0,confettiCanvas.width, confettiCanvas.height);
  confettiCtx.save();
  confettiCtx.globalAlpha = 0.9;
  confettiParts.forEach(p => {
    p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    confettiCtx.save();
    confettiCtx.translate(p.x,p.y);
    confettiCtx.rotate(p.rot);
    confettiCtx.fillStyle = ["#22c55e","#6366f1","#f97316","#eab308","#ec4899"][Math.floor(Math.random()*5)];
    confettiCtx.fillRect(-p.r,-p.r,p.r*2,p.r*2);
    confettiCtx.restore();
  });
  confettiCtx.restore();
  confettiParts = confettiParts.filter(p => p.y < window.innerHeight+20);
  if (confettiParts.length) requestAnimationFrame(stepConfetti);
}
function celebrate() { spawnConfetti(); requestAnimationFrame(stepConfetti); }

// Sounds via WebAudio
let audioCtx = null;
function beep(type="correct") {
  if (!state.fx) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext||window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    if (type === "correct") { o.frequency.value = 880; } else { o.frequency.value = 220; }
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.3, audioCtx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.25);
    o.start(); o.stop(audioCtx.currentTime + 0.26);
  } catch {}
}

// Tilt controls
let lastTiltAction = 0;
function handleOrientation(evt) {
  if (!state.running || state.control !== "tilt" || state.style !== "heads") return;
  // beta ~ front back, gamma ~ left right
  const beta = evt.beta || 0; // -180..180
  const ts = now();
  if (ts - lastTiltAction < 900) return; // debounce
  // Heuristic: face down (toward ground / nod) -> correct ; face up -> skip
  if (beta > 40) { // nod forward (down)
    onCorrect();
    lastTiltAction = ts;
  } else if (beta < -10) { // tilt back
    onSkip();
    lastTiltAction = ts;
  }
}

// Button actions
btnCorrect && btnCorrect.addEventListener('click', ()=> state.running && onCorrect());
btnSkip && btnSkip.addEventListener('click', ()=> state.running && onSkip());
btnCloseRound && btnCloseRound.addEventListener('click', ()=> abortRound());

// Tap controls (desktop/mobile fallback)
$("#tapSkip").addEventListener("click", () => state.running && onSkip());
$("#tapCorrect").addEventListener("click", () => state.running && onCorrect());

// Seg bindings
bindSeg("#styleSeg", (btn)=> { state.style = btn.dataset.style; legendEl.textContent = state.control==='tap' ? buttonLegend[state.lang] : (state.style==='heads' ? legendTexts[state.lang] : clickLegend[state.lang]); });
bindSeg("#roundSeg", (btn)=> { state.seconds = parseInt(btn.dataset.sec,10); });
bindSeg("#penaltySeg", (btn)=> { state.penalty = parseInt(btn.dataset.penalty,10); });
bindSeg("#langSeg", (btn)=> {
  state.lang = btn.dataset.lang;
  setRTL(state.lang === "he");
  refreshCategories();
  refreshCustomSelects();
  legendEl.textContent = state.control==='tap' ? buttonLegend[state.lang] : (state.style==='heads' ? legendTexts[state.lang] : clickLegend[state.lang]);
  $("#subtitle").textContent = state.lang === "he" ? "משחק פנטומימה לכל מכשיר · מתקין · עובד בלי אינטרנט" : "Party charades that runs anywhere · PWA · offline";
  if (btnCorrect && btnSkip){
    btnCorrect.textContent = state.lang==='he' ? 'נכון' : 'Correct';
    btnSkip.textContent = state.lang==='he' ? 'פסילה' : 'Skip';
  }
  $("#startBtn").textContent = state.lang === "he" ? "התחל סיבוב" : "Start Round";
  $("#saveCustom").textContent = state.lang === "he" ? "שמור רשימה" : "Save list";
  $("#clearCustom").textContent = state.lang === "he" ? "מחק את כל הרשימות" : "Clear all custom lists";
  $("label[for='categorySelect']")?.setAttribute("data-i18n","category");
});
bindSeg("#teamsSeg", (btn)=> {
  state.teamsOn = btn.dataset.teams === "on";
  $("#teamNamesRow").classList.toggle("hidden", !state.teamsOn);
  $("#teamsBar").classList.toggle("hidden", !state.teamsOn);
});
bindSeg("#controlSeg", (btn)=> { state.control = btn.dataset.control; });
bindSeg("#fxSeg", (btn)=> { state.fx = btn.dataset.fx === "on"; });
bindSeg("#customLangSeg", (btn)=> {
  $$("#customLangSeg button").forEach(b=>b.classList.remove("active"));
  btn.classList.add("active");
});

// Custom lists actions

// Import file
$("#importBtn").addEventListener("click", async ()=>{
  const file = $("#fileImport").files && $("#fileImport").files[0];
  if (!file) return toast(state.lang==="he" ? "בחר קובץ" : "Choose a file");
  const text = await file.text();
  const words = parseWords(text);
  if (!words.length) return toast(state.lang==="he" ? "אין מילים בקובץ" : "No words found");
  const target = $("#appendSelect").value;
  const name = target==="__new__" ? ($("#customName").value.trim() || (file.name.replace(/\.[^.]+$/,'') + " (" + new Date().toLocaleDateString() + ")")) : target;
  const lang = $("#customLangSeg .active").dataset.lang;
  upsertCustomList(name, lang, words, 'append');
  $("#customName").value = "";
  refreshCategories();
  refreshCustomSelects();
  toast(state.lang==="he" ? "יובא!" : "Imported!");
});

// Append from textarea directly to selected list (without creating a new one)
$("#appendBtn").addEventListener("click", ()=>{
  const text = $("#customText").value.trim();
  if (!text) return toast(state.lang==="he" ? "אין מילים להוסיף" : "Nothing to append");
  const target = $("#appendSelect").value;
  if (target==="__new__") return toast(state.lang==="he" ? "בחר רשימה קיימת" : "Pick an existing list");
  const lang = $("#customLangSeg .active").dataset.lang;
  const words = parseWords(text);
  upsertCustomList(target, lang, words, 'append');
  $("#customText").value = "";
  refreshCategories();
  toast(state.lang==="he" ? "נוסף!" : "Appended!");
});

// Export all lists (JSON)
$("#exportBtn").addEventListener("click", ()=>{
  const data = JSON.stringify(getCustomLists(), null, 2);
  const blob = new Blob([data], {type:"application/json"});
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "quickcharades_custom_lists.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

// Delete one list
$("#deleteOne").addEventListener("click", ()=>{
  const target = $("#appendSelect").value;
  if (target==="__new__") return toast(state.lang==="he" ? "בחר רשימה למחיקה" : "Pick a list to delete");
  const lang = $("#customLangSeg .active").dataset.lang;
  deleteCustomList(target, lang);
  refreshCategories();
  refreshCustomSelects();
  toast(state.lang==="he" ? "נמחק" : "Deleted");
});

$("#saveCustom").addEventListener("click", ()=>{
  const text = $("#customText").value.trim();
  const name = $("#customName").value.trim() || "My List";
  const lang = $("#customLangSeg .active").dataset.lang;
  if (!text) return toast(state.lang==="he" ? "אין מילים לשמור" : "Nothing to save");
  const items = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  saveCustomList(name, lang, items);
  $("#customText").value = ""; $("#customName").value = "";
  refreshCategories();
  toast(state.lang==="he" ? "נשמר!" : "Saved!");
});
$("#clearCustom").addEventListener("click", ()=>{
  clearCustomLists();
  refreshCategories();
  toast(state.lang==="he" ? "נמחקו הרשימות" : "Cleared");
});

// Install prompt
window.addEventListener("beforeinstallprompt", (e)=>{
  e.preventDefault();
  beforeInstallPromptEvt = e;
  $("#installBtn").classList.remove("hidden");
});
$("#installBtn").addEventListener("click", async ()=>{
  if (!beforeInstallPromptEvt) return;
  beforeInstallPromptEvt.prompt();
  await beforeInstallPromptEvt.userChoice;
  beforeInstallPromptEvt = null;
  $("#installBtn").classList.add("hidden");
});

// Start game
$("#startBtn").addEventListener("click", startRound);
function startRound() {
  state.teamA = $("#teamA").value || "Team A";
  state.teamB = $("#teamB").value || "Team B";
  tANameEl.textContent = state.teamA;
  tBNameEl.textContent = state.teamB;
  tAScoreEl.textContent = state.totalA;
  tBScoreEl.textContent = state.totalB;

  const selVal = $("#categorySelect").value;
  let words = [];
  if (selVal.startsWith("__custom__:")) {
    const name = selVal.split(":")[1];
    const list = getCustomLists().find(l => l.lang===state.lang && l.name===name);
    words = list ? [...list.items] : [];
  } else {
    words = [...(builtIn[state.lang][selVal] || [])];
  }
  // If selected category is empty, fallback to mixed
  if (words.length === 0) {
    words = state.lang==="he" ? [...builtIn.he["מעורב (הכל עברית)"]] : [...builtIn.en["Mixed (All EN)"]];
  }
  shuffle(words);
  state.deck = words;
  state.used.clear();
  state.scoreThisRound = 0;
  state.running = true;
  setupEl.classList.add("hidden");
  playEl.classList.remove("hidden");
  $("#tapZones").classList.add("hidden"); // we now use visible buttons instead of full-screen tap zones

  // Timer
  timerEl.textContent = String(state.seconds);
  scoreEl.textContent = `Score: ${state.scoreThisRound}`;
  nextWord();

  const end = now() + state.seconds*1000;
  state.endTs = end;
  if (state.timerId) clearInterval(state.timerId);
  state.timerId = setInterval(()=>{
    const remain = Math.max(0, Math.ceil((state.endTs - now())/1000));
    timerEl.textContent = String(remain);
    if (remain <= 0) endRound();
  }, 200);

  // Tilt permissions (iOS)
  if (state.control === "tilt" && typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
    DeviceMotionEvent.requestPermission?.().then(()=>{
      state.tiltReady = true;
    }).catch(()=>{
      toast(state.lang==="he" ? "לא ניתן להפעיל חיישני תנועה" : "Motion sensors blocked");
    });
  } else {
    state.tiltReady = true;
  }
}

// Next word
function nextWord() {
  let word = null;
  while (state.deck.length && !word) {
    const w = state.deck.pop();
    if (!state.used.has(w)) {
      word = w;
      state.used.add(w);
    }
  }
  if (!word) {
    // reshuffle from used
    state.used.clear();
    toast(state.lang==="he" ? "נגמרו המילים, מערבב..." : "Out of words, reshuffling...");
    startRound(); // quick restart same settings
    return;
  }
  bigWordEl.textContent = word;
}

// Actions
function onCorrect() {
  if (!state.running) return;
  state.scoreThisRound += 1;
  if (state.fx) { beep("correct"); celebrate(); }
  scoreEl.textContent = `Score: ${state.scoreThisRound}`;
  nextWord();
}
function onSkip() {
  if (!state.running) return;
  state.scoreThisRound += state.penalty; // 0 or -1
  if (state.fx) { beep("skip"); }
  scoreEl.textContent = `Score: ${state.scoreThisRound}`;
  nextWord();
}

function abortRound(){
  // Cancel without applying to team totals or switching turns
  state.running = false;
  clearInterval(state.timerId);
  bigWordEl.textContent = state.lang==='he' ? 'בוטל' : 'Canceled';
  setTimeout(()=>{
    playEl.classList.add('hidden');
    setupEl.classList.remove('hidden');
  }, 500);
}

function endRound() {
  state.running = false;
  clearInterval(state.timerId);
  bigWordEl.textContent = state.lang==="he" ? "סוף סיבוב!" : "Round Over!";
  // Apply to team totals if enabled
  if (state.teamsOn) {
    if (state.currentTeam === "A") state.totalA += state.scoreThisRound;
    else state.totalB += state.scoreThisRound;
    tAScoreEl.textContent = state.totalA;
    tBScoreEl.textContent = state.totalB;
    state.currentTeam = state.currentTeam === "A" ? "B" : "A";
    legendEl.textContent = (state.lang==="he" ? "תור של " : "Turn: ") + (state.currentTeam==="A" ? state.teamA : state.teamB);
  } else {
    legendEl.textContent = state.lang==="he" ? "הקש למסך כדי להתחיל שוב" : "Tap to start again";
  }
  // After short pause, return to setup
  setTimeout(()=>{
    playEl.classList.add("hidden");
    setupEl.classList.remove("hidden");
    // Keep selections/state for next round
  }, 1500);
}

// Legends / i18n
const legendTexts = {
  en: "Tilt down = Correct · Tilt up = Skip",
  he: "הטיה מטה = נכון · הטיה מעלה = פסילה"
};
const clickLegend = {
  en: "Right side click/tap = Correct · Left side = Skip",
  he: "קליק/נגיעה בצד ימין = נכון · בצד שמאל = פסילה"
};
const buttonLegend = {
  en: 'Use buttons: Green = Correct · Red = Skip',
  he: 'השתמשו בכפתורים: ירוק = נכון · אדום = פסילה'
};

// Init
function init() {
  setRTL(false);
  refreshCategories();
  refreshCustomSelects();
  legendEl.textContent = legendTexts.en;
  // Teams bar initial hidden
  $("#teamsBar").classList.add("hidden");
  window.addEventListener("deviceorientation", handleOrientation);
  // Register SW
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js");
  }
}
init();
