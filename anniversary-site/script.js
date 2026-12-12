/**
 * Puchku & Deva - Handwritten Diary
 * Interactive, organic, deeply personal
 * No libraries - pure vanilla JS with soul
 */

(function() {
  "use strict";

  // ========================================
  // State & Configuration
  // ========================================
  const state = {
    data: null,
    currentPage: 1,
    totalPages: 9,
    
    // Puzzle
    puzzle: {
      pieces: [],
      placed: 0,
      total: 20,
      pieceSize: 0,
      cols: 5,
      rows: 4,
      canvas: null,
      ctx: null,
      img: null,
      dragPiece: null,
      dragOffset: { x: 0, y: 0 },
      boardRect: null
    },
    
    // Scratch cards
    scratch: {
      cards: [],
      canvases: []
    },
    
    // Constellation
    constellation: {
      canvas: null,
      ctx: null,
      stars: [],
      connections: [],
      selectedStar: null,
      hoveredStar: null,
      heartFormed: false
    },
    
    // Polaroids
    polaroids: {
      currentIndex: 0,
      viewerOpen: false
    },
    
    // Gift boxes
    gifts: {
      opened: new Set()
    },
    
    // Letters typewriter
    letters: {
      typing: false,
      queues: []
    },
    
    // Music
    music: {
      playing: false,
      audio: null,
      heartbeatCtx: null,
      heartbeatCanvas: null,
      animationId: null,
      analyser: null,
      dataArray: null
    },
    
    // Wishes
    wishes: [],
    
    // Cursor
    cursor: {
      x: 0, y: 0,
      trail: [],
      pen: null,
      burst: null,
      splashes: null
    },
    
    // Countdown
    countdown: {
      interval: null,
      targetDate: "2026-12-13T00:00:00"
    }
  };

  const CONFIG = {
    anniversaryDate: "2023-12-13",
    storageKey: "puchku_deva_wishes",
    puzzleCols: 5,
    puzzleRows: 4
  };

  // ========================================
  // Utility Functions
  // ========================================
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  
  function createEl(html) {
    const t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }
  
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
  
  function lerp(a, b, t) { return a + (b - a) * t; }
  
  function random(min, max) { return Math.random() * (max - min) + min; }
  
  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString("hi-IN", { day: "numeric", month: "short", year: "numeric" });
  }
  
  function getInitials(name) {
    return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2);
  }
  
  function showToast(msg, type = "success") {
    const container = $("#toastContainer");
    if (!container) return;
    
    const toast = createEl(`<div class="toast ${type}">${msg}</div>`);
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 400);
    }, 3500);
  }
  
  function debounce(fn, ms) {
    let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  }

  // ========================================
  // Data Loading
  // ========================================
  async function loadData() {
    try {
      const res = await fetch("data.json");
      if (!res.ok) throw new Error("Failed");
      state.data = await res.json();
      return state.data;
    } catch (e) {
      console.error("Data load error:", e);
      showToast("Diary load nahi hui... 😔", "error");
      return null;
    }
  }

  // ========================================
  // Custom Cursor - Fountain Pen
  // ========================================
  function initCursor() {
    if (window.matchMedia("(hover: none), (pointer: coarse)").matches) return;
    
    state.cursor.pen = $(".cursor-pen");
    state.cursor.burst = $("#clickBurst");
    state.cursor.splashes = $("#inkSplashes");
    
    document.addEventListener("mousemove", e => {
      state.cursor.x = e.clientX;
      state.cursor.y = e.clientY;
      
      if (state.cursor.pen) {
        state.cursor.pen.style.transform = `translate(-50%, -50%) rotate(-25deg)`;
        state.cursor.pen.style.left = e.clientX + "px";
        state.cursor.pen.style.top = e.clientY + "px";
      }
      
      // Ink trail
      if (Math.random() < 0.15) createInkTrail(e.clientX, e.clientY);
    });
    
    document.addEventListener("click", e => {
      if (state.cursor.burst) {
        state.cursor.burst.style.left = e.clientX + "px";
        state.cursor.burst.style.top = e.clientY + "px";
        state.cursor.burst.style.animation = "none";
        void state.cursor.burst.offsetWidth;
        state.cursor.burst.style.animation = "";
      }
      createInkSplash(e.clientX, e.clientY);
    });
    
    // Create initial ink splashes
    for (let i = 0; i < 8; i++) {
      setTimeout(() => createInkSplash(random(50, window.innerWidth - 50), random(50, window.innerHeight - 50)), i * 300);
    }
  }
  
  function createInkTrail(x, y) {
    if (!state.cursor.pen) return;
    const trail = document.createElement("div");
    trail.className = "ink-trail";
    trail.style.left = x + "px";
    trail.style.top = y + "px";
    trail.style.opacity = random(0.15, 0.35);
    trail.style.width = trail.style.height = random(4, 10) + "px";
    state.cursor.pen.appendChild(trail);
    setTimeout(() => trail.remove(), 800);
  }
  
  function createInkSplash(x, y) {
    if (!state.cursor.splashes) return;
    const splash = document.createElement("div");
    splash.className = "ink-splash";
    splash.style.left = (x + random(-30, 30)) + "px";
    splash.style.top = (y + random(-30, 30)) + "px";
    splash.style.width = splash.style.height = random(15, 40) + "px";
    splash.style.opacity = random(0.08, 0.2);
    state.cursor.splashes.appendChild(splash);
    setTimeout(() => splash.remove(), 3000);
  }

  // ========================================
   // Music Player with Heartbeat Visualizer
   // ========================================
  function initMusic() {
    const toggle = $("#musicToggle");
    const audio = $("#audioPlayer");
    const progressBar = $(".progress-bar");
    const canvas = $("#heartbeatCanvas");
    const titleEl = $("#musicTitle");
    const artistEl = $("#musicArtist");
    
    if (!state.data?.music) return;
    
    state.music.audio = audio;
    state.music.heartbeatCanvas = canvas;
    state.music.heartbeatCtx = canvas?.getContext("2d");
    
    audio.src = state.data.music.file;
    titleEl.textContent = state.data.music.title;
    artistEl.textContent = state.data.music.artist;
    
    // Audio context for visualizer
    try {
      const actx = new (window.AudioContext || window.webkitAudioContext)();
      state.music.analyser = actx.createAnalyser();
      state.music.analyser.fftSize = 256;
      state.music.dataArray = new Uint8Array(state.music.analyser.frequencyBinCount);
      const source = actx.createMediaElementSource(audio);
      source.connect(state.music.analyser);
      state.music.analyser.connect(actx.destination);
    } catch (e) {
      console.log("Audio context not available");
    }
    
    // Resize canvas
    function resizeHeartbeat() {
      if (!canvas) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = rect.width * devicePixelRatio;
      canvas.height = 36 * devicePixelRatio;
      canvas.style.width = rect.width + "px";
      canvas.style.height = "36px";
      if (state.music.heartbeatCtx) {
        state.music.heartbeatCtx.scale(devicePixelRatio, devicePixelRatio);
      }
    }
    resizeHeartbeat();
    window.addEventListener("resize", debounce(resizeHeartbeat, 100));
    
    // Play/Pause
    let hasInteracted = false;
    function tryAutoplay() {
      if (hasInteracted) return;
      hasInteracted = true;
      playMusic();
      document.removeEventListener("click", tryAutoplay);
      document.removeEventListener("touchstart", tryAutoplay);
    }
    document.addEventListener("click", tryAutoplay, { once: true, passive: true });
    document.addEventListener("touchstart", tryAutoplay, { once: true, passive: true });
    
    toggle.addEventListener("click", toggleMusic);
    
    audio.addEventListener("timeupdate", () => updateProgress(audio));
    audio.addEventListener("ended", () => { state.music.playing = false; updateMusicUI(); });
    audio.addEventListener("error", () => showToast("Gaana load nahi hua. assets/music/song.mp3 daalo 🎵", "error"));
    
    // Progress bar click
    $(".music-progress")?.addEventListener("click", e => {
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = clamp((e.clientX - rect.left) / rect.width, 0, 1);
      audio.currentTime = pct * audio.duration;
    });
    
    // Keyboard
    $(".music-progress")?.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
      else if (e.key === "ArrowLeft") audio.currentTime = Math.max(audio.currentTime - 5, 0);
      else if (e.key === " ") { e.preventDefault(); toggleMusic(); }
    });
    
    // Start heartbeat animation
    animateHeartbeat();
  }
  
  function toggleMusic() {
    state.music.playing ? pauseMusic() : playMusic();
  }
  
  function playMusic() {
    state.music.audio.play().then(() => {
      state.music.playing = true;
      updateMusicUI();
      // Resume audio context if suspended
      if (state.music.analyser?.context?.state === "suspended") {
        state.music.analyser.context.resume();
      }
    }).catch(() => {});
  }
  
  function pauseMusic() {
    state.music.audio.pause();
    state.music.playing = false;
    updateMusicUI();
  }
  
  function updateMusicUI() {
    const toggle = $("#musicToggle");
    toggle.classList.toggle("playing", state.music.playing);
    toggle.setAttribute("aria-pressed", state.music.playing);
    toggle.setAttribute("aria-label", state.music.playing ? "Pause music" : "Play music");
  }
  
  function updateProgress(audio) {
    if (!audio.duration) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    $(".progress-bar").style.setProperty("--progress", pct + "%");
  }
  
  function animateHeartbeat() {
    const ctx = state.music.heartbeatCtx;
    const canvas = state.music.heartbeatCanvas;
    if (!ctx || !canvas) return;
    
    const w = canvas.width / devicePixelRatio;
    const h = 36;
    
    ctx.clearRect(0, 0, w, h);
    
    if (state.music.playing && state.music.analyser && state.music.dataArray) {
      state.music.analyser.getByteFrequencyData(state.music.dataArray);
      
      // Draw frequency bars as heartbeat line
      const barWidth = w / state.music.dataArray.length * 1.5;
      let x = 0;
      
      ctx.strokeStyle = "#d47a9c";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      
      let prevY = h / 2;
      for (let i = 0; i < state.music.dataArray.length; i += 2) {
        const val = state.music.dataArray[i] / 255;
        const y = h / 2 - val * (h / 2 - 4) * 0.8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        x += barWidth;
        prevY = y;
      }
      ctx.stroke();
      
      // Draw glow
      ctx.shadowColor = "#d47a9c";
      ctx.shadowBlur = 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else {
      // Idle heartbeat
      const time = Date.now() / 1000;
      ctx.strokeStyle = "rgba(212, 122, 156, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let x = 0; x < w; x += 4) {
        const y = h / 2 + Math.sin(x * 0.05 + time * 3) * 3 * Math.exp(-x / w * 2);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    
    state.music.animationId = requestAnimationFrame(animateHeartbeat);
  }

  // ========================================
  // Render All Pages
  // ========================================
  function renderAll(data) {
    renderCover(data);
    renderPuzzle(data);
    renderScratchCards(data);
    renderConstellation(data);
    renderPolaroids(data);
    renderGiftBoxes(data);
    renderLetters(data);
    loadWishes();
    renderWishes();
    renderFinal(data);
    renderInsideJokes(data);
    renderPageNav();
    startCountdown();
  }
  
  // --- Cover Page ---
  function renderCover(data) {
    const { couple, hero } = data;
    $("#coverPhoto").src = hero.photo;
    $("#coverPhoto").alt = `${couple.names[0]} & ${couple.names[1]} wedding`;
    $("#coverTitle").innerHTML = `${couple.nicknames[0]} <span>&</span> ${couple.nicknames[1]}`;
    $("#coverSubtitle").textContent = hero.tagline;
    $("#coverNote").textContent = hero.handwrittenNote;
    
    // Turn page button
    $("#turnPageBtn").addEventListener("click", () => goToPage(2));
  }
  
  // --- Puzzle Page ---
  function renderPuzzle(data) {
    $("#puzzleTitle").textContent = "Hamari Pehli Photo — Puzzle";
    $("#puzzleSubtitle").textContent = "Jodo... phir padho jo dil kehta hai";
    
    const canvas = $("#puzzleCanvas");
    const piecesContainer = $("#puzzlePieces");
    const board = $("#puzzleBoard");
    
    state.puzzle.canvas = canvas;
    state.puzzle.ctx = canvas.getContext("2d");
    
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      state.puzzle.img = img;
      setupPuzzle();
    };
    img.src = data.timeline[0].photo; // Wedding photo
    
    function setupPuzzle() {
      const container = $(".puzzle-container");
      const maxW = Math.min(500, container.clientWidth);
      const aspect = img.width / img.height;
      const h = maxW / aspect;
      
      canvas.width = maxW * devicePixelRatio;
      canvas.height = h * devicePixelRatio;
      canvas.style.width = maxW + "px";
      canvas.style.height = h + "px";
      
      state.puzzle.ctx.scale(devicePixelRatio, devicePixelRatio);
      
      state.puzzle.cols = CONFIG.puzzleCols;
      state.puzzle.rows = CONFIG.puzzleRows;
      state.puzzle.total = state.puzzle.cols * state.puzzle.rows;
      state.puzzle.pieceSize = maxW / state.puzzle.cols;
      state.puzzle.placed = 0;
      
      // Draw full image on canvas as reference
      state.puzzle.ctx.drawImage(img, 0, 0, maxW, h);
      
      // Create pieces
      createPuzzlePieces(maxW, h);
      updatePuzzleProgress();
    }
    
    function createPuzzlePieces(w, h) {
      const pieceW = w / state.puzzle.cols;
      const pieceH = h / state.puzzle.rows;
      piecesContainer.innerHTML = "";
      
      // Create array of positions and shuffle
      const positions = [];
      for (let r = 0; r < state.puzzle.rows; r++) {
        for (let c = 0; c < state.puzzle.cols; c++) {
          positions.push({ row: r, col: c });
        }
      }
      shuffleArray(positions);
      
      positions.forEach((pos, i) => {
        const piece = document.createElement("div");
        piece.className = "puzzle-piece";
        piece.dataset.index = i;
        piece.dataset.targetRow = pos.row;
        piece.dataset.targetCol = pos.col;
        piece.style.width = pieceW + "px";
        piece.style.height = pieceH + "px";
        piece.style.backgroundImage = `url(${img.src})`;
        piece.style.backgroundSize = `${w}px ${h}px`;
        piece.style.backgroundPosition = `-${pos.col * pieceW}px -${pos.row * pieceH}px`;
        piece.style.transform = `rotate(${random(-15, 15)}deg) translate(${random(-50, 50)}px, ${random(-30, 30)}px)`;
        
        // Make draggable
        piece.addEventListener("mousedown", onPieceMouseDown);
        piece.addEventListener("touchstart", onPieceTouchStart, { passive: false });
        
        // Double click to rotate
        piece.addEventListener("dblclick", () => rotatePiece(piece));
        
        piecesContainer.appendChild(piece);
        state.puzzle.pieces.push({ el: piece, ...pos, rotation: random(-15, 15) });
      });
      
      // Board drop zone
      board.addEventListener("dragover", e => e.preventDefault());
      board.addEventListener("drop", onBoardDrop);
    }
    
    function onPieceMouseDown(e) {
      if (e.target.classList.contains("placed")) return;
      e.preventDefault();
      startDrag(e.target, e.clientX, e.clientY);
    }
    
    function onPieceTouchStart(e) {
      if (e.target.classList.contains("placed")) return;
      e.preventDefault();
      const touch = e.touches[0];
      startDrag(e.target, touch.clientX, touch.clientY);
    }
    
    function startDrag(piece, clientX, clientY) {
      const rect = piece.getBoundingClientRect();
      state.puzzle.dragPiece = piece;
      state.puzzle.dragOffset = { x: clientX - rect.left, y: clientY - rect.top };
      piece.classList.add("dragging");
      piece.style.zIndex = 1000;
      
      document.addEventListener("mousemove", onDragMove);
      document.addEventListener("mouseup", onDragEnd);
      document.addEventListener("touchmove", onDragMoveTouch, { passive: false });
      document.addEventListener("touchend", onDragEnd);
    }
    
    function onDragMove(e) {
      if (!state.puzzle.dragPiece) return;
      e.preventDefault();
      moveDragPiece(e.clientX, e.clientY);
    }
    
    function onDragMoveTouch(e) {
      if (!state.puzzle.dragPiece) return;
      e.preventDefault();
      moveDragPiece(e.touches[0].clientX, e.touches[0].clientY);
    }
    
    function moveDragPiece(clientX, clientY) {
      const piece = state.puzzle.dragPiece;
      const containerRect = $(".puzzle-container").getBoundingClientRect();
      const x = clientX - containerRect.left - state.puzzle.dragOffset.x;
      const y = clientY - containerRect.top - state.puzzle.dragOffset.y;
      piece.style.transform = `translate(${x}px, ${y}px) rotate(${piece.dataset.rotation || 0}deg) scale(1.05)`;
    }
    
    function onDragEnd() {
      if (!state.puzzle.dragPiece) return;
      const piece = state.puzzle.dragPiece;
      piece.classList.remove("dragging");
      checkPiecePlacement(piece);
      document.removeEventListener("mousemove", onDragMove);
      document.removeEventListener("mouseup", onDragEnd);
      document.removeEventListener("touchmove", onDragMoveTouch);
      document.removeEventListener("touchend", onDragEnd);
      state.puzzle.dragPiece = null;
    }
    
    function onBoardDrop(e) {
      e.preventDefault();
      // Handled by drag end
    }
    
    function checkPiecePlacement(piece) {
      const index = parseInt(piece.dataset.index);
      const targetRow = parseInt(piece.dataset.targetRow);
      const targetCol = parseInt(piece.dataset.targetCol);
      const pieceW = state.puzzle.pieceSize;
      const pieceH = pieceW;
      
      const containerRect = $(".puzzle-container").getBoundingClientRect();
      const boardRect = $("#puzzleBoard").getBoundingClientRect();
      const pieceRect = piece.getBoundingClientRect();
      
      // Calculate where piece center is relative to board
      const centerX = pieceRect.left + pieceRect.width / 2 - boardRect.left;
      const centerY = pieceRect.top + pieceRect.height / 2 - boardRect.top;
      
      const col = Math.floor(centerX / pieceW);
      const row = Math.floor(centerY / pieceH);
      
      // Snap tolerance
      const tolerance = pieceW * 0.4;
      const targetX = targetCol * pieceW;
      const targetY = targetRow * pieceH;
      const actualX = col * pieceW;
      const actualY = row * pieceH;
      
      if (row === targetRow && col === targetCol && 
          Math.abs(centerX - targetX - pieceW/2) < tolerance &&
          Math.abs(centerY - targetY - pieceH/2) < tolerance) {
        // Correct placement!
        placePiece(piece, targetRow, targetCol);
      } else {
        // Return to pieces area
        returnPieceToTray(piece);
      }
    }
    
    function placePiece(piece, row, col) {
      piece.classList.add("placed");
      piece.style.position = "absolute";
      piece.style.left = (col * state.puzzle.pieceSize) + "px";
      piece.style.top = (row * state.puzzle.pieceSize) + "px";
      piece.style.transform = "rotate(0deg) scale(1)";
      piece.style.pointerEvents = "none";
      piece.style.zIndex = 10;
      $("#puzzleBoard").appendChild(piece);
      
      state.puzzle.placed++;
      updatePuzzleProgress();
      
      // Check completion
      if (state.puzzle.placed >= state.puzzle.total) {
        setTimeout(() => showSecretMessage(data.secretMessages.puzzleComplete), 500);
      }
    }
    
    function returnPieceToTray(piece) {
      piece.style.transform = `rotate(${random(-15, 15)}deg) translate(${random(-50, 50)}px, ${random(-30, 30)}px)`;
      piece.style.position = "relative";
      piece.style.left = "0";
      piece.style.top = "0";
      $("#puzzlePieces").appendChild(piece);
    }
    
    function rotatePiece(piece) {
      if (piece.classList.contains("placed")) return;
      const current = parseInt(piece.dataset.rotation || 0);
      const newRot = (current + 90) % 360;
      piece.dataset.rotation = newRot;
      piece.style.transform = piece.style.transform.replace(/rotate\([^)]*\)/, `rotate(${newRot}deg)`);
    }
    
    function updatePuzzleProgress() {
      const pct = (state.puzzle.placed / state.puzzle.total) * 100;
      $("#puzzleProgressFill").style.setProperty("--progress", pct + "%");
      $("#puzzleProgressText").textContent = `${state.puzzle.placed} / ${state.puzzle.total} pieces`;
    }
    
    function showSecretMessage(msg) {
      const secretEl = $("#secretMessage");
      const textEl = $("#secretMessageText");
      textEl.textContent = msg;
      secretEl.hidden = false;
      // Typewriter effect
      typewriter(textEl, msg);
    }
    
    $("#continueFromPuzzle").addEventListener("click", () => {
      $("#secretMessage").hidden = true;
      goToPage(3);
    });
  }
  
  // --- Scratch Cards ---
  function renderScratchCards(data) {
    const grid = $("#scratchGrid");
    const messages = [
      { icon: "💍", title: "Shaadi ke Din", message: data.secretMessages.scratch1 },
      { icon: "☕", title: "Pehli Coffee Date", message: data.secretMessages.scratch2 },
      { icon: "🌅", title: "Aaj Bhi", message: data.secretMessages.scratch3 }
    ];
    
    grid.innerHTML = messages.map((m, i) => `
      <article class="scratch-card" data-index="${i}" role="img" aria-label="${m.title} - scratch to reveal">
        <canvas class="scratch-canvas" width="300" height="400" aria-hidden="true"></canvas>
        <div class="scratch-content">
          <span class="scratch-icon">${m.icon}</span>
          <h3 class="scratch-title">${m.title}</h3>
          <p class="scratch-message">${m.message}</p>
        </div>
        <div class="scratch-overlay"></div>
        <span class="scratch-hint">Ghis ke dekho →</span>
      </article>
    `).join("");
    
    // Init scratch canvases
    $$(".scratch-card").forEach((card, i) => {
      const canvas = card.querySelector(".scratch-canvas");
      const ctx = canvas.getContext("2d");
      const overlay = card.querySelector(".scratch-overlay");
      
      // Draw scratch surface
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, "#c44536");
      grad.addColorStop(0.5, "#d47a9c");
      grad.addColorStop(1, "#c9a66b");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      
      // Add texture
      ctx.fillStyle = "rgba(0,0,0,0.05)";
      for (let x = 0; x < canvas.width; x += 4) {
        for (let y = 0; y < canvas.height; y += 4) {
          if (Math.random() < 0.1) ctx.fillRect(x, y, 2, 2);
        }
      }
      
      let isScratching = false;
      
      function scratch(x, y) {
        const rect = canvas.getBoundingClientRect();
        const sx = (x - rect.left) * (canvas.width / rect.width);
        const sy = (y - rect.top) * (canvas.height / rect.height);
        
        ctx.globalCompositeOperation = "destination-out";
        ctx.beginPath();
        ctx.arc(sx, sy, 25, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
        
        // Check reveal percentage
        checkReveal(canvas, card);
      }
      
      function checkReveal(canvas, card) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        let transparent = 0;
        for (let i = 3; i < imgData.data.length; i += 4) {
          if (imgData.data[i] < 128) transparent++;
        }
        const pct = transparent / (canvas.width * canvas.height);
        if (pct > 0.5 && !card.classList.contains("revealed")) {
          card.classList.add("revealed");
          card.querySelector(".scratch-overlay").style.opacity = "0";
          card.querySelector(".scratch-hint").style.display = "none";
          showToast("Message revealed! 💌");
        }
      }
      
      card.addEventListener("mousedown", e => { isScratching = true; scratch(e.clientX, e.clientY); });
      card.addEventListener("mousemove", e => { if (isScratching) scratch(e.clientX, e.clientY); });
      card.addEventListener("mouseup", () => isScratching = false);
      card.addEventListener("mouseleave", () => isScratching = false);
      
      card.addEventListener("touchstart", e => { isScratching = true; scratch(e.touches[0].clientX, e.touches[0].clientY); }, { passive: false });
      card.addEventListener("touchmove", e => { if (isScratching) { e.preventDefault(); scratch(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
      card.addEventListener("touchend", () => isScratching = false);
    });
  }
  
  // --- Constellation ---
  function renderConstellation(data) {
    const canvas = $("#constellationCanvas");
    const legend = $("#constellationLegend");
    state.constellation.canvas = canvas;
    state.constellation.ctx = canvas.getContext("2d");
    state.constellation.stars = data.constellation.map((s, i) => ({ ...s, index: i, connected: false }));
    
    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      canvas.width = rect.width * devicePixelRatio;
      canvas.height = rect.width * devicePixelRatio; // Square
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.width + "px";
      state.constellation.ctx.scale(devicePixelRatio, devicePixelRatio);
      drawConstellation();
    }
    resize();
    window.addEventListener("resize", debounce(resize, 100));
    
    // Legend
    legend.innerHTML = data.constellation.map(s => `
      <span class="legend-item" data-id="${s.id}">${s.icon} ${s.title}</span>
    `).join("");
    
    // Interaction
    canvas.addEventListener("mousemove", e => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width) / devicePixelRatio;
      const y = (e.clientY - rect.top) * (canvas.height / rect.height) / devicePixelRatio;
      hoverStar(x, y);
    });
    
    canvas.addEventListener("click", e => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width) / devicePixelRatio;
      const y = (e.clientY - rect.top) * (canvas.height / rect.height) / devicePixelRatio;
      selectStar(x, y);
    });
    
    canvas.addEventListener("touchstart", e => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const x = (e.touches[0].clientX - rect.left) * (canvas.width / rect.width) / devicePixelRatio;
      const y = (e.touches[0].clientY - rect.top) * (canvas.height / rect.height) / devicePixelRatio;
      selectStar(x, y);
    }, { passive: false });
    
    function drawConstellation() {
      const ctx = state.constellation.ctx;
      const w = canvas.width / devicePixelRatio;
      const h = canvas.height / devicePixelRatio;
      const stars = state.constellation.stars;
      
      ctx.clearRect(0, 0, w, h);
      
      // Draw connections
      ctx.strokeStyle = "rgba(212, 122, 156, 0.6)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      
      state.constellation.connections.forEach(conn => {
        const s1 = stars[conn[0]];
        const s2 = stars[conn[1]];
        if (!s1 || !s2) return;
        const x1 = s1.x / 100 * w;
        const y1 = s1.y / 100 * h;
        const x2 = s2.x / 100 * w;
        const y2 = s2.y / 100 * h;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });
      
      // Draw stars
      stars.forEach((star, i) => {
        const x = star.x / 100 * w;
        const y = star.y / 100 * h;
        const isHovered = state.constellation.hoveredStar === i;
        const isSelected = star.connected;
        const isCurrent = state.constellation.selectedStar === i;
        
        // Glow
        if (isHovered || isCurrent) {
          const gradient = ctx.createRadialGradient(x, y, 0, x, y, 30);
          gradient.addColorStop(0, "rgba(212, 122, 156, 0.4)");
          gradient.addColorStop(1, "rgba(212, 122, 156, 0)");
          ctx.fillStyle = gradient;
          ctx.beginPath();
          ctx.arc(x, y, 30, 0, Math.PI * 2);
          ctx.fill();
        }
        
        // Star body
        ctx.fillStyle = isSelected ? "#d47a9c" : (isHovered || isCurrent ? "#c9a66b" : "#9a8f82");
        ctx.beginPath();
        ctx.arc(x, y, isHovered || isCurrent ? 10 : 7, 0, Math.PI * 2);
        ctx.fill();
        
        // Inner glow for selected
        if (isSelected) {
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        
        // Pulse animation for connected stars
        if (isSelected) {
          const pulse = 1 + Math.sin(Date.now() / 300) * 0.2;
          ctx.strokeStyle = "rgba(212, 122, 156, 0.5)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 15 * pulse, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
    }
    
    function hoverStar(x, y) {
      const stars = state.constellation.stars;
      let hovered = null;
      stars.forEach((star, i) => {
        const sx = star.x / 100 * canvas.width / devicePixelRatio;
        const sy = star.y / 100 * canvas.height / devicePixelRatio;
        const dist = Math.hypot(x - sx, y - sy);
        if (dist < 20) hovered = i;
      });
      if (hovered !== state.constellation.hoveredStar) {
        state.constellation.hoveredStar = hovered;
        updateLegend();
        drawConstellation();
      }
    }
    
    function selectStar(x, y) {
      const stars = state.constellation.stars;
      let selected = null;
      stars.forEach((star, i) => {
        const sx = star.x / 100 * canvas.width / devicePixelRatio;
        const sy = star.y / 100 * canvas.height / devicePixelRatio;
        const dist = Math.hypot(x - sx, y - sy);
        if (dist < 25) selected = i;
      });
      
      if (selected !== null) {
        if (state.constellation.selectedStar === null) {
          // First star
          stars[selected].connected = true;
          state.constellation.selectedStar = selected;
        } else if (selected === state.constellation.selectedStar) {
          // Deselect
          stars[selected].connected = false;
          state.constellation.selectedStar = null;
        } else {
          // Connect
          stars[selected].connected = true;
          state.constellation.connections.push([state.constellation.selectedStar, selected]);
          state.constellation.selectedStar = selected;
          
          // Check if heart formed (all 8 connected in specific pattern)
          if (state.constellation.connections.length >= 7 && !state.constellation.heartFormed) {
            checkHeartFormation();
          }
        }
        updateLegend();
        drawConstellation();
        updateConstellationProgress();
      }
    }
    
    function checkHeartFormation() {
      // Simple check: if 7+ connections made
      if (state.constellation.connections.length >= 7) {
        state.constellation.heartFormed = true;
        setTimeout(() => showHeartReveal(), 500);
      }
    }
    
    function showHeartReveal() {
      $("#heartReveal").hidden = false;
      showToast("Dil ban gaya! ❤️");
      // Confetti burst
      createConfettiBurst();
    }
    
    function updateConstellationProgress() {
      const connected = state.constellation.stars.filter(s => s.connected).length;
      $("#constellationProgress").textContent = `${connected} / ${state.constellation.stars.length} taare jude`;
    }
    
    function updateLegend() {
      $$(".legend-item").forEach(item => {
        const id = parseInt(item.dataset.id);
        const star = state.constellation.stars.find(s => s.id === id);
        if (star?.connected) item.classList.add("active");
        else item.classList.remove("active");
      });
    }
    
    $("#continueFromConstellation").addEventListener("click", () => goToPage(5));
  }
  
  function createConfettiBurst() {
    const colors = ["#d47a9c", "#c9a66b", "#c44536", "#8fa88f", "#4a6fa5"];
    for (let i = 0; i < 50; i++) {
      const confetti = document.createElement("div");
      confetti.style.position = "fixed";
      confetti.style.left = "50%";
      confetti.style.top = "50%";
      confetti.style.width = "10px";
      confetti.style.height = "10px";
      confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
      confetti.style.borderRadius = "50%";
      confetti.style.pointerEvents = "none";
      confetti.style.zIndex = 1000;
      confetti.style.transform = `translate(-50%, -50%) rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(confetti);
      
      const angle = Math.random() * Math.PI * 2;
      const velocity = 100 + Math.random() * 200;
      const gravity = 300;
      let x = 0, y = 0, vx = Math.cos(angle) * velocity, vy = Math.sin(angle) * velocity;
      const startTime = Date.now();
      
      function animate() {
        const dt = (Date.now() - startTime) / 1000;
        x += vx * dt;
        y += vy * dt;
        vy += gravity * dt;
        confetti.style.transform = `translate(calc(-50% + ${x}px), calc(-50% + ${y}px)) rotate(${dt * 360}deg)`;
        confetti.style.opacity = 1 - dt / 3;
        
        if (dt < 3) requestAnimationFrame(animate);
        else confetti.remove();
      }
      animate();
    }
  }
  
  // --- Polaroids ---
  function renderPolaroids(data) {
    const stack = $("#polaroidStack");
    stack.innerHTML = data.polaroids.map((p, i) => `
      <figure class="polaroid" data-index="${i}" role="listitem" tabindex="0" aria-label="${p.caption}" style="--polaroid-rot: ${p.rotation}deg;">
        <div class="polaroid-tape" style="--tape-rot: ${p.rotation > 0 ? -1 : 1}deg;"></div>
        <img class="polaroid-image" src="${p.photo}" alt="${p.caption}" loading="lazy">
        <figcaption class="polaroid-caption">${p.caption}</figcaption>
        <time class="polaroid-date">${p.date}</time>
      </figure>
    `).join("");
    
    // Drawer handle
    $("#drawerHandle").addEventListener("click", toggleDrawer);
    $("#drawerHandle").addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleDrawer(); }
    });
    
    // Polaroid click
    $$(".polaroid").forEach(p => {
      p.addEventListener("click", () => openPolaroidViewer(parseInt(p.dataset.index)));
      p.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openPolaroidViewer(parseInt(p.dataset.index)); }
      });
    });
    
    // Viewer controls
    $("#viewerClose").addEventListener("click", closePolaroidViewer);
    $("#viewerPrev").addEventListener("click", () => navigatePolaroid(-1));
    $("#viewerNext").addEventListener("click", () => navigatePolaroid(1));
    
    // Keyboard nav
    document.addEventListener("keydown", e => {
      if (!state.polaroids.viewerOpen) return;
      if (e.key === "Escape") closePolaroidViewer();
      if (e.key === "ArrowLeft") navigatePolaroid(-1);
      if (e.key === "ArrowRight") navigatePolaroid(1);
    });
    
    // Touch swipe
    let touchStartX = 0;
    $("#polaroidViewer").addEventListener("touchstart", e => { touchStartX = e.touches[0].clientX; }, { passive: true });
    $("#polaroidViewer").addEventListener("touchend", e => {
      const diff = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(diff) > 50) navigatePolaroid(diff > 0 ? -1 : 1);
    }, { passive: true });
  }
  
  function toggleDrawer() {
    const drawer = $("#polaroidDrawer");
    const handle = $("#drawerHandle");
    const isOpen = drawer.classList.toggle("open");
    handle.querySelector(".handle-label").textContent = isOpen ? "Band Karo ↑" : "Khol Do ←";
    handle.style.transform = isOpen ? "rotate(1deg)" : "rotate(-1deg)";
  }
  
  function openPolaroidViewer(index) {
    state.polaroids.currentIndex = index;
    state.polaroids.viewerOpen = true;
    updatePolaroidViewer();
    $("#polaroidViewer").hidden = false;
    document.body.style.overflow = "hidden";
    $("#viewerClose").focus();
  }
  
  function closePolaroidViewer() {
    state.polaroids.viewerOpen = false;
    $("#polaroidViewer").hidden = true;
    document.body.style.overflow = "";
  }
  
  function navigatePolaroid(dir) {
    const max = state.data.polaroids.length - 1;
    state.polaroids.currentIndex = (state.polaroids.currentIndex + dir + state.data.polaroids.length) % (max + 1);
    updatePolaroidViewer();
  }
  
  function updatePolaroidViewer() {
    const p = state.data.polaroids[state.polaroids.currentIndex];
    const viewer = $("#viewerPolaroid");
    viewer.innerHTML = `
      <img class="viewer-image" src="${p.photo}" alt="${p.caption}">
      <p class="viewer-caption">${p.caption}</p>
      <time class="viewer-date">${p.date}</time>
    `;
  }
  
  // --- Gift Boxes ---
  function renderGiftBoxes(data) {
    const shelf = $("#giftShelf");
    shelf.innerHTML = data.giftBoxes.map((g, i) => `
      <article class="gift-box" data-id="${g.id}" role="button" tabindex="0" aria-label="Open ${g.title}" style="--box-rot: ${i === 0 ? -3 : i === 1 ? 1 : -1}deg;">
        <div class="gift-box-inner">
          <div class="gift-base"></div>
          <div class="gift-lid"></div>
          <div class="gift-ribbon"></div>
          <div class="gift-bow"></div>
          <span class="gift-tag">${g.icon} ${g.title}</span>
          <div class="gift-content">
            <img class="gift-content-photo" src="${g.photo}" alt="${g.memory}" loading="lazy">
            <h3 class="gift-content-title">${g.title}</h3>
            <p class="gift-content-text">${g.content}</p>
          </div>
        </div>
      </article>
    `).join("");
    
    $$(".gift-box").forEach(box => {
      box.addEventListener("click", () => openGiftBox(box));
      box.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openGiftBox(box); }
      });
    });
  }
  
  function openGiftBox(box) {
    if (box.classList.contains("opened")) return;
    box.classList.add("opened");
    state.gifts.opened.add(box.dataset.id);
    showToast("Tohfa khul gaya! 🎁");
  }
  
  // --- Letters (Typewriter) ---
  function renderLetters(data) {
    const container = $("#lettersContainer");
    const letters = [
      { from: "Puchku", to: "Deva", icon: "💌", message: data.secretMessages.scratch1 },
      { from: "Deva", to: "Puchku", icon: "💌", message: data.secretMessages.scratch2 },
      { from: "Deva", to: "Puchku", icon: "💌", message: data.secretMessages.scratch3 }
    ];
    
    container.innerHTML = letters.map((l, i) => `
      <article class="letter" data-index="${i}" style="--letter-rot: ${i === 0 ? -1 : i === 1 ? 1 : -1}deg;">
        <div class="letter-header">
          <span class="letter-from">${l.from}</span>
          <span class="letter-to">→ ${l.to}</span>
        </div>
        <div class="letter-content" data-full="${l.message}"></div>
        <span class="letter-icon">${l.icon}</span>
      </article>
    `).join("");
    
    // Start typewriter on scroll into view
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          startTypewriter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.3 });
    
    $$(".letter").forEach(l => observer.observe(l));
  }
  
  function startTypewriter(letterEl) {
    const contentEl = letterEl.querySelector(".letter-content");
    const fullText = contentEl.dataset.full;
    if (!fullText || letterEl.classList.contains("typing-complete")) return;
    
    letterEl.classList.add("typing-complete");
    let i = 0;
    
    function type() {
      if (i <= fullText.length) {
        contentEl.textContent = fullText.slice(0, i);
        i++;
        setTimeout(type, 30 + Math.random() * 50);
      }
    }
    type();
  }
  
  // --- Wishes ---
  function loadWishes() {
    try {
      const stored = localStorage.getItem(CONFIG.storageKey);
      const custom = stored ? JSON.parse(stored) : [];
      const defaults = state.data?.wishes?.map(w => ({ ...w, default: true })) || [];
      state.wishes = [...defaults, ...custom.filter(w => !w.default)];
    } catch (e) {
      state.wishes = state.data?.wishes || [];
    }
  }
  
  function saveWishes() {
    const custom = state.wishes.filter(w => !w.default);
    localStorage.setItem(CONFIG.storageKey, JSON.stringify(custom));
  }
  
  function renderWishes() {
    const wall = $("#wishesWall");
    wall.innerHTML = state.wishes.map((w, i) => `
      <article class="wish-card" style="--wish-rot: ${i % 2 === 0 ? -1 : 1}deg; animation-delay: ${i * 0.08}s;">
        <div class="wish-pin"></div>
        <div class="wish-header">
          <div class="wish-avatar">${getInitials(w.name)}</div>
          <span class="wish-name">${w.name}</span>
          <time class="wish-date">${formatDate(w.date)}</time>
        </div>
        <p class="wish-message">${w.message}</p>
      </article>
    `).join("");
  }
  
  $("#wishForm").addEventListener("submit", e => {
    e.preventDefault();
    const name = e.target.name.value.trim();
    const message = e.target.message.value.trim();
    if (!name || !message) return;
    
    const wish = { name, message, date: new Date().toISOString().split("T")[0], default: false };
    state.wishes.unshift(wish);
    saveWishes();
    renderWishes();
    e.target.reset();
    showToast("Tera sandesh chipka diya! 📌❤️");
    
    // Scroll to new wish
    $(".wish-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
  
  // --- Final Page ---
  function renderFinal(data) {
    const { couple } = data;
    $("#finalPhoto").src = data.timeline[data.timeline.length - 1].photo;
    $("#finalPhoto").alt = `${couple.names[0]} & ${couple.names[1]} today`;
    $("#finalTitle").innerHTML = `Abhi Toh Shuru Hui Hai <span>Kahani</span>`;
    $("#finalMessage").textContent = "Ek saal pehle maine tumhaara haath thama tha. Aaj bhi wohi haath, wohi pyaar, bas thoda zyada gehra. Har din tumhaare saath ek naya chapter. Har pal tumhaare saath ek nayi yaad. Agle saal, agle 50 saal... main tumhaare saath hi chahiye. Bas tum. Hamesha tum. ❤️";
    $("#finalSignature").textContent = `Tumhara hamesha,\n${couple.nicknames[1]}`;
  }
  
  function renderInsideJokes(data) {
    const list = $("#jokesList");
    list.innerHTML = data.insideJokes.map((joke, i) => `
      <li style="--joke-rot: ${i % 2 === 0 ? -2 : 2}deg;">${joke}</li>
    `).join("");
  }
  
  // --- Page Navigation ---
  function renderPageNav() {
    const nav = $("#pageNav");
    nav.innerHTML = Array.from({ length: state.totalPages }, (_, i) => i + 1).map(n => `
      <button class="nav-dot ${n === 1 ? "active" : ""}" data-page="${n}" aria-label="Page ${n}: ${getPageName(n)}"></button>
    `).join("");
    
    $$(".nav-dot").forEach(dot => {
      dot.addEventListener("click", () => goToPage(parseInt(dot.dataset.page)));
    });
  }
  
  function getPageName(n) {
    const names = ["Cover", "Puzzle", "Scratch Cards", "Constellation", "Polaroids", "Gift Boxes", "Letters", "Wishes", "Final"];
    return names[n - 1] || "";
  }
  
  function goToPage(page) {
    if (page < 1 || page > state.totalPages) return;
    if (page === state.currentPage) return;
    
    const currentEl = $(`.page[data-page="${state.currentPage}"]`);
    const nextEl = $(`.page[data-page="${page}"]`);
    
    if (currentEl) {
      currentEl.classList.add("page-turning");
      setTimeout(() => {
        currentEl.hidden = true;
        currentEl.classList.remove("page-turning");
      }, 300);
    }
    
    if (nextEl) {
      nextEl.hidden = false;
      nextEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    
    // Update nav dots
    $$(".nav-dot").forEach((dot, i) => {
      dot.classList.toggle("active", i + 1 === page);
    });
    
    state.currentPage = page;
    
    // Special triggers
    if (page === 2 && state.puzzle.placed === 0) {
      // Puzzle already initializing
    }
  }
  
  // --- Countdown ---
  function startCountdown() {
    const target = new Date(state.countdown.targetDate).getTime();
    const ids = ["cdDays", "cdHours", "cdMinutes", "cdSeconds", "fcdDays", "fcdHours", "fcdMinutes", "fcdSeconds"];
    
    function update() {
      const diff = target - Date.now();
      if (diff <= 0) {
        ids.forEach(id => { const el = $(`#${id}`); if (el) el.textContent = "0"; });
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      
      const vals = [d, h.toString().padStart(2, "0"), m.toString().padStart(2, "0"), s.toString().padStart(2, "0")];
      vals.forEach((v, i) => {
        const el1 = $(`#${ids[i]}`);
        const el2 = $(`#${ids[i + 4]}`);
        if (el1) el1.textContent = v;
        if (el2) el2.textContent = v;
      });
    }
    
    update();
    state.countdown.interval = setInterval(update, 1000);
  }
  
  // --- Restart ---
  $("#restartBtn")?.addEventListener("click", () => {
    goToPage(1);
    // Reset puzzle
    state.puzzle.placed = 0;
    state.puzzle.pieces.forEach(p => {
      if (p.el.classList.contains("placed")) {
        p.el.classList.remove("placed");
        p.el.style.position = "relative";
        p.el.style.left = "0";
        p.el.style.top = "0";
        p.el.style.transform = `rotate(${p.rotation}deg) translate(${random(-50, 50)}px, ${random(-30, 30)}px)`;
        p.el.style.pointerEvents = "auto";
        $("#puzzlePieces").appendChild(p.el);
      }
    });
    updatePuzzleProgress();
    $("#secretMessage").hidden = true;
    
    // Reset scratch cards
    $$(".scratch-card").forEach(card => {
      card.classList.remove("revealed");
      const canvas = card.querySelector(".scratch-canvas");
      const ctx = canvas.getContext("2d");
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, "#c44536");
      grad.addColorStop(0.5, "#d47a9c");
      grad.addColorStop(1, "#c9a66b");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "rgba(0,0,0,0.05)";
      for (let x = 0; x < canvas.width; x += 4) {
        for (let y = 0; y < canvas.height; y += 4) {
          if (Math.random() < 0.1) ctx.fillRect(x, y, 2, 2);
        }
      }
      card.querySelector(".scratch-overlay").style.opacity = "1";
      card.querySelector(".scratch-hint").style.display = "block";
    });
    
    // Reset constellation
    state.constellation.stars.forEach(s => s.connected = false);
    state.constellation.connections = [];
    state.constellation.selectedStar = null;
    state.constellation.heartFormed = false;
    $("#heartReveal").hidden = true;
    drawConstellation();
    updateConstellationProgress();
    updateLegend();
    
    // Reset gift boxes
    $$(".gift-box").forEach(b => b.classList.remove("opened"));
    state.gifts.opened.clear();
    
    // Reset letters
    $$(".letter").forEach(l => {
      l.classList.remove("typing-complete");
      l.querySelector(".letter-content").textContent = "";
    });
    
    // Reset drawer
    $("#polaroidDrawer").classList.remove("open");
    $("#drawerHandle .handle-label").textContent = "Khol Do ←";
    
    showToast("Diary naye se shuru! 📖✨");
  });
  
  // --- Typewriter helper ---
  function typewriter(el, text) {
    let i = 0;
    el.textContent = "";
    function type() {
      if (i <= text.length) {
        el.textContent = text.slice(0, i);
        i++;
        setTimeout(type, 20 + Math.random() * 30);
      }
    }
    type();
  }
  
  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  }
  
  // ========================================
  // Initialize
  // ========================================
  async function init() {
    await loadData();
    if (!state.data) return;
    
    initCursor();
    initMusic();
    renderAll(state.data);
    
    // Show page nav after load
    setTimeout(() => $("#pageNav").hidden = false, 1000);
    
    // Smooth scroll for internal links
    $$('a[href^="#"]').forEach(a => {
      a.addEventListener("click", e => {
        const href = a.getAttribute("href");
        if (href === "#") return;
        const target = $(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });
    
    // Keyboard page navigation
    document.addEventListener("keydown", e => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.key === "ArrowRight" || e.key === " ") {
        if (e.key === " ") e.preventDefault();
        if (state.currentPage < state.totalPages) goToPage(state.currentPage + 1);
      }
      if (e.key === "ArrowLeft") {
        if (state.currentPage > 1) goToPage(state.currentPage - 1);
      }
    });
    
    document.body.classList.add("loaded");
  }
  
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
  
  // Expose for debugging
  window.puchkuDeva = { state, showToast, goToPage };
})();