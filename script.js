// Game State Variables
const PLAYER_X = 'X';
const PLAYER_O = 'O';
let board = Array(9).fill(null);
let gameActive = true;
let currentPlayer = PLAYER_X;
let difficulty = 'medium'; 
let gameMode = 'pva'; 
let scores = { x: 0, o: 0, draws: 0 };
let isDarkMode = false;
let isSoundEnabled = true;
let isTipActive = false;
let tipSessionUsed = false;
let adTipsEarned = 0;
let isOnline = navigator.onLine;

// Audio Assets - Lazy Loading
const audioAssets = {};
const audioUrls = {
    tap: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
    win: 'https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3',
    draw: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
    click: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3',
    celebration: 'https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3'
};

// Preload audio only when online
function initAudio() {
    if (!isOnline) return;
    Object.keys(audioUrls).forEach(key => {
        audioAssets[key] = new Audio(audioUrls[key]);
        audioAssets[key].preload = 'auto';
        audioAssets[key].volume = 0.4;
    });
}

// Theme Configurations
const themes = [
    { id: 'walnut', prim: '#5d4037', acc: '#d4a373' },
    { id: 'oak', prim: '#8d6e63', acc: '#edc9af' },
    { id: 'mahogany', prim: '#4e342e', acc: '#bf360c' },
    { id: 'pine', prim: '#795548', acc: '#c5e1a5' },
    { id: 'ebony', prim: '#212121', acc: '#b0bec5' },
    { id: 'cherry', prim: '#3e2723', acc: '#ff8a65' }
];

// DOM Elements - Cached for performance
const cells = document.querySelectorAll('.cell');
const statusDisplay = document.getElementById('status');
const strikeLine = document.getElementById('strike-line');
const winnerBanner = document.getElementById('winner-banner');
const winnerText = document.getElementById('winner-text');
const hintBtn = document.getElementById('btn-hint');
const hintText = document.getElementById('hint-text');
const watchAdBtn = document.getElementById('btn-watch-ad');
const emojiContainer = document.getElementById('emoji-container');
const adBanner = document.getElementById('ad-banner');

// Winning Conditions
const winningConditions = [
    { indices: [0, 1, 2], class: 'strike-row-1' }, 
    { indices: [3, 4, 5], class: 'strike-row-2' }, 
    { indices: [6, 7, 8], class: 'strike-row-3' },
    { indices: [0, 3, 6], class: 'strike-col-1' }, 
    { indices: [1, 4, 7], class: 'strike-col-2' }, 
    { indices: [2, 5, 8], class: 'strike-col-3' },
    { indices: [0, 4, 8], class: 'strike-diag-1' }, 
    { indices: [2, 4, 6], class: 'strike-diag-2' }
];

// Initialize Game
window.addEventListener('DOMContentLoaded', () => {
    initializeGame();
    setupEventListeners();
    loadAds();
});

function initializeGame() {
    const grid = document.getElementById('theme-grid');
    themes.forEach(t => {
        const opt = document.createElement('div');
        opt.className = 'theme-option';
        opt.dataset.id = t.id;
        opt.style.background = `linear-gradient(135deg, ${t.prim}, ${t.acc})`;
        opt.onclick = () => { playSfx('click'); applyTheme(t.id); };
        grid.appendChild(opt);
    });

    // Load saved preferences
    if(localStorage.getItem('ttt_dark') === 'true') {
        isDarkMode = true;
        document.body.classList.add('dark-mode');
    }
    updateDarkModeUI();
    
    isSoundEnabled = localStorage.getItem('ttt_sound') !== 'false';
    updateSoundUI();

    applyTheme(localStorage.getItem('ttt_theme_id') || 'oak');
    setPattern(localStorage.getItem('ttt_pattern') || 'none');
    
    adTipsEarned = parseInt(localStorage.getItem('ttt_ad_tips') || '0');
    updateHintUI();
    
    // Initialize audio if online
    initAudio();
}

function setupEventListeners() {
    cells.forEach(c => c.addEventListener('click', handleCellClick));
    
    // Online/Offline detection
    window.addEventListener('online', handleOnlineStatus);
    window.addEventListener('offline', handleOnlineStatus);
    
    // Service Worker Registration
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
}

function handleOnlineStatus() {
    isOnline = navigator.onLine;
    updateAdVisibility();
    
    if (isOnline && Object.keys(audioAssets).length === 0) {
        initAudio();
    }
    
    showToast(
        isOnline ? "Back Online" : "Offline Mode", 
        isOnline ? "fa-solid fa-wifi" : "fa-solid fa-wifi-slash"
    );
}

function updateAdVisibility() {
    if (adBanner) {
        adBanner.style.display = isOnline ? 'flex' : 'none';
    }
}

function loadAds() {
    if (!isOnline) return;
    
    const adContent = document.getElementById('ad-content');
    if (!adContent) return;
    
    // Ad script injection
    const script1 = document.createElement('script');
    script1.src = 'https://pl28538646.effectivegatecpm.com/61/46/8d/61468d1350a2c4ee9a368e907a912442.js';
    script1.async = true;
    script1.onerror = () => console.log('Ad script failed to load');
    
    const script2 = document.createElement('script');
    script2.innerHTML = `
        atOptions = {
            'key': '671d218c790a52b51d0c660d585a3e8a',
            'format': 'iframe',
            'height': 50,
            'width': 320,
            'params': {}
        };
    `;
    
    const script3 = document.createElement('script');
    script3.src = '//www.highperformanceformat.com/671d218c790a52b51d0c660d585a3e8a/invoke.js';
    script3.async = true;
    
    adContent.appendChild(script2);
    adContent.appendChild(script3);
    document.head.appendChild(script1);
}

function playSfx(type) {
    if (!isSoundEnabled || !isOnline) return;
    const sound = audioAssets[type];
    if (sound) {
        sound.currentTime = 0;
        sound.play().catch(() => {}); 
    }
}

function triggerHaptic(intensity) {
    if (!isSoundEnabled || !navigator.vibrate) return;
    if (intensity === 'light') navigator.vibrate(20);
    else if (intensity === 'success') navigator.vibrate([50, 30, 50]);
}

function toggleSound() {
    isSoundEnabled = !isSoundEnabled; 
    localStorage.setItem('ttt_sound', isSoundEnabled);
    updateSoundUI();
    
    showToast(
        isSoundEnabled ? "Sound Enabled" : "Sound Muted", 
        isSoundEnabled ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark"
    );
}

function updateSoundUI() {
    const icon = document.getElementById('sound-icon');
    const status = document.getElementById('sound-status');
    icon.className = isSoundEnabled ? "fa-solid fa-volume-high" : "fa-solid fa-volume-xmark";
    status.innerText = isSoundEnabled ? "ON" : "OFF";
    status.style.color = isSoundEnabled ? "var(--accent-color)" : "var(--text-secondary)";
}

function handleCellClick(e) {
    const index = e.target.getAttribute('data-index');
    
    if (board[index] || !gameActive) return;
    if (gameMode === 'pva' && currentPlayer !== PLAYER_X) return;
    
    playSfx('tap');
    triggerHaptic('light');
    
    // Add ripple effect
    addRippleEffect(e.target);
    
    executeMove(index, currentPlayer);
    
    if (gameActive && gameMode === 'pva' && currentPlayer === PLAYER_O) {
        statusDisplay.innerText = "AI THINKING...";
        setTimeout(makeAIMove, 400); // Reduced delay for faster response
    }
}

function addRippleEffect(element) {
    element.classList.add('cell-active');
    setTimeout(() => element.classList.remove('cell-active'), 300);
}

function executeMove(index, player) {
    board[index] = player;
    const cell = cells[index];
    cells.forEach(c => c.classList.remove('hint-pulse'));
    cell.innerHTML = `<i class="fa-solid ${player === PLAYER_X ? 'fa-xmark' : 'fa-o'} mark-anim"></i>`;
    cell.style.color = player === PLAYER_X ? 'var(--text-primary)' : 'var(--accent-color)';

    const winCombo = checkWin(board, player);
    if (winCombo) {
        endGame(false, player, winCombo);
    } else if (board.every(s => s !== null)) {
        endGame(true);
    } else {
        if (gameMode === 'pvp') {
            currentPlayer = currentPlayer === PLAYER_X ? PLAYER_O : PLAYER_X;
            statusDisplay.innerText = `PLAYER ${currentPlayer}'S TURN`;
        } else if (player === PLAYER_O) {
            currentPlayer = PLAYER_X;
            statusDisplay.innerText = "YOUR TURN (X)";
            if (isTipActive) highlightBestMove();
        } else if (player === PLAYER_X && gameMode === 'pva') {
            currentPlayer = PLAYER_O;
        }
    }
}

function checkWin(currBoard, player) {
    return winningConditions.find(cond => cond.indices.every(i => currBoard[i] === player));
}

function makeAIMove() {
    if (!gameActive) return;
    let move;
    if (isTipActive) {
        move = getProfessionalLosingMove();
    } else {
        if (difficulty === 'easy') move = getRandomMove();
        else if (difficulty === 'medium') move = findBestImmediateMove(PLAYER_O) ?? findBestImmediateMove(PLAYER_X) ?? getRandomMove();
        else move = getMinimaxMove(PLAYER_O);
    }
    playSfx('tap');
    executeMove(move, PLAYER_O);
}

function getProfessionalLosingMove() {
    let blockMove = findBestImmediateMove(PLAYER_X);
    if (blockMove !== null) return blockMove;
    
    let winMove = findBestImmediateMove(PLAYER_O);
    const moves = board.map((v, i) => v === null ? i : null).filter(v => v !== null);
    let candidates = [];
    
    for (let m of moves) {
        if (m === winMove) continue; 
        board[m] = PLAYER_O;
        let score = minimax(board, PLAYER_X).score;
        board[m] = null;
        candidates.push({index: m, score: score});
    }
    
    candidates.sort((a, b) => a.score - b.score);
    return candidates[0] ? candidates[0].index : moves[0];
}

function getMinimaxMove(player) {
    if (board.filter(s => s === null).length >= 8) {
        if (!board[4]) return 4;
        return [0, 2, 6, 8][Math.floor(Math.random() * 4)];
    }
    return minimax(board, player).index;
}

function minimax(newBoard, player) {
    const avail = newBoard.map((v, i) => v === null ? i : null).filter(v => v !== null);
    if (checkWin(newBoard, PLAYER_X)) return { score: -10 };
    if (checkWin(newBoard, PLAYER_O)) return { score: 10 };
    if (avail.length === 0) return { score: 0 };

    const moves = [];
    for (let i = 0; i < avail.length; i++) {
        let move = { index: avail[i] };
        newBoard[avail[i]] = player;
        move.score = minimax(newBoard, player === PLAYER_O ? PLAYER_X : PLAYER_O).score;
        newBoard[avail[i]] = null;
        moves.push(move);
    }

    let bestMove;
    if (player === PLAYER_O) {
        let bestScore = -Infinity;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score > bestScore) { 
                bestScore = moves[i].score; 
                bestMove = i; 
            }
        }
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score < bestScore) { 
                bestScore = moves[i].score; 
                bestMove = i; 
            }
        }
    }
    return moves[bestMove];
}

function findBestImmediateMove(player) {
    for (let i = 0; i < 9; i++) {
        if (!board[i]) {
            board[i] = player;
            if (checkWin(board, player)) { 
                board[i] = null; 
                return i; 
            }
            board[i] = null;
        }
    }
    return null;
}

function getRandomMove() {
    const avail = board.map((v, i) => v === null ? i : null).filter(v => v !== null);
    return avail[Math.floor(Math.random() * avail.length)];
}

function getWinTip() {
    if (difficulty !== 'hard' || !gameActive || currentPlayer !== PLAYER_X) return;
    const data = checkHintLimit();
    if (data.dailyRemaining <= 0 && adTipsEarned <= 0) return;
    
    playSfx('click');
    
    if (data.dailyRemaining > 0) {
        data.dailyCount++;
        localStorage.setItem('ttt_tip_count', data.dailyCount);
    } else if (adTipsEarned > 0) {
        adTipsEarned--;
        localStorage.setItem('ttt_ad_tips', adTipsEarned);
    }
    
    isTipActive = true;
    tipSessionUsed = true;
    highlightBestMove();
    updateHintUI();
    showToast("AI Guidance Active", "fa-solid fa-lightbulb");
}

function highlightBestMove() {
    if (!gameActive) return;
    const move = minimax(board, PLAYER_X).index;
    cells.forEach(c => c.classList.remove('hint-pulse'));
    cells[move].classList.add('hint-pulse');
}

function checkHintLimit() {
    const today = new Date().toDateString();
    const savedDate = localStorage.getItem('ttt_tip_date');
    let count = parseInt(localStorage.getItem('ttt_tip_count') || '0');
    
    if (savedDate !== today) { 
        count = 0; 
        localStorage.setItem('ttt_tip_count', '0'); 
        localStorage.setItem('ttt_tip_date', today); 
    }
    return { dailyCount: count, dailyRemaining: Math.max(0, 3 - count) };
}

function updateHintUI() {
    const data = checkHintLimit();
    
    if (difficulty === 'hard' && gameMode === 'pva') {
        const totalTips = data.dailyRemaining + adTipsEarned;
        
        if (isTipActive) { 
            hintText.innerText = "GUIDANCE ACTIVE"; 
            hintBtn.disabled = true; 
            hintBtn.classList.remove('hide');
            watchAdBtn.classList.add('hide');
        } else if (totalTips > 0) { 
            hintText.innerText = `GET AI TIP (${totalTips} LEFT)`; 
            hintBtn.disabled = false; 
            hintBtn.classList.remove('hide');
            watchAdBtn.classList.add('hide');
        } else { 
            hintBtn.classList.add('hide');
            watchAdBtn.classList.remove('hide');
        }
    } else { 
        hintBtn.classList.add('hide'); 
        watchAdBtn.classList.add('hide');
    }
}

function watchAdForTip() {
    if (!isOnline) {
        showToast("No Internet Connection", "fa-solid fa-wifi-slash");
        return;
    }
    
    playSfx('click');
    
    const adLink = "https://www.effectivegatecpm.com/vgpnakrik2?key=29e9cc99dfa991493cfd9df2d6075655"; 
    window.open(adLink, '_blank');

    showToast("Ad Opened! Tip unlocking in 5s...", "fa-solid fa-clock");

    setTimeout(() => {
        adTipsEarned++;
        localStorage.setItem('ttt_ad_tips', adTipsEarned);
        updateHintUI();
        showToast("Tip Unlocked! Use it now.", "fa-solid fa-lightbulb");
    }, 5000);
}

function triggerCelebration() {
    if (typeof confetti === 'undefined' || !isOnline) return;
    
    playSfx('celebration');
    
    const duration = 2500;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 1000 };

    function randomInRange(min, max) {
        return Math.random() * (max - min) + min;
    }

    const interval = setInterval(function() {
        const timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) return clearInterval(interval);

        const particleCount = 50 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { 
            particleCount, 
            origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } 
        }));
        confetti(Object.assign({}, defaults, { 
            particleCount, 
            origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } 
        }));
    }, 250);
}

function endGame(draw, winner, combo) {
    gameActive = false;
    isTipActive = false;
    
    const container = document.getElementById('emoji-container');
    container.innerHTML = '';
    
    const statusImg = document.createElement('img');
    statusImg.style.width = "130px"; 
    statusImg.style.height = "130px";
    statusImg.style.objectFit = "contain";
    statusImg.className = "mark-anim";

    if (draw) {
        playSfx('draw');
        scores.draws++; 
        statusDisplay.innerText = "DRAW!"; 
        winnerText.innerText = "IT'S A DRAW";
        statusImg.src = 'https://static.vecteezy.com/system/resources/thumbnails/071/929/769/small/teal-red-cartoon-hands-business-handshake-3-d-icon-isolated-on-a-transparent-background-png.png';
    } else {
        playSfx('win');
        triggerCelebration(); 
        triggerHaptic('success');
        
        if (winner === PLAYER_X) {
            scores.x++;
            winnerText.innerText = gameMode === 'pvp' ? "PLAYER X WINS!" : "YOU WIN!";
            statusDisplay.innerText = "VICTORY!";
        } else {
            scores.o++;
            winnerText.innerText = gameMode === 'pvp' ? "PLAYER O WINS!" : "AI WINS!";
            statusDisplay.innerText = winner === PLAYER_O && gameMode === 'pva' ? "DEFEAT!" : "VICTORY!";
        }
        
        statusImg.src = 'https://static.vecteezy.com/system/resources/previews/053/292/692/non_2x/party-face-emoji-on-transparent-free-png.png';
        strikeLine.className = `strike-line ${combo.class} active`;
        combo.indices.forEach(i => cells[i].classList.add('winning'));
    }
    
    container.appendChild(statusImg);
    document.getElementById('score-x').innerText = scores.x;
    document.getElementById('score-o').innerText = scores.o;
    document.getElementById('score-draw').innerText = scores.draws;
    
    setTimeout(() => winnerBanner.classList.add('visible'), 400);
}

function setMode(mode) {
    playSfx('click');
    gameMode = mode;
    document.getElementById('mode-ai').classList.toggle('active', mode === 'pva');
    document.getElementById('mode-human').classList.toggle('active', mode === 'pvp');
    document.getElementById('diff-selector').classList.toggle('hide', mode === 'pvp');
    restartGame();
}

function setDifficulty(level) {
    playSfx('click');
    difficulty = level;
    
    document.querySelectorAll('#diff-selector .seg-btn').forEach(b => {
        b.classList.toggle('active', b.id === `diff-${level}`);
    });

    const messages = {
        easy: ["Difficulty: EASY", "fa-solid fa-baby"],
        medium: ["Difficulty: MEDIUM", "fa-solid fa-user-gear"],
        hard: ["Difficulty: HARD", "fa-solid fa-skull"]
    };
    
    showToast(...messages[level]);
    restartGame();
}

function restartGame() {
    playSfx('click');
    board.fill(null); 
    gameActive = true; 
    currentPlayer = PLAYER_X;
    isTipActive = false; 
    tipSessionUsed = false;
    statusDisplay.innerText = gameMode === 'pva' ? "YOUR TURN (X)" : "PLAYER X'S TURN";
    cells.forEach(c => { 
        c.innerHTML = ''; 
        c.className = 'cell'; 
        c.style.color = ''; 
    });
    strikeLine.className = 'strike-line';
    winnerBanner.classList.remove('visible');
    updateHintUI();
}

function resetScores() {
    playSfx('click');
    scores = { x: 0, o: 0, draws: 0 };
    document.getElementById('score-x').innerText = '0'; 
    document.getElementById('score-o').innerText = '0'; 
    document.getElementById('score-draw').innerText = '0';
    showToast("Scores Reset", "fa-solid fa-rotate-right");
    restartGame();
}

function toggleSettings(show) { 
    playSfx('click');
    document.getElementById('settings-modal').classList.toggle('open', show); 
}

function toggleDarkMode() {
    isDarkMode = !isDarkMode;
    document.body.classList.toggle('dark-mode', isDarkMode);
    localStorage.setItem('ttt_dark', isDarkMode);
    updateDarkModeUI();
    
    showToast(
        isDarkMode ? "Dark Mode On" : "Light Mode On", 
        isDarkMode ? "fa-solid fa-moon" : "fa-solid fa-sun"
    );
}

function updateDarkModeUI() {
    const icon = document.getElementById('theme-icon');
    const status = document.getElementById('dark-mode-status');
    
    if (icon) {
        icon.className = isDarkMode ? "fa-solid fa-moon" : "fa-solid fa-sun";
    }
    
    if (status) {
        status.innerText = isDarkMode ? "ON" : "OFF";
        status.style.color = isDarkMode ? "var(--accent-color)" : "var(--text-secondary)";
    }
}

function applyTheme(id) {
    const t = themes.find(x => x.id === id);
    if (!t) return;
    
    document.documentElement.style.setProperty('--primary-color', t.prim);
    document.documentElement.style.setProperty('--accent-color', t.acc);
    document.querySelectorAll('.theme-option').forEach(opt => 
        opt.classList.toggle('selected', opt.dataset.id === id)
    );
    localStorage.setItem('ttt_theme_id', id);
    showToast("Theme: " + id.toUpperCase(), "fa-solid fa-palette");
}

function setPattern(pat) {
    playSfx('click');
    document.getElementById('bg-pattern').className = `pattern-bg ${pat}`;
    localStorage.setItem('ttt_pattern', pat);
    showToast("Pattern Changed", "fa-solid fa-brush");
}

function showToast(message, iconClass) {
    const toast = document.getElementById('toast');
    const toastText = document.getElementById('toast-text');
    const toastIcon = document.getElementById('toast-icon');

    toastText.innerText = message;
    toastIcon.className = iconClass;
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}
