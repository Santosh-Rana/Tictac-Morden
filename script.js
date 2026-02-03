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
let audioInitialized = false;

// Audio Assets - Optimized Lazy Loading
const audioAssets = {};
const audioUrls = {
    tap: 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3',
    win: 'win-sound.mp3',
    draw: 'https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3',
    click: 'https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3'
};

// Preload audio efficiently
function initAudio() {
    Object.keys(audioUrls).forEach(key => {
        try {
            audioAssets[key] = new Audio(audioUrls[key]);
            audioAssets[key].preload = 'auto';
            audioAssets[key].volume = key === 'win' ? 0.6 : 0.4;
            
            // Add event listeners for debugging
            audioAssets[key].addEventListener('canplaythrough', () => {
                console.log(`Audio ${key} loaded successfully`);
            });
            
            audioAssets[key].addEventListener('error', (e) => {
                console.error(`Error loading ${key} audio:`, e);
            });
            
            // Force load the audio
            audioAssets[key].load();
        } catch (error) {
            console.error(`Failed to create audio for ${key}:`, error);
        }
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
const emojiContainer = document.getElementById('emoji-container');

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
    
    updateHintUI();
    
    // Audio will be initialized on first user interaction
}

function setupEventListeners() {
    cells.forEach(c => c.addEventListener('click', handleCellClick));
}

function playSfx(type) {
    if (!isSoundEnabled) return;
    
    // Initialize audio on first interaction
    if (!audioInitialized) {
        console.log('Initializing audio on first interaction');
        initAudio();
        audioInitialized = true;
    }
    
    const sound = audioAssets[type];
    if (sound) {
        try {
            sound.currentTime = 0;
            const playPromise = sound.play();
            
            if (playPromise !== undefined) {
                playPromise
                    .then(() => {
                        console.log(`Playing ${type} sound`);
                    })
                    .catch(err => {
                        console.error(`Failed to play ${type} sound:`, err);
                    });
            }
        } catch (error) {
            console.error(`Error playing ${type}:`, error);
        }
    } else {
        console.warn(`Sound ${type} not found in audioAssets`);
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
        setTimeout(makeAIMove, 300);
    }
}

function addRippleEffect(element) {
    element.classList.add('cell-active');
    element.classList.add('cell-clicked');
    setTimeout(() => {
        element.classList.remove('cell-active');
        element.classList.remove('cell-clicked');
    }, 400);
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
        return;
    }

    if (board.every(c => c !== null)) {
        endGame(true, null, null);
        return;
    }

    currentPlayer = currentPlayer === PLAYER_X ? PLAYER_O : PLAYER_X;
    
    const statusPrefix = gameMode === 'pva' 
        ? (currentPlayer === PLAYER_X ? "YOUR TURN" : "AI'S TURN")
        : `PLAYER ${currentPlayer}'S TURN`;
    statusDisplay.innerText = `${statusPrefix} (${currentPlayer})`;
}

function checkWin(testBoard, player) {
    for (let combo of winningConditions) {
        const [a, b, c] = combo.indices;
        if (testBoard[a] === player && testBoard[b] === player && testBoard[c] === player) {
            return combo;
        }
    }
    return null;
}

function makeAIMove() {
    if (!gameActive) return;

    let move;
    if (difficulty === 'easy') {
        move = getRandomMove();
    } else if (difficulty === 'medium') {
        move = Math.random() < 0.5 ? getBestMove() : getRandomMove();
    } else {
        move = getBestMove();
    }

    if (move !== null) {
        executeMove(move, PLAYER_O);
    }
}

function getRandomMove() {
    const available = board.map((val, idx) => val === null ? idx : null).filter(v => v !== null);
    return available.length > 0 ? available[Math.floor(Math.random() * available.length)] : null;
}

function getBestMove() {
    let bestScore = -Infinity;
    let bestMove = null;

    for (let i = 0; i < 9; i++) {
        if (board[i] === null) {
            board[i] = PLAYER_O;
            let score = minimax(board, 0, false);
            board[i] = null;
            if (score > bestScore) {
                bestScore = score;
                bestMove = i;
            }
        }
    }

    return bestMove;
}

function minimax(testBoard, depth, isMaximizing) {
    const xWin = checkWin(testBoard, PLAYER_X);
    const oWin = checkWin(testBoard, PLAYER_O);
    
    if (oWin) return 10 - depth;
    if (xWin) return depth - 10;
    if (testBoard.every(c => c !== null)) return 0;

    if (isMaximizing) {
        let best = -Infinity;
        for (let i = 0; i < 9; i++) {
            if (testBoard[i] === null) {
                testBoard[i] = PLAYER_O;
                best = Math.max(best, minimax(testBoard, depth + 1, false));
                testBoard[i] = null;
            }
        }
        return best;
    } else {
        let best = Infinity;
        for (let i = 0; i < 9; i++) {
            if (testBoard[i] === null) {
                testBoard[i] = PLAYER_X;
                best = Math.min(best, minimax(testBoard, depth + 1, true));
                testBoard[i] = null;
            }
        }
        return best;
    }
}

function checkHintLimit() {
    const today = new Date().toDateString();
    const saved = JSON.parse(localStorage.getItem('ttt_daily_hints') || '{}');
    
    if (saved.date !== today) {
        return { date: today, dailyRemaining: 3 };
    }
    
    return { date: today, dailyRemaining: saved.dailyRemaining || 0 };
}

function getWinTip() {
    if (!gameActive || currentPlayer !== PLAYER_X || gameMode !== 'pva') return;
    
    const data = checkHintLimit();
    const totalTips = data.dailyRemaining;
    
    if (totalTips <= 0) {
        showToast("No Tips Left for Today", "fa-solid fa-ban");
        return;
    }
    
    playSfx('click');
    
    const bestCell = getBestMove();
    
    if (bestCell !== null) {
        cells.forEach(c => c.classList.remove('hint-pulse'));
        cells[bestCell].classList.add('hint-pulse');
        isTipActive = true;
        
        localStorage.setItem('ttt_daily_hints', JSON.stringify({ 
            date: data.date, 
            dailyRemaining: data.dailyRemaining - 1 
        }));
        
        showToast("AI Tip: Check Glowing Cell", "fa-solid fa-lightbulb");
        updateHintUI();
        
        setTimeout(() => {
            cells[bestCell].classList.remove('hint-pulse');
        }, 5000);
    }
}

function updateHintUI() {
    const data = checkHintLimit();
    
    if (difficulty === 'hard' && gameMode === 'pva') {
        const totalTips = data.dailyRemaining;
        
        if (isTipActive) { 
            hintText.innerText = "GUIDANCE ACTIVE"; 
            hintBtn.disabled = true; 
            hintBtn.classList.remove('hide');
        } else if (totalTips > 0) { 
            hintText.innerText = `GET AI TIP (${totalTips} LEFT)`; 
            hintBtn.disabled = false; 
            hintBtn.classList.remove('hide');
        } else { 
            hintBtn.classList.add('hide');
        }
    } else { 
        hintBtn.classList.add('hide'); 
    }
}

function endGame(draw, winner, combo) {
    gameActive = false;
    isTipActive = false;
    
    const container = document.getElementById('emoji-container');
    container.innerHTML = '';
    
    const statusImg = document.createElement('img');
    statusImg.style.width = "80px"; 
    statusImg.style.height = "80px";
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
    
    // Show banner after a slight delay
    setTimeout(() => {
        winnerBanner.classList.add('visible');
        console.log('Winner banner shown');
    }, 400);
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
        c.className = 'cell glow-cell'; 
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
    
    // Update glow color based on accent
    const glowColor = isDarkMode 
        ? `rgba(${hexToRgb(t.acc)}, 0.6)`
        : `rgba(${hexToRgb(t.acc)}, 0.4)`;
    document.documentElement.style.setProperty('--glow-color', glowColor);
    
    document.querySelectorAll('.theme-option').forEach(opt => 
        opt.classList.toggle('selected', opt.dataset.id === id)
    );
    localStorage.setItem('ttt_theme_id', id);
    showToast("Theme: " + id.toUpperCase(), "fa-solid fa-palette");
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result 
        ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`
        : '212, 163, 115';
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
