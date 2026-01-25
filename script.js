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

    const audioAssets = {
        tap: new Audio('https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3'),
        win: new Audio('https://assets.mixkit.co/active_storage/sfx/1435/1435-preview.mp3'),
        draw: new Audio('https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3'),
        click: new Audio('https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3'),
        celebration: new Audio('https://assets.mixkit.co/active_storage/sfx/2013/2013-preview.mp3') 
    };

    Object.values(audioAssets).forEach(a => { a.preload = 'auto'; a.volume = 0.4; });

    const themes = [
        { id: 'walnut', prim: '#5d4037', acc: '#d4a373' },
        { id: 'oak', prim: '#8d6e63', acc: '#edc9af' },
        { id: 'mahogany', prim: '#4e342e', acc: '#bf360c' },
        { id: 'pine', prim: '#795548', acc: '#c5e1a5' },
        { id: 'ebony', prim: '#212121', acc: '#b0bec5' },
        { id: 'cherry', prim: '#3e2723', acc: '#ff8a65' }
    ];

    const cells = document.querySelectorAll('.cell');
    const statusDisplay = document.getElementById('status');
    const strikeLine = document.getElementById('strike-line');
    const winnerBanner = document.getElementById('winner-banner');
    const winnerText = document.getElementById('winner-text');
    const hintBtn = document.getElementById('btn-hint');
    const hintText = document.getElementById('hint-text');
    const watchAdBtn = document.getElementById('btn-watch-ad');
    const emojiContainer = document.getElementById('emoji-container');

    const winningConditions = [
        { indices: [0, 1, 2], class: 'strike-row-1' }, { indices: [3, 4, 5], class: 'strike-row-2' }, { indices: [6, 7, 8], class: 'strike-row-3' },
        { indices: [0, 3, 6], class: 'strike-col-1' }, { indices: [1, 4, 7], class: 'strike-col-2' }, { indices: [2, 5, 8], class: 'strike-col-3' },
        { indices: [0, 4, 8], class: 'strike-diag-1' }, { indices: [2, 4, 6], class: 'strike-diag-2' }
    ];

    window.onload = () => {
        const grid = document.getElementById('theme-grid');
        themes.forEach(t => {
            const opt = document.createElement('div');
            opt.className = 'theme-option';
            opt.dataset.id = t.id;
            opt.style.background = `linear-gradient(135deg, ${t.prim}, ${t.acc})`;
            opt.onclick = () => { playSfx('click'); applyTheme(t.id); };
            grid.appendChild(opt);
        });

        if(localStorage.getItem('ttt_dark') === 'true') toggleDarkMode();
    updateDarkModeUI(); // Refresh par UI set karne ke liye
        isSoundEnabled = localStorage.getItem('ttt_sound') !== 'false';
        updateSoundUI();

        applyTheme(localStorage.getItem('ttt_theme_id') || 'oak');
        setPattern(localStorage.getItem('ttt_pattern') || 'none');
        cells.forEach(c => c.addEventListener('click', handleCellClick));
        
        adTipsEarned = parseInt(localStorage.getItem('ttt_ad_tips') || '0');
        updateHintUI();
    };

    function playSfx(type) {
        if (!isSoundEnabled) return;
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
    
    if(isSoundEnabled) {
        showToast("Sound Enabled", "fa-solid fa-volume-high");
    } else {
        showToast("Sound Muted", "fa-solid fa-volume-xmark");
    }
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
    executeMove(index, currentPlayer);
    
    if (gameActive && gameMode === 'pva' && currentPlayer === PLAYER_O) {
        statusDisplay.innerText = "AI THINKING...";
        setTimeout(makeAIMove, 600);
    }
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
            if (moves[i].score > bestScore) { bestScore = moves[i].score; bestMove = i; }
        }
    } else {
        let bestScore = Infinity;
        for (let i = 0; i < moves.length; i++) {
            if (moves[i].score < bestScore) { bestScore = moves[i].score; bestMove = i; }
        }
    }
    return moves[bestMove];
}

function findBestImmediateMove(player) {
    for (let i = 0; i < 9; i++) {
        if (!board[i]) {
            board[i] = player;
            if (checkWin(board, player)) { board[i] = null; return i; }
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
    playSfx('click');
    
    // 1. Ad open karein (New Tab)
    const adLink = "https://www.effectivegatecpm.com/vgpnakrik2?key=29e9cc99dfa991493cfd9df2d6075655"; 
    window.open(adLink, '_blank');

    // 2. User ko batayein ki tip load ho rahi hai (Toast use karke)
    showToast("Ad Opened! Tip unlocking in 5s...", "fa-solid fa-clock");

    // 3. Bina screen block kiye background mein reward dein
    setTimeout(() => {
        adTipsEarned++;
        localStorage.setItem('ttt_ad_tips', adTipsEarned);
        updateHintUI();
        showToast("Tip Unlocked! Use it now.", "fa-solid fa-lightbulb");
    }, 5000); // 5 second ka wait
}
 

function closeAd() {
    playSfx('click');
    document.getElementById('ad-overlay').classList.remove('open');
    
    adTipsEarned++;
    localStorage.setItem('ttt_ad_tips', adTipsEarned);
    updateHintUI();
}

function triggerCelebration() {
    playSfx('celebration');
    
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 1000 };

    function randomInRange(min, max) {
        return Math.random() * (max - min) + min;
    }

    const interval = setInterval(function() {
        const timeLeft = animationEnd - Date.now();
        if (timeLeft <= 0) return clearInterval(interval);

        const particleCount = 50 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
        confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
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
        statusImg.src = 'https://static.vecteezy.com/system/resources/thumbnails/071/929/769/small/teal-red-cartoon-hands-business-handshake-3-d-icon-isolated-on-a-transparent-background-png.png'; // Rone wala PNG
    } else {
        playSfx('win');
        triggerCelebration(); 
        triggerHaptic('success');
        
        if (winner === PLAYER_X) {
            scores.x++;
            // Message Logic for Human vs Human
            if (gameMode === 'pvp') {
                winnerText.innerText = "PLAYER X WINS!";
            } else {
                winnerText.innerText = "YOU WIN!";
            }
            statusDisplay.innerText = "VICTORY!";
        } else {
            scores.o++;
            // Message Logic for Human vs Human
            if (gameMode === 'pvp') {
                winnerText.innerText = "PLAYER O WINS!";
            } else {
                winnerText.innerText = "AI WINS!";
            }
            statusDisplay.innerText = winner === PLAYER_O && gameMode === 'pva' ? "DEFEAT!" : "VICTORY!";
        }
        
        statusImg.src = 'https://static.vecteezy.com/system/resources/previews/053/292/692/non_2x/party-face-emoji-on-transparent-free-png.png'; // Chashme wala PNG
        strikeLine.className = `strike-line ${combo.class} active`;
        combo.indices.forEach(i => cells[i].classList.add('winning'));
    }
    
    container.appendChild(statusImg);
    document.getElementById('score-x').innerText = scores.x;
    document.getElementById('score-o').innerText = scores.o;
    document.getElementById('score-draw').innerText = scores.draws;
    setTimeout(() => winnerBanner.classList.add('visible'), 600);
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
    playSfx('click'); // Click sound bajega
    difficulty = level;
    
    // Sabhi difficulty buttons se active class hatana aur sahi button par lagana
    document.querySelectorAll('#diff-selector .seg-btn').forEach(b => {
        b.classList.toggle('active', b.id === `diff-${level}`);
    });

    // --- TOAST NOTIFICATION LOGIC ---
    // Font Awesome Icons ke saath
    if (level === 'easy') {
        showToast("Difficulty: EASY", "fa-solid fa-baby"); 
    } else if (level === 'medium') {
        showToast("Difficulty: MEDIUM", "fa-solid fa-user-gear"); 
    } else if (level === 'hard') {
        showToast("Difficulty: HARD", "fa-solid fa-skull"); 
    }

    restartGame(); // Game reset karne ke liye
}


function restartGame() {
    playSfx('click');
    board.fill(null); 
    gameActive = true; 
    currentPlayer = PLAYER_X;
    isTipActive = false; 
    tipSessionUsed = false;
    statusDisplay.innerText = gameMode === 'pva' ? "YOUR TURN (X)" : "PLAYER X'S TURN";
    cells.forEach(c => { c.innerHTML = ''; c.className = 'cell'; c.style.color = ''; });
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
    
    if(isDarkMode) {
        showToast("Dark Mode On", "fa-solid fa-moon");
    } else {
        showToast("Light Mode On", "fa-solid fa-sun");
    }
}

function updateDarkModeUI() {
    const icon = document.getElementById('dark-mode-icon'); // Check karein aapki HTML ID yahi hai
    const status = document.getElementById('dark-mode-status'); // Check karein aapki HTML ID yahi hai
    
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
    document.documentElement.style.setProperty('--primary-color', t.prim);
    document.documentElement.style.setProperty('--accent-color', t.acc);
    document.querySelectorAll('.theme-option').forEach(opt => opt.classList.toggle('selected', opt.dataset.id === id));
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
    toastIcon.className = iconClass; // Yahan Font Awesome ka icon class aayega
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2500);
}

// 1. Screen Shake Function
function triggerFeedback() {
    const container = document.querySelector('.game-container');
    container.classList.add('shake-effect');
    
    // 300ms baad animation remove kar dein
    setTimeout(() => {
        container.classList.remove('shake-effect');
    }, 300);
}

// 2. State Persistence (Save Game)
function saveGameData(data) {
    localStorage.setItem('game_state', JSON.stringify(data));
}

function loadGameData() {
    return JSON.parse(localStorage.getItem('game_state'));
}

// 3. Ad & Internet Handling
function updateOnlineStatus() {
    const adElements = document.querySelectorAll('.ad-unit');
    if (navigator.onLine) {
        adElements.forEach(el => el.style.display = 'block');
    } else {
        adElements.forEach(el => {
            el.style.display = 'none';
            // Optional: Yahan "No Internet" text dikha sakte hain
        });
    }
}

window.addEventListener('online', updateOnlineStatus);
window.addEventListener('offline', updateOnlineStatus);

// Tap Event Example
document.addEventListener('click', (e) => {
    if(e.target.classList.contains('cell')) {
        e.target.classList.add('cell-active');
        triggerFeedback();
        setTimeout(() => e.target.classList.remove('cell-active'), 500);
    }
});

