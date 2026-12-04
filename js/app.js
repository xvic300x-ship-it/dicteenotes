(() => {
  "use strict";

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

  const STORAGE_KEY = "dicteenotes-stats";

  const els = {
    namingMode: document.getElementById("naming-mode"),
    octave: document.getElementById("octave"),
    chromatic: document.getElementById("chromatic"),
    playBtn: document.getElementById("play-btn"),
    playIcon: document.getElementById("play-icon"),
    playLabel: document.getElementById("play-label"),
    replayBtn: document.getElementById("replay-btn"),
    feedback: document.getElementById("feedback"),
    answers: document.getElementById("answers"),
    score: document.getElementById("stat-score"),
    streak: document.getElementById("stat-streak"),
    best: document.getElementById("stat-best"),
    accuracy: document.getElementById("stat-accuracy"),
    resetBtn: document.getElementById("reset-btn"),
  };

  let audioCtx = null;
  const bufferCache = new Map();

  let current = null;
  let answered = true;
  let stats = { score: 0, streak: 0, best: 0, correct: 0, total: 0 };

  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) stats = { ...stats, ...JSON.parse(raw) };
    } catch (_) {
      /* storage unavailable: keep in-memory stats */
    }
  }

  function saveStats() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch (_) {
      /* ignore */
    }
  }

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
    const duration = 1.6;
    const n = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, n, sampleRate);
    const data = buffer.getChannelData(0);

    const period = sampleRate / freq;
    const ringLen = Math.floor(period);
    const ring = new Float32Array(ringLen);
    for (let i = 0; i < ringLen; i++) ring[i] = Math.random() * 2 - 1;

    let idx = 0;
    const decay = 0.996;
    for (let i = 0; i < n; i++) {
      const next = (idx + 1) % ringLen;
      ring[idx] = decay * 0.5 * (ring[idx] + ring[next]);
      data[i] = ring[idx];
      idx = next;
    }

    bufferCache.set(key, buffer);
    return buffer;
  }

  function playNote(midi) {
    const ctx = getAudioCtx();
    const freq = midiToFreq(midi);
    const source = ctx.createBufferSource();
    source.buffer = pluckBuffer(ctx, freq);

    const gain = ctx.createGain();
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);

    source.connect(gain).connect(ctx.destination);
    source.start(t);
    source.stop(t + 1.6);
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
    const note = pool[Math.floor(Math.random() * pool.length)];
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
  }

  function refreshButtons() {
    document.querySelectorAll(".answer-btn").forEach((btn) => {
      btn.disabled = answered;
      btn.classList.remove("correct", "wrong");
      if (current && Number(btn.dataset.key) === NOTES.indexOf(current.note)) {
        if (answered) btn.classList.add("correct");
      }
    });
  }

  function newRound() {
    current = randomNote();
    answered = false;
    els.feedback.textContent = "";
    els.feedback.className = "feedback";
    els.playLabel.textContent = "Écouter la note";
    refreshButtons();
    playNote(current.midi);
  }

  function answer(note) {
    if (answered || !current) return;
    answered = true;
    stats.total += 1;

    const buttons = [...document.querySelectorAll(".answer-btn")];
    const clicked = buttons.find(
      (b) => Number(b.dataset.key) === NOTES.indexOf(note)
    );
    const target = buttons.find(
      (b) => Number(b.dataset.key) === NOTES.indexOf(current.note)
    );

    if (note.letter === current.note.letter && note.sharp === current.note.sharp) {
      stats.score += 1;
      stats.streak += 1;
      stats.best = Math.max(stats.best, stats.streak);
      stats.correct += 1;
      els.feedback.textContent = "✅ Bravo ! C'était bien " + noteLabel(current.note);
      els.feedback.className = "feedback correct";
      if (target) target.classList.add("correct");
    } else {
      stats.streak = 0;
      els.feedback.textContent =
        "❌ Raté… c'était " + noteLabel(current.note) + " (tu as répondu " + noteLabel(note) + ")";
      els.feedback.className = "feedback wrong";
      if (clicked) clicked.classList.add("wrong");
      if (target) target.classList.add("correct");
    }

    saveStats();
    updateStats();
    els.playLabel.textContent = "Note suivante";
    refreshButtons();

    setTimeout(() => {
      if (answered) newRound();
    }, 1600);
  }

  function updateStats() {
    els.score.textContent = stats.score;
    els.streak.textContent = stats.streak;
    els.best.textContent = stats.best;
    els.accuracy.textContent =
      stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) + "%" : "—";
  }

  els.playBtn.addEventListener("click", () => {
    if (answered) newRound();
    else playNote(current.midi);
  });

  els.replayBtn.addEventListener("click", () => {
    if (current) playNote(current.midi);
  });

  els.resetBtn.addEventListener("click", () => {
    stats = { score: 0, streak: 0, best: 0, correct: 0, total: 0 };
    saveStats();
    updateStats();
  });

  els.namingMode.addEventListener("change", renderAnswers);
  els.chromatic.addEventListener("change", renderAnswers);

  document.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    if (e.code === "Space") {
      e.preventDefault();
      els.playBtn.click();
      return;
    }
    if (e.key.toLowerCase() === "r") {
      els.replayBtn.click();
      return;
    }
    const num = parseInt(e.key, 10);
    if (!isNaN(num)) {
      const pool = NOTES.filter((n) => els.chromatic.checked || !n.sharp);
      const btn = document.querySelectorAll(".answer-btn")[(num + 9) % 10];
      if (btn && num >= 1 && num <= Math.min(9, pool.length)) btn.click();
    }
  });

  loadStats();
  renderAnswers();
  updateStats();
})();
