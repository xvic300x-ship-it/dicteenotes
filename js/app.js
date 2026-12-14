(() => {
  "use strict";

  window.addEventListener("error", (e) => {
    const box = document.getElementById("global-error");
    if (box) {
      box.textContent = "⚠️ Une erreur est survenue : " + e.message;
      box.classList.remove("hidden");
    }
  });

  const NOTES = [
    { letter: "C", solfege: "Do",  sharp: false },
    { letter: "C", solfege: "Do",  sharp: true },
    { letter: "D", solfege: "Ré",  sharp: false },
    { letter: "D", solfege: "Ré",  sharp: true },
    { letter: "E", solfege: "Mi",  sharp: false },
    { letter: "F", solfege: "Fa",  sharp: false },
    { letter: "F", solfege: "Fa",  sharp: true },
    { letter: "G", solfege: "Sol", sharp: false },
    { letter: "G", solfege: "Sol", sharp: true },
    { letter: "A", solfege: "La",  sharp: false },
    { letter: "A", solfege: "La",  sharp: true },
    { letter: "B", solfege: "Si",  sharp: false },
  ];

  const STAFF_POSITIONS = ["F5", "E5", "D5", "C5", "B4", "A4", "G4", "F4", "E4", "D4", "C4"].map(
    (name, i) => ({ name, y: 60 + i * 10 })
  );
  const SOLFEGE = { C: "Do", D: "Ré", E: "Mi", F: "Fa", G: "Sol", A: "La", B: "Si" };
  const SUBSCRIPTS = { 2: "₂", 3: "₃", 4: "₄", 5: "₅" };
  const SVG_NS = "http://www.w3.org/2000/svg";

  const STORAGE_KEY = "dicteenotes-stats";
  const FRESH_STATS = { score: 0, streak: 0, best: 0, correct: 0, total: 0 };

  const els = {
    tabs: [...document.querySelectorAll(".tab")],
    modeAudio: document.getElementById("mode-audio"),
    modeStaff: document.getElementById("mode-staff"),
    namingMode: document.getElementById("naming-mode"),
    octave: document.getElementById("octave"),
    chromatic: document.getElementById("chromatic"),
    silent: document.getElementById("silent-mode"),
    flashNote: document.getElementById("flash-note"),
    playBtn: document.getElementById("play-btn"),
    playLabel: document.getElementById("play-label"),
    replayBtn: document.getElementById("replay-btn"),
    feedback: document.getElementById("feedback"),
    answers: document.getElementById("answers"),
    staffSvg: document.getElementById("staff-svg"),
    staffTarget: document.getElementById("staff-target"),
    staffFeedback: document.getElementById("staff-feedback"),
    subtabs: [...document.querySelectorAll('.subtab[data-staff-mode]')],
    staffSingle: document.getElementById("staff-single"),
    staffMelody: document.getElementById("staff-melody"),
    staffSvgMelody: document.getElementById("staff-svg-melody"),
    melodyProgress: document.getElementById("melody-progress"),
    melodyFeedback: document.getElementById("melody-feedback"),
    melodyAnswers: document.getElementById("melody-answers"),
    newMelodyBtn: document.getElementById("new-melody-btn"),
    ivSubtabs: [...document.querySelectorAll(".subtab[data-iv-mode]")],
    modeIntervals: document.getElementById("mode-intervals"),
    ivRootSelect: document.getElementById("iv-root-select"),
    ivTable: document.getElementById("iv-table"),
    ivNameFrom: document.getElementById("iv-name-from"),
    ivNameTo: document.getElementById("iv-name-to"),
    ivNameFeedback: document.getElementById("iv-name-feedback"),
    ivNameAnswers: document.getElementById("iv-name-answers"),
    ivBuildInterval: document.getElementById("iv-build-interval"),
    ivBuildRoot: document.getElementById("iv-build-root"),
    ivBuildFeedback: document.getElementById("iv-build-feedback"),
    ivBuildAnswers: document.getElementById("iv-build-answers"),
    ivEarPlay: document.getElementById("iv-ear-play"),
    ivEarReplay: document.getElementById("iv-ear-replay"),
    ivEarRoot: document.getElementById("iv-ear-root"),
    ivEarFeedback: document.getElementById("iv-ear-feedback"),
    ivEarAnswers: document.getElementById("iv-ear-answers"),
    ivSemisQuestion: document.getElementById("iv-semis-question"),
    ivSemisFeedback: document.getElementById("iv-semis-feedback"),
    ivSemisAnswers: document.getElementById("iv-semis-answers"),
    footerHints: document.getElementById("footer-hints"),
    score: document.getElementById("stat-score"),
    streak: document.getElementById("stat-streak"),
    best: document.getElementById("stat-best"),
    accuracy: document.getElementById("stat-accuracy"),
    resetBtn: document.getElementById("reset-btn"),
  };

  let mode = "audio";
  let audioCtx = null;
  const bufferCache = new Map();

  let audioState = { current: null, answered: true };
  let staffState = { target: null, answered: true };
  let staffSub = "single";
  let melodyState = { notes: [], index: 0, done: true };
  let store = loadStore();

  function loadStore() {
    const fresh = {
    audio: { ...FRESH_STATS },
    staff: { ...FRESH_STATS },
    intervals: { ...FRESH_STATS },
  };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fresh;
      const parsed = JSON.parse(raw);
      if (typeof parsed.score === "number") {
        fresh.audio = { ...fresh.audio, ...parsed };
      } else {
        if (parsed.audio) fresh.audio = { ...fresh.audio, ...parsed.audio };
        if (parsed.staff) fresh.staff = { ...fresh.staff, ...parsed.staff };
      }
    } catch (_) {
      /* storage unavailable: keep in-memory stats */
    }
    return fresh;
  }

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (_) {
      /* ignore */
    }
  }

  function updateStats() {
    const s = store[mode];
    els.score.textContent = s.score;
    els.streak.textContent = s.streak;
    els.best.textContent = s.best;
    els.accuracy.textContent =
      s.total > 0 ? Math.round((s.correct / s.total) * 100) + "%" : "—";
  }

  function bumpStats(correct) {
    const s = store[mode];
    s.total += 1;
    if (correct) {
      s.score += 1;
      s.streak += 1;
      s.best = Math.max(s.best, s.streak);
      s.correct += 1;
    } else {
      s.streak = 0;
    }
    saveStore();
    updateStats();
  }

  function setMode(next) {
    mode = next;
    els.modeAudio.classList.toggle("hidden", next !== "audio");
    els.modeStaff.classList.toggle("hidden", next !== "staff");
    els.modeIntervals.classList.toggle("hidden", next !== "intervals");
    els.tabs.forEach((tab) => {
      const active = tab.dataset.mode === next;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", active);
    });
    if (next === "audio") refreshButtons();
    else if (next === "staff") setStaffSub(staffSub);
    else setIvSub(ivSub);
    updateStats();
  }

  /* ---------- audio mode ---------- */

  function getAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function pluckBuffer(ctx, freq) {
    const key = Math.round(freq * 10);
    if (bufferCache.has(key)) return bufferCache.get(key);

    const sampleRate = ctx.sampleRate;
    const t60 = 2.5 + 3 * Math.sqrt(110 / freq);
    const duration = Math.min(4.5, Math.max(1.4, t60 * 0.75));
    const n = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, n, sampleRate);
    const data = buffer.getChannelData(0);

    const ringLen = Math.max(2, Math.floor(sampleRate / freq));
    const ring = new Float32Array(ringLen);

    const alpha =
      1 - Math.exp((-2 * Math.PI * Math.min(freq * 10, 6000)) / sampleRate);
    let lp = 0;
    for (let i = 0; i < ringLen; i++) {
      lp += alpha * (Math.random() * 2 - 1 - lp);
      ring[i] = lp;
    }
    let mean = 0;
    for (let i = 0; i < ringLen; i++) mean += ring[i];
    mean /= ringLen;
    for (let i = 0; i < ringLen; i++) ring[i] -= mean;

    const periodDecay = Math.pow(10, (-3 / freq) / t60);
    const decay = Math.pow(periodDecay, 1 / ringLen);

    let idx = 0;
    for (let i = 0; i < n; i++) {
      const next = (idx + 1) % ringLen;
      ring[idx] = decay * 0.5 * (ring[idx] + ring[next]);
      data[i] = ring[idx];
      idx = next;
    }

    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak > 0) {
      const scale = 0.45 / peak;
      for (let i = 0; i < n; i++) data[i] *= scale;
    }

    bufferCache.set(key, buffer);
    return buffer;
  }

  let chainCache = null;

  function getChain(ctx) {
    if (chainCache && chainCache.ctx === ctx) return chainCache;

    const master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);

    const body = ctx.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 105;
    body.Q.value = 1.2;
    body.gain.value = 4;

    const presence = ctx.createBiquadFilter();
    presence.type = "peaking";
    presence.frequency.value = 2600;
    presence.Q.value = 1;
    presence.gain.value = 2.5;

    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 7200;
    soft.Q.value = 0.7;

    const sampleRate = ctx.sampleRate;
    const irLen = Math.floor(sampleRate * 0.18);
    const ir = ctx.createBuffer(2, irLen, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < irLen; i++) {
        lp += 0.25 * (Math.random() * 2 - 1 - lp);
        d[i] = lp * Math.exp(-i / (sampleRate * 0.03));
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    convolver.connect(wet);
    wet.connect(master);

    body.connect(presence);
    presence.connect(soft);
    soft.connect(master);
    soft.connect(convolver);

    chainCache = { ctx, input: body };
    return chainCache;
  }

  function playNote(midi) {
    try {
      const ctx = getAudioCtx();
      const chain = getChain(ctx);
      const source = ctx.createBufferSource();
      source.buffer = pluckBuffer(ctx, midiToFreq(midi));

      const gain = ctx.createGain();
      const t = ctx.currentTime;
      const dur = source.buffer.duration;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.9, t + 0.005);
      gain.gain.setValueAtTime(0.9, t + Math.max(0.05, dur - 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      source.connect(gain);
      gain.connect(chain.input);
      source.start(t);
      source.stop(t + dur);
    } catch (e) {
      console.error("Lecture audio impossible :", e);
    }
  }

  let flashTimer = null;

  function flashCurrentNote() {
    if (!audioState.current) return;
    const midi = audioState.current.midi;
    const octave = Math.floor(midi / 12) - 1;
    els.flashNote.textContent =
      noteLabel(audioState.current.note) + (SUBSCRIPTS[octave] || octave);
    els.flashNote.classList.remove("hidden");
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => {
      els.flashNote.classList.add("hidden");
    }, 1300);
  }

  function noteLabel(note) {
    if (els.namingMode.value === "letters") {
      return note.sharp ? note.letter + "#" : note.letter;
    }
    return note.sharp ? note.solfege + "#" : note.solfege;
  }

  function pickOctaveBase() {
    const v = els.octave.value;
    if (v === "random") {
      const options = [2, 3, 4];
      return options[Math.floor(Math.random() * options.length)];
    }
    return parseInt(v, 10);
  }

  function randomNote() {
    const base = pickOctaveBase() * 12 + 12;
    const pool = NOTES.filter((n) => els.chromatic.checked || !n.sharp);
    const previous = audioState.current ? audioState.current.note : null;
    let note = pool[Math.floor(Math.random() * pool.length)];
    while (
      pool.length > 1 &&
      previous &&
      note.letter === previous.letter &&
      note.sharp === previous.sharp
    ) {
      note = pool[Math.floor(Math.random() * pool.length)];
    }
    return { note, midi: base + NOTES.indexOf(note) };
  }

  function renderAnswers() {
    els.answers.innerHTML = "";
    const pool = NOTES.filter((n) => els.chromatic.checked || !n.sharp);
    pool.forEach((note, i) => {
      const btn = document.createElement("button");
      btn.className = "answer-btn";
      btn.dataset.key = NOTES.indexOf(note);
      btn.innerHTML =
        '<span class="key-hint">' + ((i + 1) % 10) + "</span>" +
        "<span>" + noteLabel(note) + "</span>" +
        "<small>" + (els.namingMode.value === "letters" ? note.solfege : note.letter) + "</small>";
      btn.addEventListener("click", () => answer(note));
      els.answers.appendChild(btn);
    });
    if (audioState.current) refreshButtons();
  }

  function refreshButtons() {
    els.answers.querySelectorAll(".answer-btn").forEach((btn) => {
      btn.disabled = audioState.answered;
      btn.classList.remove("correct", "wrong");
      if (
        audioState.answered &&
        audioState.current &&
        Number(btn.dataset.key) === NOTES.indexOf(audioState.current.note)
      ) {
        btn.classList.add("correct");
      }
    });
  }

  function newRound() {
    audioState.current = randomNote();
    audioState.answered = false;
    els.feedback.textContent = "";
    els.feedback.className = "feedback";
    els.playLabel.textContent = els.silent.checked ? "👁 Revoir la note" : "Écouter la note";
    els.flashNote.classList.add("hidden");
    refreshButtons();
    if (els.silent.checked) flashCurrentNote();
    else playNote(audioState.current.midi);
  }

  function answer(note) {
    if (audioState.answered || !audioState.current) return;
    audioState.answered = true;

    const buttons = [...els.answers.querySelectorAll(".answer-btn")];
    const clicked = buttons.find((b) => Number(b.dataset.key) === NOTES.indexOf(note));
    const target = buttons.find(
      (b) => Number(b.dataset.key) === NOTES.indexOf(audioState.current.note)
    );
    const isCorrect =
      note.letter === audioState.current.note.letter &&
      note.sharp === audioState.current.note.sharp;

    bumpStats(isCorrect);
    if (isCorrect) {
      els.feedback.textContent = "✅ Bravo ! C'était bien " + noteLabel(audioState.current.note);
      els.feedback.className = "feedback correct";
      if (target) target.classList.add("correct");
    } else {
      els.feedback.textContent =
        "❌ Raté… c'était " + noteLabel(audioState.current.note) +
        " (tu as répondu " + noteLabel(note) + ")";
      els.feedback.className = "feedback wrong";
      if (clicked) clicked.classList.add("wrong");
      if (target) target.classList.add("correct");
    }

    els.playLabel.textContent = "Note suivante";
    refreshButtons();

    setTimeout(() => {
      if (audioState.answered && mode === "audio") newRound();
    }, 1600);
  }

  /* ---------- staff: single-note mode ---------- */

  function staffLabel(pos) {
    const letter = pos.name[0];
    const octave = pos.name[1];
    if (els.namingMode.value === "letters") return letter + octave;
    return SOLFEGE[letter] + SUBSCRIPTS[octave];
  }

  function buildStaff() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 560 220");

    for (let i = 0; i < 5; i++) {
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", 20);
      line.setAttribute("x2", 540);
      line.setAttribute("y1", 60 + i * 20);
      line.setAttribute("y2", 60 + i * 20);
      line.setAttribute("stroke", "#aab0c8");
      line.setAttribute("stroke-width", 1.5);
      svg.appendChild(line);
    }

    const barline = document.createElementNS(SVG_NS, "line");
    barline.setAttribute("x1", 540);
    barline.setAttribute("x2", 540);
    barline.setAttribute("y1", 60);
    barline.setAttribute("y2", 140);
    barline.setAttribute("stroke", "#aab0c8");
    barline.setAttribute("stroke-width", 2.5);
    svg.appendChild(barline);

    const clef = document.createElementNS(SVG_NS, "text");
    clef.setAttribute("x", 32);
    clef.setAttribute("y", 141);
    clef.setAttribute("font-size", 108);
    clef.setAttribute("fill", "#e8eaf2");
    clef.setAttribute("font-family", "Georgia, 'Times New Roman', serif");
    clef.textContent = "\u{1D11E}";
    svg.appendChild(clef);

    const notesGroup = document.createElementNS(SVG_NS, "g");
    notesGroup.setAttribute("id", "staff-notes");
    svg.appendChild(notesGroup);

    svg.addEventListener("click", (e) => {
      if (staffState.answered) return;
      const rect = svg.getBoundingClientRect();
      const y = ((e.clientY - rect.top) * 220) / rect.height;
      let closest = STAFF_POSITIONS[0];
      for (const pos of STAFF_POSITIONS) {
        if (Math.abs(pos.y - y) < Math.abs(closest.y - y)) closest = pos;
      }
      staffAnswer(closest);
    });

    els.staffSvg.innerHTML = "";
    els.staffSvg.appendChild(svg);
  }

  function drawNoteHead(svg, y, color) {
    if (y === 160) {
      const ledger = document.createElementNS(SVG_NS, "line");
      ledger.setAttribute("x1", 258);
      ledger.setAttribute("x2", 306);
      ledger.setAttribute("y1", 160);
      ledger.setAttribute("y2", 160);
      ledger.setAttribute("stroke", color);
      ledger.setAttribute("stroke-width", 1.5);
      svg.appendChild(ledger);
    }
    const head = document.createElementNS(SVG_NS, "ellipse");
    head.setAttribute("cx", 282);
    head.setAttribute("cy", y);
    head.setAttribute("rx", 13);
    head.setAttribute("ry", 9.5);
    head.setAttribute("fill", color);
    head.setAttribute("transform", "rotate(-18 282 " + y + ")");
    svg.appendChild(head);
  }

  function newStaffRound() {
    const previous = staffState.target;
    let target = STAFF_POSITIONS[Math.floor(Math.random() * STAFF_POSITIONS.length)];
    while (previous && target.name === previous.name) {
      target = STAFF_POSITIONS[Math.floor(Math.random() * STAFF_POSITIONS.length)];
    }
    staffState.target = target;
    staffState.answered = false;
    els.staffTarget.textContent = staffLabel(staffState.target);
    els.staffFeedback.textContent = "";
    els.staffFeedback.className = "feedback";
    els.staffSvg.querySelector("svg").classList.remove("answered");
    els.staffSvg.querySelector("#staff-notes").innerHTML = "";
  }

  function staffAnswer(pos) {
    if (staffState.answered || !staffState.target) return;
    staffState.answered = true;
    els.staffSvg.querySelector("svg").classList.add("answered");

    const svg = els.staffSvg.querySelector("svg");
    const notes = els.staffSvg.querySelector("#staff-notes");
    const isCorrect = pos.name === staffState.target.name;

    bumpStats(isCorrect);
    if (isCorrect) {
      drawNoteHead(notes, pos.y, "#22c55e");
      els.staffFeedback.textContent = "✅ Exact ! " + staffLabel(staffState.target) + " est bien là.";
      els.staffFeedback.className = "feedback correct";
    } else {
      drawNoteHead(notes, pos.y, "#ef4444");
      drawNoteHead(notes, staffState.target.y, "#22c55e");
      els.staffFeedback.textContent =
        "❌ " + staffLabel(pos) + " était là. " + staffLabel(staffState.target) +
        " est en vert.";
      els.staffFeedback.className = "feedback wrong";
    }

    setTimeout(() => {
      if (staffState.answered && mode === "staff") newStaffRound();
    }, 1500);
  }

  /* ---------- staff: melody mode ---------- */

  function buildMelodyStaff() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 560 220");

    for (let i = 0; i < 5; i++) {
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", 20);
      line.setAttribute("x2", 540);
      line.setAttribute("y1", 60 + i * 20);
      line.setAttribute("y2", 60 + i * 20);
      line.setAttribute("stroke", "#aab0c8");
      line.setAttribute("stroke-width", 1.5);
      svg.appendChild(line);
    }

    const barline = document.createElementNS(SVG_NS, "line");
    barline.setAttribute("x1", 540);
    barline.setAttribute("x2", 540);
    barline.setAttribute("y1", 60);
    barline.setAttribute("y2", 140);
    barline.setAttribute("stroke", "#aab0c8");
    barline.setAttribute("stroke-width", 2.5);
    svg.appendChild(barline);

    const clef = document.createElementNS(SVG_NS, "text");
    clef.setAttribute("x", 32);
    clef.setAttribute("y", 141);
    clef.setAttribute("font-size", 108);
    clef.setAttribute("fill", "#e8eaf2");
    clef.setAttribute("font-family", "Georgia, 'Times New Roman', serif");
    clef.textContent = "\u{1D11E}";
    svg.appendChild(clef);

    const group = document.createElementNS(SVG_NS, "g");
    group.setAttribute("id", "melody-notes");
    svg.appendChild(group);

    els.staffSvgMelody.innerHTML = "";
    els.staffSvgMelody.appendChild(svg);
  }

  function drawSharpSign(group, x, y, color) {
    const sharp = document.createElementNS(SVG_NS, "text");
    sharp.setAttribute("x", x - 32);
    sharp.setAttribute("y", y + 8);
    sharp.setAttribute("font-size", 27);
    sharp.setAttribute("fill", color || "#e8eaf2");
    sharp.setAttribute("font-family", "Georgia, 'Times New Roman', serif");
    sharp.textContent = "\u266F";
    group.appendChild(sharp);
  }

  function drawMelodyNote(group, x, n, color, current) {
    if (n.sharp) drawSharpSign(group, x, n.y, color);
    if (n.y === 160) {
      const ledger = document.createElementNS(SVG_NS, "line");
      ledger.setAttribute("x1", x - 15);
      ledger.setAttribute("x2", x + 15);
      ledger.setAttribute("y1", 160);
      ledger.setAttribute("y2", 160);
      ledger.setAttribute("stroke", "#aab0c8");
      ledger.setAttribute("stroke-width", 1.5);
      group.appendChild(ledger);
    }

    const stemDown = n.y <= 100;
    const stem = document.createElementNS(SVG_NS, "line");
    stem.setAttribute("x1", x + (stemDown ? -9.5 : 9.5));
    stem.setAttribute("x2", x + (stemDown ? -9.5 : 9.5));
    stem.setAttribute("y1", n.y);
    stem.setAttribute("y2", n.y + (stemDown ? 40 : -40));
    stem.setAttribute("stroke", color);
    stem.setAttribute("stroke-width", 2);
    group.appendChild(stem);

    const head = document.createElementNS(SVG_NS, "ellipse");
    head.setAttribute("cx", x);
    head.setAttribute("cy", n.y);
    head.setAttribute("rx", 10);
    head.setAttribute("ry", 7);
    head.setAttribute("fill", color);
    head.setAttribute("transform", "rotate(-20 " + x + " " + n.y + ")");
    if (current) {
      head.setAttribute("stroke", "#ffffff");
      head.setAttribute("stroke-width", 2);
    }
    group.appendChild(head);
  }

  function renderMelody() {
    const group = els.staffSvgMelody.querySelector("#melody-notes");
    group.innerHTML = "";
    melodyState.notes.forEach((n, i) => {
      if (i > melodyState.index) return;
      const x = 120 + i * 44;
      const isCurrent = i === melodyState.index && !melodyState.done;
      drawMelodyNote(group, x, n, isCurrent ? "#38bdf8" : "#22c55e", isCurrent);
    });
    els.melodyProgress.textContent = melodyState.done
      ? "Terminé ! 🎉"
      : "Note " + (melodyState.index + 1) + "/" + melodyState.notes.length;
  }

  function generateMelody() {
    const length = 4 + Math.floor(Math.random() * 5);
    let idx = Math.floor(Math.random() * STAFF_POSITIONS.length);
    const notes = [];
    for (let i = 0; i < length; i++) {
      const pos = STAFF_POSITIONS[idx];
      const letter = pos.name[0];
      const sharp =
        Math.random() < 0.25 && letter !== "E" && letter !== "B";
      notes.push({ name: pos.name, letter, sharp, y: pos.y });
      const step = [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)];
      idx = Math.min(STAFF_POSITIONS.length - 1, Math.max(0, idx + step));
    }
    return notes;
  }

  function newMelody() {
    melodyState = { notes: generateMelody(), index: 0, done: false };
    els.melodyFeedback.textContent = "";
    els.melodyFeedback.className = "feedback";
    renderMelody();
  }

  function melodyButtonLabel(note) {
    return els.namingMode.value === "letters"
      ? note.sharp ? note.letter + "#" : note.letter
      : note.sharp ? note.solfege + "#" : note.solfege;
  }

  function melodyAnswer(note) {
    if (staffSub !== "melody" || melodyState.done) return;
    const current = melodyState.notes[melodyState.index];
    const isCorrect = note.letter === current.letter && note.sharp === current.sharp;

    bumpStats(isCorrect);
    if (isCorrect) {
      melodyState.index += 1;
      if (melodyState.index >= melodyState.notes.length) {
        melodyState.done = true;
        renderMelody();
        els.melodyFeedback.textContent = "🎉 Partition terminée, bravo !";
        els.melodyFeedback.className = "feedback correct";
        setTimeout(() => {
          if (staffSub === "melody" && melodyState.done) newMelody();
        }, 1400);
      } else {
        renderMelody();
        els.melodyFeedback.textContent =
          "✅ " + melodyButtonLabel(note) + " — continue !";
        els.melodyFeedback.className = "feedback correct";
      }
    } else {
      els.melodyFeedback.textContent =
        "❌ Ce n'est pas " + melodyButtonLabel(note) + "… réessaie !";
      els.melodyFeedback.className = "feedback wrong";
      const btn = els.melodyAnswers.querySelector(
        '[data-key="' + NOTES.indexOf(note) + '"]'
      );
      if (btn) {
        btn.classList.remove("flash");
        void btn.offsetWidth;
        btn.classList.add("flash");
      }
    }
  }

  function buildMelodyAnswers() {
    els.melodyAnswers.innerHTML = "";
    NOTES.forEach((note) => {
      const btn = document.createElement("button");
      btn.className = "answer-btn";
      btn.dataset.key = NOTES.indexOf(note);
      btn.innerHTML =
        "<span>" + melodyButtonLabel(note) + "</span>" +
        "<small>" + (els.namingMode.value === "letters" ? note.solfege : note.letter) + "</small>";
      btn.addEventListener("click", () => melodyAnswer(note));
      els.melodyAnswers.appendChild(btn);
    });
  }

  function setStaffSub(sub) {
    staffSub = sub;
    els.staffSingle.classList.toggle("hidden", sub !== "single");
    els.staffMelody.classList.toggle("hidden", sub !== "melody");
    els.subtabs.forEach((t) =>
      t.classList.toggle("active", t.dataset.staffMode === sub)
    );
    if (sub === "single") newStaffRound();
    else newMelody();
  }

  /* ---------- intervals mode ---------- */

  const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
  const LETTER_SEMIS = [2, 2, 1, 2, 2, 2, 1];
  const LETTER_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const INTERVALS = [
    { name: "Seconde mineure", degree: 2, semis: 1 },
    { name: "Seconde majeure", degree: 2, semis: 2 },
    { name: "Tierce mineure", degree: 3, semis: 3 },
    { name: "Tierce majeure", degree: 3, semis: 4 },
    { name: "Quarte juste", degree: 4, semis: 5 },
    { name: "Triton", degree: 4, semis: 6 },
    { name: "Quinte juste", degree: 5, semis: 7 },
    { name: "Sixte mineure", degree: 6, semis: 8 },
    { name: "Sixte majeure", degree: 6, semis: 9 },
    { name: "Septième mineure", degree: 7, semis: 10 },
    { name: "Septième majeure", degree: 7, semis: 11 },
    { name: "Octave juste", degree: 8, semis: 12 },
  ];

  let ivSub = "learn";
  let ivState = { root: NOTES[0], interval: INTERVALS[2], token: 0 };
  let ivPlayToken = 0;

  function letterDistance(li, steps) {
    let d = 0;
    for (let k = 0; k < steps; k++) d += LETTER_SEMIS[(li + k) % 7];
    return d;
  }

  function computeTarget(rootNote, interval) {
    const li = LETTERS.indexOf(rootNote.letter);
    const targetLi = (li + interval.degree - 1) % 7;
    const dist = letterDistance(li, interval.degree - 1);
    const alter = (rootNote.sharp ? 1 : 0) + interval.semis - dist;
    const octaveUp = li + interval.degree - 1 >= 7 ? 1 : 0;
    return { letter: LETTERS[targetLi], alter, octaveUp };
  }

  function pitchClassOf(letter, alter) {
    return (((LETTER_BASE[letter] + alter) % 12) + 12) % 12;
  }

  function intervalNoteLabel(letter, alter) {
    const acc = alter > 0 ? "#".repeat(alter) : "b".repeat(-alter);
    if (els.namingMode.value === "letters") return letter + acc;
    return SOLFEGE[letter] + acc;
  }

  function noteName(note) {
    if (els.namingMode.value === "letters") {
      return note.sharp ? note.letter + "#" : note.letter;
    }
    return note.sharp ? note.solfege + "#" : note.solfege;
  }

  function rootMidi(note) {
    return 48 + NOTES.indexOf(note);
  }

  function targetMidiOf(rootNote, interval) {
    const t = computeTarget(rootNote, interval);
    return 12 * (3 + t.octaveUp + 1) + LETTER_BASE[t.letter] + t.alter;
  }

  function intervalNumber(rootNote, interval) {
    const t = computeTarget(rootNote, interval);
    const acc =
      t.alter > 0 ? "#".repeat(t.alter) : t.alter < 0 ? "b".repeat(-t.alter) : "";
    return "1 → " + interval.degree + acc;
  }

  function tonesLabel(semis) {
    if (semis === 1) return "½ ton";
    const whole = Math.floor(semis / 2);
    const half = semis % 2;
    return whole + (half ? "½" : "") + " ton" + (whole > 1 || half ? "s" : "");
  }

  function playInterval(m1, m2) {
    const token = ++ivPlayToken;
    playNote(m1);
    setTimeout(() => {
      if (token === ivPlayToken) playNote(m2);
    }, 750);
  }

  function buildIvRootSelect() {
    els.ivRootSelect.innerHTML = "";
    NOTES.forEach((note, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = noteName(note);
      els.ivRootSelect.appendChild(opt);
    });
  }

  function renderIvTable() {
    const root = NOTES[parseInt(els.ivRootSelect.value, 10) || 0];
    els.ivTable.innerHTML = "";

    const header = document.createElement("div");
    header.className = "iv-row header";
    header.innerHTML =
      "<span>Intervalle</span><span>Numéro</span><span>Demi-tons</span>" +
      '<span class="iv-tones">Tons</span><span>Notes</span><span></span>';
    els.ivTable.appendChild(header);

    INTERVALS.forEach((iv) => {
      const t = computeTarget(root, iv);
      const row = document.createElement("div");
      row.className = "iv-row";
      row.innerHTML =
        '<span class="iv-name">' + iv.name + "</span>" +
        '<span class="iv-num">' + intervalNumber(root, iv) + "</span>" +
        "<span>" + iv.semis + (iv.semis > 1 ? " demi-tons" : " demi-ton") + "</span>" +
        '<span class="iv-tones">' + tonesLabel(iv.semis) + "</span>" +
        '<span class="iv-notes">' + noteName(root) + " → " + intervalNoteLabel(t.letter, t.alter) + "</span>";
      const btn = document.createElement("button");
      btn.className = "iv-play";
      btn.title = "Écouter";
      btn.textContent = "🔊";
      btn.addEventListener("click", () =>
        playInterval(rootMidi(root), targetMidiOf(root, iv))
      );
      row.appendChild(btn);
      els.ivTable.appendChild(row);
    });
  }

  function buildIvNameAnswers() {
    els.ivNameAnswers.innerHTML = "";
    INTERVALS.forEach((iv, i) => {
      const btn = document.createElement("button");
      btn.className = "answer-btn";
      btn.dataset.key = i;
      btn.innerHTML =
        "<span>" + iv.name + "</span>" +
        "<small>" + iv.semis + " demi-ton" + (iv.semis > 1 ? "s" : "") + "</small>";
      btn.addEventListener("click", () => ivNameAnswer(i));
      els.ivNameAnswers.appendChild(btn);
    });
  }

  function newIvName() {
    ivState = {
      root: NOTES[Math.floor(Math.random() * NOTES.length)],
      interval: INTERVALS[Math.floor(Math.random() * INTERVALS.length)],
      token: ivState.token + 1,
    };
    const t = computeTarget(ivState.root, ivState.interval);
    els.ivNameFrom.textContent = noteName(ivState.root);
    els.ivNameTo.textContent = intervalNoteLabel(t.letter, t.alter);
    els.ivNameFeedback.textContent = "";
    els.ivNameFeedback.className = "feedback";
  }

  function ivNameAnswer(index) {
    if (ivSub !== "name") return;
    const token = ivState.token;
    const isCorrect = INTERVALS[index] === ivState.interval;
    bumpStats(isCorrect);
    if (isCorrect) {
      els.ivNameFeedback.textContent = "✅ Exact ! " + ivState.interval.name + " = " + ivState.interval.semis + " demi-ton" + (ivState.interval.semis > 1 ? "s" : "");
      els.ivNameFeedback.className = "feedback correct";
      setTimeout(() => {
        if (ivSub === "name" && ivState.token === token) newIvName();
      }, 1300);
    } else {
      els.ivNameFeedback.textContent = "❌ Ce n'est pas " + INTERVALS[index].name.toLowerCase() + "… réessaie !";
      els.ivNameFeedback.className = "feedback wrong";
    }
  }

  function buildIvBuildAnswers() {
    els.ivBuildAnswers.innerHTML = "";
    NOTES.forEach((note) => {
      const btn = document.createElement("button");
      btn.className = "answer-btn";
      btn.dataset.key = NOTES.indexOf(note);
      btn.innerHTML =
        "<span>" + noteName(note) + "</span>" +
        "<small>" + (els.namingMode.value === "letters" ? note.solfege : note.letter) + "</small>";
      btn.addEventListener("click", () => ivBuildAnswer(note));
      els.ivBuildAnswers.appendChild(btn);
    });
  }

  function newIvBuild() {
    ivState = {
      root: NOTES[Math.floor(Math.random() * NOTES.length)],
      interval: INTERVALS[Math.floor(Math.random() * INTERVALS.length)],
      token: ivState.token + 1,
    };
    els.ivBuildInterval.textContent = ivState.interval.name.toLowerCase();
    els.ivBuildRoot.textContent = noteName(ivState.root);
    els.ivBuildFeedback.textContent = "";
    els.ivBuildFeedback.className = "feedback";
  }

  function ivBuildAnswer(note) {
    if (ivSub !== "build") return;
    const token = ivState.token;
    const t = computeTarget(ivState.root, ivState.interval);
    const isCorrect = pitchClassOf(t.letter, t.alter) === pitchClassOf(note.letter, note.sharp ? 1 : 0);
    bumpStats(isCorrect);
    const expected = intervalNoteLabel(t.letter, t.alter);
    if (isCorrect) {
      const clicked = noteName(note);
      els.ivBuildFeedback.textContent =
        "✅ Exact ! " + expected + (clicked !== expected ? " (" + clicked + ")" : "");
      els.ivBuildFeedback.className = "feedback correct";
      setTimeout(() => {
        if (ivSub === "build" && ivState.token === token) newIvBuild();
      }, 1400);
    } else {
      els.ivBuildFeedback.textContent = "❌ Ce n'est pas " + noteName(note) + "… réessaie !";
      els.ivBuildFeedback.className = "feedback wrong";
    }
  }

  function buildIvEarAnswers() {
    els.ivEarAnswers.innerHTML = "";
    INTERVALS.forEach((iv, i) => {
      const btn = document.createElement("button");
      btn.className = "answer-btn";
      btn.dataset.key = i;
      btn.innerHTML =
        "<span>" + iv.name + "</span>" +
        "<small>" + iv.semis + " demi-ton" + (iv.semis > 1 ? "s" : "") + "</small>";
      btn.addEventListener("click", () => ivEarAnswer(i));
      els.ivEarAnswers.appendChild(btn);
    });
  }

  function newIvEar(autoplay) {
    ivState = {
      root: NOTES[Math.floor(Math.random() * NOTES.length)],
      interval: INTERVALS[Math.floor(Math.random() * INTERVALS.length)],
      token: ivState.token + 1,
    };
    els.ivEarRoot.textContent = noteName(ivState.root);
    els.ivEarFeedback.textContent = "";
    els.ivEarFeedback.className = "feedback";
    if (autoplay !== false) {
      const token = ivState.token;
      setTimeout(() => {
        if (ivSub === "ear" && ivState.token === token) playCurrentInterval();
      }, 350);
    }
  }

  function playCurrentInterval() {
    playInterval(rootMidi(ivState.root), targetMidiOf(ivState.root, ivState.interval));
  }

  function ivEarAnswer(index) {
    if (ivSub !== "ear") return;
    const token = ivState.token;
    const isCorrect = INTERVALS[index] === ivState.interval;
    bumpStats(isCorrect);
    if (isCorrect) {
      els.ivEarFeedback.textContent = "✅ Exact ! C'était " + ivState.interval.name.toLowerCase() + " (" + ivState.interval.semis + " demi-ton" + (ivState.interval.semis > 1 ? "s" : "") + ")";
      els.ivEarFeedback.className = "feedback correct";
      setTimeout(() => {
        if (ivSub === "ear" && ivState.token === token) newIvEar();
      }, 1400);
    } else {
      els.ivEarFeedback.textContent = "❌ Ce n'est pas " + INTERVALS[index].name.toLowerCase() + "… réécoute !";
      els.ivEarFeedback.className = "feedback wrong";
    }
  }

  function setIvSub(sub) {
    ivSub = sub;
    ["learn", "name", "build", "ear", "semitones"].forEach((s) => {
      document.getElementById("iv-" + s).classList.toggle("hidden", s !== sub);
    });
    els.ivSubtabs.forEach((t) =>
      t.classList.toggle("active", t.dataset.ivMode === sub)
    );
    if (sub === "learn") renderIvTable();
    else if (sub === "name") newIvName();
    else if (sub === "build") newIvBuild();
    else if (sub === "ear") newIvEar();
    else newIvSemis();
  }

  /* ---------- intervals: semitone-count game ---------- */

  function buildSemisAnswers(qtype) {
    els.ivSemisAnswers.innerHTML = "";
    if (qtype === "toCount") {
      for (let n = 1; n <= 12; n++) {
        const btn = document.createElement("button");
        btn.className = "answer-btn";
        btn.dataset.key = n;
        btn.innerHTML =
          "<span>" + n + "</span>" +
          "<small>" + (n === 1 ? "demi-ton" : "demi-tons") + "</small>";
        btn.addEventListener("click", () => ivSemisAnswer(n));
        els.ivSemisAnswers.appendChild(btn);
      }
    } else {
      INTERVALS.forEach((iv, i) => {
        const btn = document.createElement("button");
        btn.className = "answer-btn";
        btn.dataset.key = i;
        btn.innerHTML =
          "<span>" + iv.name + "</span>" +
          "<small>" + iv.degree + "ᵉ degré</small>";
        btn.addEventListener("click", () => ivSemisAnswer(iv));
        els.ivSemisAnswers.appendChild(btn);
      });
    }
  }

  function newIvSemis() {
    const qtype = Math.random() < 0.5 ? "toCount" : "toName";
    const interval = INTERVALS[Math.floor(Math.random() * INTERVALS.length)];
    ivState = { ...ivState, qtype, interval, token: ivState.token + 1 };
    buildSemisAnswers(qtype);
    if (qtype === "toCount") {
      els.ivSemisQuestion.innerHTML =
        'Combien de demi-tons dans <span class="staff-target">' +
        interval.name + "</span> ?";
    } else {
      els.ivSemisQuestion.innerHTML =
        '<span class="staff-target">' + interval.semis + " demi-ton" +
        (interval.semis > 1 ? "s" : "") +
        '</span> — quel intervalle ?';
    }
    els.ivSemisFeedback.textContent = "";
    els.ivSemisFeedback.className = "feedback";
  }

  function ivSemisAnswer(choice) {
    if (ivSub !== "semitones") return;
    const token = ivState.token;
    const interval = ivState.interval;
    const isCorrect =
      ivState.qtype === "toCount"
        ? choice === interval.semis
        : choice.semis === interval.semis;
    bumpStats(isCorrect);
    const assoc =
      interval.name + " = " + interval.semis + " demi-ton" +
      (interval.semis > 1 ? "s" : "") + " (" + tonesLabel(interval.semis) + ")";
    if (isCorrect) {
      els.ivSemisFeedback.textContent = "✅ " + assoc;
      els.ivSemisFeedback.className = "feedback correct";
      setTimeout(() => {
        if (ivSub === "semitones" && ivState.token === token) newIvSemis();
      }, 1400);
    } else {
      els.ivSemisFeedback.textContent = "❌ Non… réessaie !";
      els.ivSemisFeedback.className = "feedback wrong";
    }
  }

  /* ---------- wiring ---------- */

  els.tabs.forEach((tab) =>
    tab.addEventListener("click", () => setMode(tab.dataset.mode))
  );

  els.subtabs.forEach((tab) =>
    tab.addEventListener("click", () => setStaffSub(tab.dataset.staffMode))
  );

  els.newMelodyBtn.addEventListener("click", newMelody);

  els.ivSubtabs.forEach((tab) =>
    tab.addEventListener("click", () => setIvSub(tab.dataset.ivMode))
  );

  els.ivRootSelect.addEventListener("change", renderIvTable);

  els.ivEarPlay.addEventListener("click", playCurrentInterval);
  els.ivEarReplay.addEventListener("click", playCurrentInterval);

  els.playBtn.addEventListener("click", () => {
    if (audioState.answered) newRound();
    else if (els.silent.checked) flashCurrentNote();
    else playNote(audioState.current.midi);
  });

  els.replayBtn.addEventListener("click", () => {
    if (!audioState.current) return;
    if (els.silent.checked) flashCurrentNote();
    else playNote(audioState.current.midi);
  });

  els.silent.addEventListener("change", () => {
    els.flashNote.classList.add("hidden");
    els.playLabel.textContent = els.silent.checked ? "👁 Revoir la note" : "Écouter la note";
  });

  els.resetBtn.addEventListener("click", () => {
    store[mode] = { ...FRESH_STATS };
    saveStore();
    updateStats();
  });

  els.namingMode.addEventListener("change", () => {
    renderAnswers();
    buildMelodyAnswers();
    buildIvRootSelect();
    buildIvBuildAnswers();
    if (staffState.target) els.staffTarget.textContent = staffLabel(staffState.target);
    if (ivSub === "learn") renderIvTable();
    if (ivSub === "name") {
      const t = computeTarget(ivState.root, ivState.interval);
      els.ivNameFrom.textContent = noteName(ivState.root);
      els.ivNameTo.textContent = intervalNoteLabel(t.letter, t.alter);
    }
    if (ivSub === "build") {
      els.ivBuildRoot.textContent = noteName(ivState.root);
    }
    if (ivSub === "ear") {
      els.ivEarRoot.textContent = noteName(ivState.root);
    }
  });

  els.chromatic.addEventListener("change", renderAnswers);

  document.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (mode === "audio") {
      if (e.code === "Space") {
        e.preventDefault();
        els.playBtn.click();
        return;
      }
      if (e.key.toLowerCase() === "r") {
        els.replayBtn.click();
        return;
      }
    }
    const num = parseInt(e.key, 10);
    if (!isNaN(num)) {
      const index = (num + 9) % 10;
      if (mode === "audio") {
        const pool = NOTES.filter((n) => els.chromatic.checked || !n.sharp);
        const btn = els.answers.querySelectorAll(".answer-btn")[index];
        if (btn && num >= 1 && num <= Math.min(9, pool.length)) btn.click();
      } else if (mode === "staff" && staffSub === "melody" && num >= 1 && num <= 9) {
        const btn = els.melodyAnswers.querySelectorAll(".answer-btn")[index];
        if (btn) btn.click();
      }
    }
  });

  buildStaff();
  buildMelodyStaff();
  buildMelodyAnswers();
  renderAnswers();
  buildIvRootSelect();
  buildIvNameAnswers();
  buildIvBuildAnswers();
  buildIvEarAnswers();
  updateStats();
})();
