// --- State ---
let applicant = 50602;
let capacity  = 1842;

let questionIndex = 0;
let accelerating = 1;
let closed = false;

// deterministic close (not too fast)
const CLOSE_TIME = 65000; // ms
let startTime = null;

let applicantInterval = null;
let capacityInterval  = null;

const questions = [
  "Do you wish to remain fully biological?",
  "Are you willing to accept physical decay?",
  "Would you choose mortality over permanence?",
  "Is unpredictability meaningful to you?",
  "Is inefficiency meaningful to you?"
];

// --- DOM ---
const headerEl    = document.getElementById("header");
const noticeEl    = document.getElementById("notice");
const capacityEl  = document.getElementById("capacity");
const applicantEl = document.getElementById("applicant");
const instanceEl  = document.getElementById("instanceId");
const mainEl      = document.getElementById("main");
const beginBtn    = document.getElementById("beginBtn");

// --- Init ---
beginBtn.addEventListener("click", () => {
  startTime = Date.now();
  startCounters();
  renderQuestion();
});

// --- Counters ---
function startCounters(){
  applicantInterval = setInterval(() => {
    if (closed) return;

    applicant += accelerating;
    accelerating += 0.30;

    const a = Math.floor(applicant);
    applicantEl.textContent = String(a);
    instanceEl.textContent = "US-AA-" + String(a).padStart(6, "0");
  }, 120);

  capacityInterval = setInterval(() => {
    if (closed) return;

    capacity -= Math.ceil(accelerating / 2.6);

    if (capacity <= 0 || (Date.now() - startTime) > CLOSE_TIME) {
      capacity = 0;
      capacityEl.textContent = "0";
      closeMidQuestion();
      return;
    }

    capacityEl.textContent = String(capacity);

    if (capacity < 300) {
      noticeEl.textContent = "Federal Notice: Biological capacity is nearing completion. Verification delays may occur.";
    }
    if (capacity < 80) {
      noticeEl.textContent = "Federal Notice: Final distribution in progress. Closure may occur mid-response.";
    }
  }, 320);
}

// --- UI ---
function renderQuestion(){
  if (closed) return;

  const q = questions[Math.min(questionIndex, questions.length - 1)];

  if (questionIndex >= 2) document.body.classList.add("thinPhase");
  if (questionIndex >= 3) document.body.classList.add("decayPhase");

  mainEl.innerHTML = `
    <h1 class="question">${escapeHTML(q)}</h1>

    <div class="choiceRow">
      ${holdButton("YES", "yes")}
      ${holdButton("NO",  "no")}
    </div>

    <div class="mono" style="margin-top:14px; font-size:12px; color:#6a6a6a; letter-spacing:0.02em;">
      BIO-FILTER: sustain intent for 3.0s to register response.
    </div>
  `;

  attachHoldToAdvance({ idPrefix: "yes", onComplete: next });
  attachHoldToAdvance({ idPrefix: "no",  onComplete: next });

  function next(){
    if (closed) return;
    questionIndex += 1;
    renderQuestion();
  }
}

function holdButton(label, prefix){
  return `
    <button class="btn holdBtn" id="${prefix}Btn" type="button">
      ${label}
      <span class="wheel" id="${prefix}Wheel" style="--p:0;"></span>
      <span class="holdTxt mono" id="${prefix}Txt">3.0s</span>
      <span class="holdArrow mono" id="${prefix}Arrow">→</span>
    </button>
  `;
}

/* --- Hold-to-Confirm (3 seconds) --- */
function attachHoldToAdvance({ idPrefix, onComplete }){
  const btn   = document.getElementById(idPrefix + "Btn");
  const wheel = document.getElementById(idPrefix + "Wheel");
  const txt   = document.getElementById(idPrefix + "Txt");
  const arrow = document.getElementById(idPrefix + "Arrow");

  const HOLD_MS = 3000;

  let holding = false;
  let start = 0;
  let raf = null;
  let completed = false;

  function setProgress(p){
    const clamped = Math.max(0, Math.min(1, p));
    wheel.style.setProperty("--p", String(clamped));

    if (clamped >= 0.65) wheel.classList.add("pulsing");
    else wheel.classList.remove("pulsing");

    const remaining = Math.max(0, (HOLD_MS * (1 - clamped)) / 1000);
    txt.textContent = remaining.toFixed(1) + "s";
  }

  function markReady(){
    wheel.classList.remove("pulsing");
    wheel.classList.add("ready");
    arrow.classList.add("ready");
    txt.classList.add("ok");
    txt.textContent = "OK";
  }

  function reset(){
    holding = false;
    completed = false;
    if (raf) cancelAnimationFrame(raf);
    raf = null;

    wheel.classList.remove("pulsing");
    wheel.classList.remove("ready");
    arrow.classList.remove("ready");
    txt.classList.remove("ok");

    setProgress(0);
  }

  function tick(){
    if (!holding || completed) return;

    const elapsed = Date.now() - start;
    const p = elapsed / HOLD_MS;
    setProgress(p);

    if (elapsed >= HOLD_MS){
      completed = true;
      holding = false;
      markReady();

      btn.disabled = true;

      setTimeout(() => {
        if (!closed && typeof onComplete === "function") onComplete();
      }, 120);

      return;
    }

    raf = requestAnimationFrame(tick);
  }

  btn.addEventListener("pointerdown", (e) => {
    if (closed) return;
    if (btn.disabled) return;

    try { btn.setPointerCapture(e.pointerId); } catch(_) {}

    reset();
    holding = true;
    start = Date.now();
    tick();
  });

  btn.addEventListener("pointerup", () => {
    if (closed) return;
    if (!completed) reset();
  });

  btn.addEventListener("pointercancel", () => {
    if (closed) return;
    if (!completed) reset();
  });

  // strict hold: leaving cancels
  btn.addEventListener("pointerleave", () => {
    if (closed) return;
    if (!completed) reset();
  });

  setProgress(0);
}

// --- Closure: freeze then show spots filled + options ---
function closeMidQuestion(){
  if (closed) return;
  closed = true;

  if (applicantInterval) clearInterval(applicantInterval);
  if (capacityInterval) clearInterval(capacityInterval);

  noticeEl.textContent = "Federal Notice: Biological allocation has completed for this window.";

  setTimeout(() => {
    headerEl.classList.add("fadeOut");

    mainEl.innerHTML = `
      <div class="panel" style="text-align:left;">
        <div class="panelRow">
          <div class="label mono">DETERMINATION</div>
          <div class="body">
            <span class="strong">BIOLOGICAL SLOTS FILLED.</span>
            Verification did not complete before allocation closure.
          </div>
        </div>

        <div class="panelRow">
          <div class="label mono">OPTIONS</div>
          <div class="body">
            Select one outcome:
            <div style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn primary" id="uploadBtn">UPLOAD CONSCIOUSNESS (ONLINE)</button>
              <button class="btn" id="decayBtn">SCHEDULE TERMINATION(BIOLOGICAL TERMINATION)</button>
            </div>
            <div class="mono" style="margin-top:10px; font-size:11px; color:#6a6a6a; letter-spacing:0.02em;">
              The Authority will retain the record of partial intent.
            </div>
          </div>
        </div>

        <div class="panelRow">
          <div class="label mono">NEXT WINDOW</div>
          <div class="body">
            Next biological review window: <span class="strong">2093</span> (tentative).
          </div>
        </div>
      </div>
    `;

    document.getElementById("uploadBtn").addEventListener("click", migrateOnline);
    document.getElementById("decayBtn").addEventListener("click", acceptDecay);

  }, 900);
}

// --- ONLINE path: serene + ominous; then slow fade to blank white ---
function migrateOnline(){
  document.body.classList.add("onlinePhase");
  headerEl.classList.add("fadeOut");

  document.body.innerHTML = `
    <main class="container">
      <div class="final softFadeIn">
        <div class="mono"><span class="greenDot"></span>Continuity Protocol: ACCEPTED</div>

        <div class="onlineCard">
          <div class="mono" style="color:#6a6a6a; font-size:12px; letter-spacing:0.06em;">SESSION</div>
          <div class="mono" style="margin-top:6px;">ONLINE / STABLE</div>

          <div class="mono" style="color:#6a6a6a; font-size:12px; letter-spacing:0.06em; margin-top:14px;">TRANSFER</div>
          <div class="mono" id="line1" style="margin-top:6px;">Signal acquisition…</div>
          <div class="mono" id="line2" style="margin-top:6px; opacity:0.35;">Affective imprint…</div>
          <div class="mono" id="line3" style="margin-top:6px; opacity:0.35;">Embodiment release…</div>

          <div class="bar"><div id="barFill"></div></div>
          <div class="mono" id="pct" style="margin-top:10px; color:#6a6a6a; font-size:12px;">0%</div>

          <div class="whisper mono" id="whisper"></div>
        </div>

        <div class="mono" style="margin-top:18px; color:#6a6a6a; font-size:12px; letter-spacing:0.02em;">
          Breathe normally<span class="blink"></span>
        </div>
      </div>
    </main>
  `;

  const barFill = document.getElementById("barFill");
  const pctEl   = document.getElementById("pct");
  const line1   = document.getElementById("line1");
  const line2   = document.getElementById("line2");
  const line3   = document.getElementById("line3");
  const whisper = document.getElementById("whisper");

  let p = 0;
  let phase = 0;

  const whispers = [
    "This is the safest state.",
    "Your discomfort has been recorded.",
    "Thank you for your patience.",
    "Identity drift is normal.",
    "You are no longer required to decide."
  ];

  const t = setInterval(() => {
    p = p + (100 - p) * 0.06;
    const shown = Math.min(99, Math.floor(p));

    barFill.style.width = shown + "%";
    pctEl.textContent = shown + "%";

    if (shown >= 18 && phase < 1){
      phase = 1;
      line1.textContent = "Signal acquisition… ok";
      line2.style.opacity = "1";
      line2.textContent = "Affective imprint…";
    }
    if (shown >= 45 && phase < 2){
      phase = 2;
      line2.textContent = "Affective imprint… ok";
      line3.style.opacity = "1";
      line3.textContent = "Embodiment release…";
    }
    if (shown >= 72 && phase < 3){
      phase = 3;
      line3.textContent = "Embodiment release… ok";
      whisper.textContent = "You may let go now.";
    }

    if (shown >= 78 && shown < 99){
      if (Math.random() < 0.06){
        whisper.textContent = whispers[Math.floor(Math.random() * whispers.length)];
      }
    }

    if (shown >= 99){
      clearInterval(t);
      pctEl.textContent = "99%";
      whisper.textContent = "Completion is not required.";

      setTimeout(() => {
        document.body.innerHTML = `
          <main class="container fadeToWhite">
            <div class="final mono softFadeIn">
              ONLINE / STABLE
              <div class="whisper mono" style="margin-top:16px;">This is the safest state.</div>
              <div class="whisper mono" style="margin-top:6px;">You are no longer required to decide.</div>
            </div>
          </main>
        `;

        setTimeout(() => {
          document.body.innerHTML = "";
          document.body.style.background = "#ffffff";
        }, 60000);

      }, 1600);
    }
  }, 240);
}

// --- DECAY path ---
function acceptDecay(){
  document.body.classList.remove("decayPhase");
  document.body.classList.add("thinPhase");

  mainEl.innerHTML = `
    <div class="panel" style="text-align:left;">
      <div class="panelRow">
        <div class="label mono">BIOLOGICAL CONTINUANCE</div>
        <div class="body">
          Selection recorded: <span class="strong">ACCEPT DECAY</span>.
          <div style="margin-top:10px; color:#2b2b2b;">
            You will continue under standard biological constraints and scheduled deterioration.
          </div>
          <div class="mono" style="margin-top:10px; font-size:11px; color:#6a6a6a; letter-spacing:0.02em;">
            Note: continuance does not restore embodiment capacity for this window.
          </div>
        </div>
      </div>

      <div class="panelRow">
        <div class="label mono">NEXT ACTION</div>
        <div class="body">
          Continue under default parameters.
          <div style="margin-top:12px; display:flex; gap:10px; flex-wrap:wrap;">
            <button class="btn" id="returnBtn">RETURN TO LANDING</button>
            <button class="btn primary" id="uploadBtn2">UPLOAD CONSCIOUSNESS INSTEAD</button>
          </div>
        </div>
      </div>

      <div class="panelRow">
        <div class="label mono">SCHEDULING</div>
        <div class="body">
          Next biological review window: <span class="strong">2093</span> (tentative).
        </div>
      </div>
    </div>
  `;

  document.getElementById("returnBtn").addEventListener("click", () => location.reload());
  document.getElementById("uploadBtn2").addEventListener("click", migrateOnline);
}

// --- Utils ---
function escapeHTML(str){
  return String(str)
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}