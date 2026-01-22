const TOTAL_BLOCKS = 5;
const QUESTIONS_PER_BLOCK = 8;

// progresso por tema
const STORAGE_KEY = "historia_progress_por_tema_v1";

// Views
const viewMap = document.getElementById("viewMap");
const viewQuiz = document.getElementById("viewQuiz");
const viewSuccess = document.getElementById("viewSuccess");

// Header / UI
const areaTitle = document.getElementById("areaTitle");
const themeTitle = document.getElementById("themeTitle");
const statBlocks = document.getElementById("statBlocks");

const pathNodes = document.getElementById("pathNodes");
const mapHint = document.getElementById("mapHint");
const btnResetTheme = document.getElementById("btnResetTheme");

const themeList = document.getElementById("themeList");

// Quiz UI
const btnBack = document.getElementById("btnBack");
const quizPill = document.getElementById("quizPill");
const quizSub = document.getElementById("quizSub");
const quizBadge = document.getElementById("quizBadge");
const progressBar = document.getElementById("progressBar");
const questionText = document.getElementById("questionText");
const optionsEl = document.getElementById("options");

// Success UI
const successText = document.getElementById("successText");
const btnContinue = document.getElementById("btnContinue");

// Toast
const toast = document.getElementById("toast");
const toastTitle = document.getElementById("toastTitle");
const toastText = document.getElementById("toastText");

// Data from JSON
let appData = null; // { area, temas:[{id,titulo,perguntas:[]}] }
let currentThemeId = null;
let currentTheme = null;
let questionBank = [];

// Progress state for current theme
let unlockedBlockIndex = 0;

// Quiz state
let currentBlockIndex = 0;
let currentSet = [];
let currentQ = 0;

/* ========== Utils ========== */
function clamp(n, min, max){ return Math.max(min, Math.min(max, n)); }

function shuffle(arr){
  const a = [...arr];
  for(let i=a.length-1; i>0; i--){
    const j = Math.floor(Math.random()*(i+1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function setView(which){
  [viewMap, viewQuiz, viewSuccess].forEach(v => {
    v.classList.remove("view--active");
    v.hidden = true;
  });
  const pick = which === "map" ? viewMap : which === "quiz" ? viewQuiz : viewSuccess;
  pick.hidden = false;
  pick.classList.add("view--active");
}

function showToast(title, text){
  toastTitle.textContent = title;
  toastText.textContent = text;
  toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { toast.hidden = true; }, 1300);
}

function escapeHTML(str){
  return String(str)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}

/* ========== Storage (por tema) ========== */
function loadAllProgress(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  }catch(_){
    return {};
  }
}

function saveAllProgress(progressObj){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(progressObj));
}

function getThemeProgress(themeId){
  const all = loadAllProgress();
  const val = all?.[themeId]?.unlockedBlockIndex;
  return typeof val === "number" ? clamp(val, 0, TOTAL_BLOCKS-1) : 0;
}

function setThemeProgress(themeId, newUnlocked){
  const all = loadAllProgress();
  all[themeId] = { unlockedBlockIndex: clamp(newUnlocked, 0, TOTAL_BLOCKS-1) };
  saveAllProgress(all);
}

/* ========== Load JSON ========== */
async function loadQuestions(){
  // Estrutura:
  // {
  //   "area":"Antiguidade",
  //   "temas":[
  //     {"id":"mesopotamia","titulo":"Mesopotâmia","perguntas":[{...}]},
  //     {"id":"egito","titulo":"Egito Antigo","perguntas":[{...}]}
  //   ]
  // }
  const res = await fetch("./questions.json", { cache:"no-store" });
  if(!res.ok) throw new Error("Não foi possível carregar questions.json");
  const json = await res.json();

  if(!json?.area || !Array.isArray(json?.temas) || json.temas.length === 0){
    throw new Error("questions.json inválido (precisa de area e temas[])");
  }
  appData = json;

  // Top: “Antiguidade”
  areaTitle.textContent = appData.area;
  quizPill.textContent = appData.area;

  // Tema atual: primeiro
  currentThemeId = appData.temas[0].id;
  applyTheme(currentThemeId);
}

/* ========== Theme handling ========== */
function applyTheme(themeId){
  const t = appData.temas.find(x => x.id === themeId);
  if(!t) return;

  currentThemeId = themeId;
  currentTheme = t;
  questionBank = t.perguntas;

  // UI: título do tema (ex: Mesopotâmia)
  themeTitle.textContent = t.titulo;

  // progresso do tema atual
  unlockedBlockIndex = getThemeProgress(themeId);

  renderThemeList();
  renderMap();
}

function renderThemeList(){
  themeList.innerHTML = "";

  appData.temas.forEach((t) => {
    const unlocked = getThemeProgress(t.id);
    const doneCount = unlocked;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "themeItem";
    if(t.id === currentThemeId) btn.classList.add("themeItem--active");

    btn.innerHTML = `
      <div class="themeItem__left">
        <div class="themeItem__name">${escapeHTML(t.titulo)}</div>
        <div class="themeItem__meta">${escapeHTML(appData.area)}</div>
      </div>
      <div class="themeItem__right">
        <div class="themeItem__pill">${doneCount}/${TOTAL_BLOCKS}</div>
      </div>
    `;

    btn.addEventListener("click", () => {
      applyTheme(t.id);
      setView("map");
    });

    themeList.appendChild(btn);
  });
}

/* ========== Map ========== */
function renderMap(){
  pathNodes.innerHTML = "";

  statBlocks.textContent = `${unlockedBlockIndex}/${TOTAL_BLOCKS}`;

  mapHint.textContent = unlockedBlockIndex === 0
    ? "Toque no círculo iluminado."
    : unlockedBlockIndex >= TOTAL_BLOCKS - 1
      ? "Último círculo disponível."
      : "Continue pelo próximo círculo iluminado.";

  for(let i=0; i<TOTAL_BLOCKS; i++){
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "node";

    const isDone = i < unlockedBlockIndex;
    const isActive = i === unlockedBlockIndex;
    const isLocked = i > unlockedBlockIndex;

    if(isDone) btn.classList.add("node--done");
    if(isActive) btn.classList.add("node--active");
    if(isLocked) btn.classList.add("node--locked");

    btn.disabled = isLocked;
    btn.setAttribute("aria-label", isLocked ? "Bloqueado" : (isActive ? "Iniciar" : "Revisar"));
    btn.addEventListener("click", () => startBlock(i));

    pathNodes.appendChild(btn);
  }
}

/* ========== Quiz set ========== */
function buildQuestionSet(){
  if(!questionBank?.length) return [];

  const set = [];
  for(let i=0; i<QUESTIONS_PER_BLOCK; i++){
    const q = questionBank[Math.floor(Math.random()*questionBank.length)];

    // embaralha opções e recalcula correta
    const idxs = shuffle([0,1,2,3]);
    const opcoes = idxs.map(k => q.opcoes[k]);
    const correta = idxs.indexOf(q.correta);

    set.push({
      id: q.id ?? `q_${i}`,
      pergunta: q.pergunta,
      opcoes,
      correta
    });
  }
  return set;
}

function startBlock(blockIndex){
  currentBlockIndex = blockIndex;
  currentSet = buildQuestionSet();
  currentQ = 0;

  if(currentSet.length === 0){
    showToast("Sem perguntas", "Preencha o tema no questions.json");
    return;
  }

  setView("quiz");
  renderQuestion();
}

function renderQuestion(){
  const q = currentSet[currentQ];

  quizSub.textContent = `${currentQ + 1}/${QUESTIONS_PER_BLOCK}`;
  quizBadge.textContent = `${QUESTIONS_PER_BLOCK - currentQ}`;
  progressBar.style.width = `${(currentQ / QUESTIONS_PER_BLOCK) * 100}%`;

  questionText.textContent = q.pergunta;

  optionsEl.innerHTML = "";
  q.opcoes.forEach((opt, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "opt";
    b.dataset.idx = String(idx);

    b.innerHTML = `
      <div class="opt__row">
        <div class="badge">${idx + 1}</div>
        <div>${escapeHTML(opt)}</div>
      </div>
    `;

    b.addEventListener("click", () => chooseOption(idx));
    optionsEl.appendChild(b);
  });

  const first = optionsEl.querySelector(".opt");
  if(first) first.focus();
}

function chooseOption(idx){
  const q = currentSet[currentQ];
  const correctIdx = q.correta;

  // trava cliques enquanto anima
  const buttons = Array.from(optionsEl.querySelectorAll(".opt"));
  buttons.forEach(b => b.classList.add("is-disabled"));

  const chosenBtn = optionsEl.querySelector(`.opt[data-idx="${idx}"]`);
  const correctBtn = optionsEl.querySelector(`.opt[data-idx="${correctIdx}"]`);

  // aplica animação
  if(idx === correctIdx){
    if(chosenBtn) chosenBtn.classList.add("is-correct");
  }else{
    if(chosenBtn) chosenBtn.classList.add("is-wrong");
    if(correctBtn) correctBtn.classList.add("is-correct"); // mostra a correta também
  }

  // espera a animação e depois segue a lógica
  setTimeout(() => {
    if(idx !== correctIdx){
      showToast("Você errou", "Voltando ao início…");

      setTimeout(() => {
        setThemeProgress(currentThemeId, 0);
        unlockedBlockIndex = 0;
        renderMap();
        renderThemeList();
        setView("map");
      }, 650);

      return;
    }

    // acertou -> avança questão
    currentQ++;

    if(currentQ >= QUESTIONS_PER_BLOCK){
      progressBar.style.width = "100%";

      // avança só se era o círculo ativo
      if(currentBlockIndex === unlockedBlockIndex){
        const next = clamp(unlockedBlockIndex + 1, 0, TOTAL_BLOCKS-1);
        setThemeProgress(currentThemeId, next);
        unlockedBlockIndex = next;
      }

      successText.textContent = (currentBlockIndex < TOTAL_BLOCKS - 1)
        ? "Próximo círculo liberado."
        : "Trilha finalizada. 🎉";

      renderThemeList();
      setView("success");
      return;
    }

    renderQuestion();
  }, 560);
}

/* ========== Events ========== */
btnBack.addEventListener("click", () => setView("map"));
btnContinue.addEventListener("click", () => { renderMap(); setView("map"); });

btnResetTheme.addEventListener("click", () => {
  showToast("Reiniciado", "Progresso do tema zerado.");
  setTimeout(() => {
    setThemeProgress(currentThemeId, 0);
    unlockedBlockIndex = 0;
    renderMap();
    renderThemeList();
  }, 400);
});

document.addEventListener("keydown", (e) => {
  if(viewQuiz.hidden) return;
  if(e.key >= "1" && e.key <= "4"){
    chooseOption(Number(e.key) - 1);
  }
});

/* ========== Init ========== */
(async function init(){
  setView("map");
  try{
    await loadQuestions();
    renderThemeList();
    renderMap();
  }catch(err){
    console.error(err);
    showToast("Erro", "Confira questions.json");
    questionText.textContent = "Erro ao carregar questions.json.";
  }
})();
