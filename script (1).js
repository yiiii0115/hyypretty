document.addEventListener('DOMContentLoaded', () => {
    const gridContainer = document.getElementById('game-board');
    const scoreDisplay = document.getElementById('score');
    const bestScoreDisplay = document.getElementById('best-score');
    const messageDisplay = document.getElementById('game-message');
    const newGameBtn = document.getElementById('new-game-btn');
    
    // Mini-game elements
    const miniGameOverlay = document.getElementById('mini-game-overlay');
    const miniGameCanvas = document.getElementById('miniGameCanvas');
    const miniGameCtx = miniGameCanvas.getContext('2d');
    const miniGameScoreDisplay = document.getElementById('miniGameScore');
    const miniGameMissesDisplay = document.getElementById('miniGameMisses');
    const miniGameStartBtn = document.getElementById('miniGameStartBtn');
    const miniGameCloseBtn = document.getElementById('miniGameCloseBtn');
    const miniGameStats = document.getElementById('mini-game-stats');
    const miniGameResults = document.getElementById('mini-game-results');
    const finalItemsSpan = document.getElementById('finalItems');
    const bonusScoreSpan = document.getElementById('bonusScore');

    let score = 0;
    let bestScore = localStorage.getItem('bestScore') || 0;
    bestScoreDisplay.textContent = bestScore;
    let grid = Array(16).fill(0);
    let mergedTiles = []; // Track merged tiles for animation
    let game2048Active = true; // Flag to control 2048 game state
    let starPosition = null; // New: Position of the star object on the 2048 grid

    let miniGameActive = false;
    let miniGamePlayer;
    let miniGameFallingObjects = [];
    let miniGameBombs = []; 
    let miniGameScore = 0;
    let miniGameMisses = 0;
    let miniGameSpeed = 2;
    let miniGameFrame = 0;
    let miniGameLoopId;
    let countdownIntervalId; // To clear countdown
    let miniGameLevel = 1; 
    let miniGameTriggeredThisMove = false; 
    let triggeredMilestones = []; 
    let miniGameTotalCount = 0; 
    let miniGameItemsProcessed = 0; 
    const MAX_MINI_GAMES = 7; 
    const MINI_GAME_ITEMS_LIMIT = 7; 

    const MAX_MISSES = 3;
    const MINI_GAME_SCORE_TARGET = 1000; // Unreachable score target to rely on item limit
    const BOMB_PENALTY = 5; 

    const MINI_GAME_LEVELS = [
        { speedMultiplier: 1, objectInterval: 60, bombInterval: 180 }, 
        { speedMultiplier: 1.2, objectInterval: 50, bombInterval: 150 }, 
        { speedMultiplier: 1.4, objectInterval: 40, bombInterval: 120 }, 
        { speedMultiplier: 1.6, objectInterval: 30, bombInterval: 90 }, 
        { speedMultiplier: 1.8, objectInterval: 20, bombInterval: 60 },
        { speedMultiplier: 2.0, objectInterval: 15, bombInterval: 50 },
        { speedMultiplier: 2.2, objectInterval: 12, bombInterval: 40 }
    ];

    // 2048 Game Functions
    function createBoard() {
        gridContainer.innerHTML = '';
        grid.forEach((value, index) => {
            const tile = document.createElement('div');
            tile.classList.add('tile');
            if (value > 0) {
                tile.textContent = value;
                tile.classList.add(`tile-${value}`);
            }
            if (index === starPosition) {
                tile.classList.add('star-tile');
                tile.textContent = '⭐';
            }
            if (mergedTiles.includes(index)) {
                tile.classList.add('tile-merged');
                setTimeout(() => {
                    tile.classList.remove('tile-merged');
                }, 200);
            }
            gridContainer.appendChild(tile);
        });
        scoreDisplay.textContent = score;
        if (score > bestScore) {
            bestScore = score;
            bestScoreDisplay.textContent = bestScore;
            localStorage.setItem('bestScore', bestScore);
        }
    }

    function generateTile() {
        const emptyIndices = grid.map((val, idx) => val === 0 ? idx : null).filter(val => val !== null);
        if (emptyIndices.length > 0) {
            const randomIndex = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
            grid[randomIndex] = Math.random() < 0.9 ? 2 : 4;
            createBoard();
            checkGameOver();
        }
    }

    function generateStar() {
        if (starPosition !== null || miniGameTotalCount >= MAX_MINI_GAMES) return; 
        const emptyIndices = grid.map((val, idx) => val === 0 ? idx : null).filter(val => val !== null);
        if (emptyIndices.length > 0) {
            const randomIndex = emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
            starPosition = randomIndex;
            createBoard();
        }
    }

    function slide(row) {
        let filteredRow = row.filter(num => num);
        let missing = 4 - filteredRow.length;
        let zeros = Array(missing).fill(0);
        return filteredRow.concat(zeros);
    }

    function combine(row) {
        let mergedLocalIndices = [];
        for (let i = 0; i < 3; i++) {
            if (row[i] !== 0 && row[i] === row[i + 1]) {
                row[i] *= 2;
                row[i + 1] = 0;
                score += row[i];
                mergedLocalIndices.push(i);
                if (row[i] >= 32 && !triggeredMilestones.includes(row[i])) {
                    miniGameTriggeredThisMove = true;
                    triggeredMilestones.push(row[i]);
                }
            }
        }
        return { newRow: row, mergedLocalIndices: mergedLocalIndices };
    }

    function move(direction) {
        if (!game2048Active) return;
        let moved = false;
        mergedTiles = [];
        miniGameTriggeredThisMove = false;
        const oldGrid = JSON.stringify(grid);

        if (direction === 'left') {
            for (let i = 0; i < 16; i += 4) {
                let row = grid.slice(i, i + 4);
                let result = combine(slide(row));
                let combined = slide(result.newRow);
                grid.splice(i, 4, ...combined);
                result.mergedLocalIndices.forEach(localIndex => mergedTiles.push(i + localIndex));
            }
        } else if (direction === 'right') {
            for (let i = 0; i < 16; i += 4) {
                let row = grid.slice(i, i + 4).reverse();
                let result = combine(slide(row));
                let combined = slide(result.newRow);
                grid.splice(i, 4, ...combined.reverse());
                result.mergedLocalIndices.forEach(localIndex => mergedTiles.push(i + (3 - localIndex)));
            }
        } else if (direction === 'up') {
            for (let i = 0; i < 4; i++) {
                let column = [grid[i], grid[i + 4], grid[i + 8], grid[i + 12]];
                let result = combine(slide(column));
                let combined = slide(result.newRow);
                for (let j = 0; j < 4; j++) grid[i + j * 4] = combined[j];
                result.mergedLocalIndices.forEach(localIndex => mergedTiles.push(i + localIndex * 4));
            }
        } else if (direction === 'down') {
            for (let i = 0; i < 4; i++) {
                let column = [grid[i], grid[i + 4], grid[i + 8], grid[i + 12]].reverse();
                let result = combine(slide(column));
                let combined = slide(result.newRow);
                for (let j = 0; j < 4; j++) grid[i + (3 - j) * 4] = combined[j];
                result.mergedLocalIndices.forEach(localIndex => mergedTiles.push(i + (3 - localIndex) * 4));
            }
        }

        if (JSON.stringify(grid) !== oldGrid) {
            moved = true;
            if (starPosition !== null && grid[starPosition] !== 0) {
                starPosition = null;
                showMiniGameOverlayAndCountdown();
                generateStar();
            }
            if (miniGameTriggeredThisMove) {
                showMiniGameOverlayAndCountdown();
            }
            generateTile();
        }
    }

    function control(e) {
        if (!game2048Active) return;
        if (e.keyCode >= 37 && e.keyCode <= 40) {
            e.preventDefault();
            if (e.keyCode === 37) move('left');
            else if (e.keyCode === 38) move('up');
            else if (e.keyCode === 39) move('right');
            else if (e.keyCode === 40) move('down');
        }
    }
    document.addEventListener('keydown', control);

    function checkGameOver() {
        if (!grid.includes(0)) {
            let canMove = false;
            for (let i = 0; i < 16; i++) {
                if (i % 4 !== 3 && grid[i] === grid[i + 1]) canMove = true;
                if (i < 12 && grid[i] === grid[i + 4]) canMove = true;
            }
            if (!canMove) {
                messageDisplay.textContent = 'Game Over!';
                messageDisplay.classList.add('countdown-message');
                game2048Active = false;
            }
        }
    }

    newGameBtn.addEventListener('click', () => {
        grid = Array(16).fill(0);
        score = 0;
        messageDisplay.textContent = '';
        messageDisplay.classList.remove('countdown-message');
        game2048Active = true;
        starPosition = null;
        triggeredMilestones = [];
        miniGameTotalCount = 0;
        generateTile();
        generateTile();
        generateStar();
    });

    // Mini-game Functions
    function initMiniGame() {
        miniGameCanvas.style.display = 'block';
        miniGameStats.style.display = 'block';
        miniGameResults.style.display = 'none';
        miniGameStartBtn.style.display = 'none';
        miniGameCloseBtn.style.display = 'none';

        miniGamePlayer = {
            x: miniGameCanvas.width / 2 - 20,
            y: miniGameCanvas.height - 30,
            width: 40,
            height: 20
        };
        miniGameFallingObjects = [];
        miniGameBombs = [];
        miniGameScore = 0;
        miniGameMisses = 0;
        miniGameFrame = 0;
        miniGameLevel = Math.min(miniGameTotalCount, MINI_GAME_LEVELS.length);
        miniGameItemsProcessed = 0;
        applyMiniGameLevelSettings();
        miniGameScoreDisplay.textContent = miniGameScore;
        miniGameMissesDisplay.textContent = miniGameMisses;
    }

    function applyMiniGameLevelSettings() {
        const levelConfig = MINI_GAME_LEVELS[miniGameLevel - 1] || MINI_GAME_LEVELS[0];
        miniGameSpeed = 2 * levelConfig.speedMultiplier;
    }

    function drawMiniGame() {
        miniGameCtx.clearRect(0, 0, miniGameCanvas.width, miniGameCanvas.height);
        miniGameCtx.strokeStyle = 'rgba(187, 173, 160, 0.1)';
        miniGameCtx.lineWidth = 1;
        for(let i=0; i<miniGameCanvas.width; i+=20) {
            miniGameCtx.beginPath(); miniGameCtx.moveTo(i,0); miniGameCtx.lineTo(i, miniGameCanvas.height); miniGameCtx.stroke();
        }
        for(let i=0; i<miniGameCanvas.height; i+=20) {
            miniGameCtx.beginPath(); miniGameCtx.moveTo(0,i); miniGameCtx.lineTo(miniGameCanvas.width, i); miniGameCtx.stroke();
        }

        const p = miniGamePlayer;
        let pGrd = miniGameCtx.createLinearGradient(p.x, p.y, p.x, p.y + p.height);
        pGrd.addColorStop(0, "#8f7a66");
        pGrd.addColorStop(1, "#7f6a56");
        miniGameCtx.fillStyle = pGrd;
        miniGameCtx.beginPath();
        if (miniGameCtx.roundRect) miniGameCtx.roundRect(p.x, p.y, p.width, p.height, 5);
        else miniGameCtx.rect(p.x, p.y, p.width, p.height);
        miniGameCtx.fill();
        miniGameCtx.strokeStyle = "#fff";
        miniGameCtx.lineWidth = 2;
        miniGameCtx.stroke();

        miniGameFallingObjects.forEach(obj => {
            miniGameCtx.fillStyle = '#f2b179';
            miniGameCtx.beginPath();
            if (miniGameCtx.roundRect) miniGameCtx.roundRect(obj.x, obj.y, obj.width, obj.height, 4);
            else miniGameCtx.rect(obj.x, obj.y, obj.width, obj.height);
            miniGameCtx.fill();
            miniGameCtx.strokeStyle = '#fff';
            miniGameCtx.lineWidth = 1;
            miniGameCtx.stroke();
            miniGameCtx.fillStyle = 'white';
            miniGameCtx.font = 'bold 14px Nunito';
            miniGameCtx.textAlign = 'center';
            miniGameCtx.textBaseline = 'middle';
            miniGameCtx.fillText(obj.value || '1', obj.x + obj.width / 2, obj.y + obj.height / 2);
        });

        miniGameBombs.forEach(bomb => {
            const centerX = bomb.x + bomb.width / 2;
            const centerY = bomb.y + bomb.height / 2;
            const radius = bomb.width / 2;
            miniGameCtx.fillStyle = '#333';
            miniGameCtx.beginPath();
            miniGameCtx.arc(centerX, centerY, radius, 0, Math.PI * 2);
            miniGameCtx.fill();
            miniGameCtx.strokeStyle = '#a0522d';
            miniGameCtx.lineWidth = 2;
            miniGameCtx.beginPath();
            miniGameCtx.moveTo(centerX, centerY - radius);
            miniGameCtx.quadraticCurveTo(centerX + 10, centerY - radius - 10, centerX + 5, centerY - radius - 15);
            miniGameCtx.stroke();
            miniGameCtx.fillStyle = 'orange';
            miniGameCtx.beginPath();
            miniGameCtx.arc(centerX + 5, centerY - radius - 15, 3, 0, Math.PI * 2);
            miniGameCtx.fill();
            miniGameCtx.fillStyle = 'rgba(255,255,255,0.2)';
            miniGameCtx.beginPath();
            miniGameCtx.arc(centerX - 4, centerY - 4, 3, 0, Math.PI * 2);
            miniGameCtx.fill();
        });
    }

    function updateMiniGame() {
        miniGameFrame++;
        const currentLevelConfig = MINI_GAME_LEVELS[miniGameLevel - 1] || MINI_GAME_LEVELS[0];

        if (miniGameFrame % currentLevelConfig.objectInterval === 0) {
            miniGameFallingObjects.push({
                x: Math.random() * (miniGameCanvas.width - 25),
                y: 0,
                width: 25,
                height: 25,
                value: Math.floor(Math.random() * 5) + 1,
                speed: miniGameSpeed + Math.random() * 1
            });
        }

        if (miniGameFrame % currentLevelConfig.bombInterval === 0) {
            miniGameBombs.push({
                x: Math.random() * (miniGameCanvas.width - 20),
                y: 0,
                width: 20,
                height: 20,
                speed: miniGameSpeed + Math.random() * 0.5
            });
        }

        for (let i = 0; i < miniGameFallingObjects.length; i++) {
            let obj = miniGameFallingObjects[i];
            obj.y += obj.speed;
            if (obj.y + obj.height > miniGamePlayer.y && obj.x + obj.width > miniGamePlayer.x && obj.x < miniGamePlayer.x + miniGamePlayer.width) {
                miniGameScore += obj.value;
                miniGameScoreDisplay.textContent = miniGameScore;
                miniGameFallingObjects.splice(i, 1);
                miniGameItemsProcessed++;
                i--;
            } else if (obj.y > miniGameCanvas.height) {
                miniGameMisses++;
                miniGameMissesDisplay.textContent = miniGameMisses;
                miniGameFallingObjects.splice(i, 1);
                miniGameItemsProcessed++;
                i--;
                if (miniGameMisses >= MAX_MISSES) endMiniGame();
            }
        }

        for (let i = 0; i < miniGameBombs.length; i++) {
            let bomb = miniGameBombs[i];
            bomb.y += bomb.speed;
            if (bomb.y + bomb.height > miniGamePlayer.y && bomb.x + bomb.width > miniGamePlayer.x && bomb.x < miniGamePlayer.x + miniGamePlayer.width) {
                miniGameScore -= BOMB_PENALTY;
                miniGameScoreDisplay.textContent = miniGameScore;
                miniGameBombs.splice(i, 1);
                miniGameItemsProcessed++;
                i--;
            } else if (bomb.y > miniGameCanvas.height) {
                miniGameBombs.splice(i, 1);
                miniGameItemsProcessed++;
                i--;
            }
        }

        if (miniGameItemsProcessed >= MINI_GAME_ITEMS_LIMIT) endMiniGame();
    }

    function miniGameLoop() {
        if (!miniGameActive) return;
        updateMiniGame();
        drawMiniGame();
        miniGameLoopId = requestAnimationFrame(miniGameLoop);
    }

    function showMiniGameOverlayAndCountdown() {
        if (miniGameTotalCount >= MAX_MINI_GAMES) return;
        miniGameTotalCount++;
        miniGameOverlay.classList.add('active');
        game2048Active = false;
        miniGameActive = false;
        messageDisplay.classList.add('countdown-message');
        messageDisplay.textContent = 'Mini-game starts in 5...';
        miniGameCanvas.style.display = 'block';
        miniGameStats.style.display = 'block';
        miniGameResults.style.display = 'none';

        let countdown = 5;
        countdownIntervalId = setInterval(() => {
            countdown--;
            if (countdown > 0) messageDisplay.textContent = `Mini-game starts in ${countdown}...`;
            else {
                clearInterval(countdownIntervalId);
                messageDisplay.textContent = '';
                messageDisplay.classList.remove('countdown-message');
                startActualMiniGame();
            }
        }, 1000);
    }

    function startActualMiniGame() {
        miniGameActive = true;
        initMiniGame();
        miniGameLoop();
    }

    function endMiniGame() {
        cancelAnimationFrame(miniGameLoopId);
        clearInterval(countdownIntervalId);
        miniGameActive = false;
        
        miniGameCanvas.style.display = 'none';
        miniGameStats.style.display = 'none';
        miniGameResults.style.display = 'block';
        miniGameStartBtn.style.display = 'inline-block';
        miniGameStartBtn.textContent = 'Play Again?';
        miniGameCloseBtn.style.display = 'inline-block';
        
        finalItemsSpan.textContent = miniGameItemsProcessed;
        bonusScoreSpan.textContent = miniGameScore * 10;
        
        score += miniGameScore * 10;
        createBoard();
    }

    function closeMiniGame() {
        miniGameOverlay.classList.remove('active');
        game2048Active = true;
        messageDisplay.textContent = '';
        messageDisplay.classList.remove('countdown-message');
        miniGameStartBtn.textContent = 'Start Mini-Game';
    }

    miniGameCanvas.addEventListener('mousemove', (e) => {
        if (miniGameActive) {
            let rect = miniGameCanvas.getBoundingClientRect();
            miniGamePlayer.x = e.clientX - rect.left - miniGamePlayer.width / 2;
            if (miniGamePlayer.x < 0) miniGamePlayer.x = 0;
            if (miniGamePlayer.x + miniGamePlayer.width > miniGameCanvas.width) miniGamePlayer.x = miniGameCanvas.width - miniGamePlayer.width;
        }
    });

    miniGameStartBtn.addEventListener('click', () => {
        clearInterval(countdownIntervalId);
        messageDisplay.textContent = '';
        messageDisplay.classList.remove('countdown-message');
        startActualMiniGame();
    });
    
    miniGameCloseBtn.addEventListener('click', closeMiniGame);

    generateTile();
    generateTile();
});
