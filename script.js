let state = {
    board: Array(9).fill(null),
    scores: { x: 0, o: 0, draw: 0 },
    player: 'X',
    mode: 'pva',
    diff: 'medium',
    lang: 'en',
    theme: 'oak',
    adTips: 0,
    gameActive: true
};

const i18n = {
    en: { turn: "YOUR TURN (X)", win: "VICTORY!", lose: "DEFEAT!", draw: "DRAW!", hint: "GET AI TIP", restart: "NEW ROUND", offTitle: "NO INTERNET", offMsg: "Internet needed for ads/tips." },
    hi: { turn: "आपकी बारी (X)", win: "आपकी जीत!", lose: "आप हार गए!", draw: "बराबरी!", hint: "संकेत लें", restart: "नया राउंड", offTitle: "इंटरनेट नहीं है", offMsg: "विज्ञापनों के लिए इंटरनेट चाहिए।" }
};

const winCombos = [
    { i: [0, 1, 2], c: 'strike-row-1' }, { i: [3, 4, 5], c: 'strike-row-2' }, { i: [6, 7, 8], c: 'strike-row-3' },
    { i: [0, 3, 6], c: 'strike-col-1' }, { i: [1, 4, 7], c: 'strike-col-2' }, { i: [2, 5, 8], c: 'strike-col-3' },
    { i: [0, 4, 8], c: 'strike-diag-1' }, { i: [2, 4, 6], c: 'strike-diag-2' }
];

// Initialize
window.onload = () => {
    loadData();
    initUI();
    checkNetwork();
};

function checkNetwork() {
    const update = () => {
        document.getElementById('offline-screen').classList.toggle('open', !navigator.onLine);
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
}

function loadData() {
    const saved = localStorage.getItem('ttt_pro_save');
    if (saved) {
        state = { ...state, ...JSON.parse(saved) };
        renderBoard();
        updateScores();
    }
}

function saveData() {
    localStorage.setItem('ttt_pro_save', JSON.stringify(state));
}

function initUI() {
    document.querySelectorAll('.cell').forEach(c => c.onclick = () => handleMove(c.dataset.index));
    updateHintBtn();
    applyLang();
}

function handleMove(idx) {
    if (!state.gameActive || state.board[idx]) return;
    if (state.mode === 'pva' && state.player !== 'X') return;

    makeMove(idx, state.player);
    
    if (state.gameActive && state.mode === 'pva') {
        setTimeout(aiMove, 600);
    }
}

function makeMove(idx, p) {
    state.board[idx] = p;
    const cell = document.querySelector(`[data-index="${idx}"]`);
    cell.innerHTML = `<i class="fa-solid ${p === 'X' ? 'fa-xmark' : 'fa-o'} mark-anim"></i>`;
    cell.style.color = p === 'X' ? 'var(--text-primary)' : 'var(--accent-color)';
    
    const win = checkWinner(state.board, p);
    if (win) return endGame(false, p, win);
    if (!state.board.includes(null)) return endGame(true);

    state.player = state.player === 'X' ? 'O' : 'X';
    updateStatus();
    saveData();
}

function checkWinner(b, p) {
    return winCombos.find(combo => combo.i.every(index => b[index] === p));
}

function aiMove() {
    let best;
    if (state.diff === 'easy') best = randomMove();
    else if (state.diff === 'medium') best = findImmediate(state.board, 'O') || findImmediate(state.board, 'X') || randomMove();
    else best = minimax(state.board, 0, -1000, 1000, true).idx;
    
    makeMove(best, 'O');
}

// Alpha-Beta Pruning Minimax (Pro Optimization)
function minimax(b, depth, alpha, beta, isMax) {
    if (checkWinner(b, 'O')) return { score: 10 - depth };
    if (checkWinner(b, 'X')) return { score: depth - 10 };
    if (!b.includes(null)) return { score: 0 };

    let res = isMax ? { score: -1000 } : { score: 1000 };
    for (let i = 0; i < 9; i++) {
        if (!b[i]) {
            b[i] = isMax ? 'O' : 'X';
            let score = minimax(b, depth + 1, alpha, beta, !isMax).score;
            b[i] = null;
            if (isMax) {
                if (score > res.score) { res.score = score; res.idx = i; }
                alpha = Math.max(alpha, score);
            } else {
                if (score < res.score) { res.score = score; res.idx = i; }
                beta = Math.min(beta, score);
            }
            if (beta <= alpha) break;
        }
    }
    return res;
}

function endGame(draw, p, win) {
    state.gameActive = false;
    const banner = document.getElementById('winner-banner');
    const text = document.getElementById('winner-text');
    const emoji = document.getElementById('emoji-container');
    
    if (draw) {
        state.scores.draw++;
        text.innerText = i18n[state.lang].draw;
        emoji.innerHTML = "🤝";
    } else {
        if (p === 'X') {
            state.scores.x++;
            text.innerText = i18n[state.lang].win;
            confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
        } else {
            state.scores.o++;
            text.innerText = state.mode === 'pva' ? i18n[state.lang].lose : "PLAYER O WINS!";
        }
        document.getElementById('strike-line').className = `strike-line active ${win.c}`;
    }
    
    updateScores();
    saveData();
    setTimeout(() => banner.classList.add('visible'), 500);
}

function restartGame() {
    state.board.fill(null);
    state.gameActive = true;
    state.player = 'X';
    document.querySelectorAll('.cell').forEach(c => { c.innerHTML = ''; c.classList.remove('hint-pulse'); });
    document.getElementById('strike-line').className = 'strike-line';
    document.getElementById('winner-banner').classList.remove('visible');
    updateStatus();
    saveData();
}

function updateStatus() {
    const s = document.getElementById('status');
    if (state.mode === 'pvp') s.innerText = `TURN: PLAYER ${state.player}`;
    else s.innerText = state.player === 'X' ? i18n[state.lang].turn : "AI THINKING...";
}

function changeLang(l) {
    state.lang = l;
    applyLang();
    saveData();
    showToast("Language Changed", "fa-solid fa-language");
}

function applyLang() {
    const t = i18n[state.lang];
    document.getElementById('lbl-px').innerText = state.lang === 'hi' ? "खिलाड़ी X" : "PLAYER X";
    document.getElementById('lbl-draw').innerText = state.lang === 'hi' ? "बराबरी" : "DRAW";
    document.getElementById('btn-new-round').innerText = t.restart;
    document.getElementById('off-title').innerText = t.offTitle;
    document.getElementById('off-msg').innerText = t.offMsg;
    updateStatus();
}

function showToast(msg, icon) {
    const t = document.getElementById('toast');
    document.getElementById('toast-text').innerText = msg;
    document.getElementById('toast-icon').className = icon;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2500);
}

// Additional helpers (randomMove, findImmediate, etc.) would go here
function randomMove() {
    let av = state.board.map((v, i) => v === null ? i : null).filter(v => v !== null);
    return av[Math.floor(Math.random() * av.length)];
}

function findImmediate(b, p) {
    for (let i = 0; i < 9; i++) {
        if (!b[i]) {
            b[i] = p;
            if (checkWinner(b, p)) { b[i] = null; return i; }
            b[i] = null;
        }
    }
    return null;
}

function updateScores() {
    document.getElementById('score-x').innerText = state.scores.x;
    document.getElementById('score-o').innerText = state.scores.o;
    document.getElementById('score-draw').innerText = state.scores.draw;
}
