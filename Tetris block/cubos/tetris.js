
const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

// Piezas del Tetris
const PIECES = {
    I: {
        shape: [[0,0,0,0], [1,1,1,1], [0,0,0,0], [0,0,0,0]],
        color: '#efefef'
    },
    O: {
        shape: [[1,1], [1,1]],
        color: '#e6e611'
    },
    T: {
        shape: [[0,1,0], [1,1,1], [0,0,0]],
        color: '#9217d0'
    },
    S: {
        shape: [[0,1,1], [1,1,0], [0,0,0]],
        color: '#5ade08'
    },
    Z: {
        shape: [[1,1,0], [0,1,1], [0,0,0]],
        color: '#de0d0d'
    },
    J: {
        shape: [[1,0,0], [1,1,1], [0,0,0]],
        color: '#4941dd'
    },
    L: {
        shape: [[0,0,1], [1,1,1], [0,0,0]],
        color: '#f1a817'
    }
};

const PIECE_NAMES = Object.keys(PIECES);

// Estado del juego
let board = [];
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let paused = false;
let dropInterval = 1000;
let dropCounter = 0;
let lastTime = 0;
let animationId = null;
let gameStarted = false;

function createBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function createPiece() {
    const name = PIECE_NAMES[Math.floor(Math.random() * PIECE_NAMES.length)];
    const piece = PIECES[name];
    return {
        shape: piece.shape.map(row => [...row]),
        color: piece.color,
        x: Math.floor(COLS / 2) - Math.ceil(piece.shape[0].length / 2),
        y: 0
    };
}

function rotate(matrix) {
    const N = matrix.length;
    const result = Array.from({ length: N }, () => Array(N).fill(0));
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            result[x][N - 1 - y] = matrix[y][x];
        }
    }
    return result;
}

function checkCollision(piece, board) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x]) {
                const newX = piece.x + x;
                const newY = piece.y + y;
                if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
                if (newY >= 0 && board[newY][newX]) return true;
            }
        }
    }
    return false;
}

function mergePiece(piece, board) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x] && piece.y + y >= 0) {
                board[piece.y + y][piece.x + x] = piece.color;
            }
        }
    }
}

function clearLines() {
    let linesCleared = 0;
    for (let y = ROWS - 1; y >= 0; y--) {
        let rowComplete = true;
        for (let x = 0; x < COLS; x++) {
            if (!board[y][x]) {
                rowComplete = false;
                break;
            }
        }
        if (rowComplete) {
            linesCleared++;
            board.splice(y, 1);
            board.unshift(Array(COLS).fill(null));
            y++;
        }
    }
    if (linesCleared > 0) {
        const points = [0, 100, 300, 500, 800];
        score += points[linesCleared] * level;
        lines += linesCleared;
        const newLevel = Math.min(10, Math.floor(lines / 10) + 1);
        if (newLevel !== level) {
            level = newLevel;
            dropInterval = Math.max(100, 1000 - (level - 1) * 90);
        }
        updateUI();
    }
}

function spawnPiece() {
    currentPiece = nextPiece;
    nextPiece = createPiece();
    drawNextPiece();
    if (checkCollision(currentPiece, board)) {
        gameOver = true;
        showOverlay('GAME OVER', `Puntuación final: ${score}`);
    }
}

function moveDown() {
    if (!currentPiece || gameOver || paused) return;
    currentPiece.y++;
    if (checkCollision(currentPiece, board)) {
        currentPiece.y--;
        mergePiece(currentPiece, board);
        clearLines();
        spawnPiece();
    }
    dropCounter = 0;
}

function hardDrop() {
    if (!currentPiece || gameOver || paused) return;
    while (!checkCollision(currentPiece, board)) {
        currentPiece.y++;
    }
    currentPiece.y--;
    mergePiece(currentPiece, board);
    clearLines();
    spawnPiece();
    dropCounter = 0;
}

function moveHorizontal(direction) {
    if (!currentPiece || gameOver || paused) return;
    currentPiece.x += direction;
    if (checkCollision(currentPiece, board)) {
        currentPiece.x -= direction;
    }
}

function rotatePiece() {
    if (!currentPiece || gameOver || paused) return;
    const originalShape = currentPiece.shape;
    currentPiece.shape = rotate(currentPiece.shape);
    let offset = 0;
    while (checkCollision(currentPiece, board)) {
        currentPiece.x += offset >= 0 ? -offset : -offset;
        offset = offset >= 0 ? -(offset + 1) : -offset;
        if (Math.abs(offset) > 2) {
            currentPiece.shape = originalShape;
            currentPiece.x -= offset;
            return;
        }
    }
}

function drawBlock(context, x, y, color, size = BLOCK_SIZE) {
    context.fillStyle = color;
    context.fillRect(x * size, y * size, size, size);
    context.fillStyle = 'rgba(255, 255, 255, 0.3)';
    context.fillRect(x * size, y * size, size, size / 4);
    context.fillRect(x * size, y * size, size / 4, size);
    context.fillStyle = 'rgba(0, 0, 0, 0.4)';
    context.fillRect(x * size + size - size / 5, y * size, size / 5, size);
    context.fillRect(x * size, y * size + size - size / 5, size, size / 5);
    context.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    context.lineWidth = 2;
    context.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
    ctx.fillStyle = '#0a0a0a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
        ctx.beginPath();
        ctx.moveTo(x * BLOCK_SIZE, 0);
        ctx.lineTo(x * BLOCK_SIZE, ROWS * BLOCK_SIZE);
        ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
        ctx.beginPath();
        ctx.moveTo(0, y * BLOCK_SIZE);
        ctx.lineTo(COLS * BLOCK_SIZE, y * BLOCK_SIZE);
        ctx.stroke();
    }
    for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
            if (board[y][x]) {
                drawBlock(ctx, x, y, board[y][x]);
            }
        }
    }
    if (currentPiece && !gameOver) {
        const ghost = { ...currentPiece, shape: currentPiece.shape, y: currentPiece.y };
        while (!checkCollision(ghost, board)) {
            ghost.y++;
        }
        ghost.y--;
        ctx.globalAlpha = 0.2;
        for (let y = 0; y < ghost.shape.length; y++) {
            for (let x = 0; x < ghost.shape[y].length; x++) {
                if (ghost.shape[y][x]) {
                    drawBlock(ctx, ghost.x + x, ghost.y + y, ghost.color);
                }
            }
        }
        ctx.globalAlpha = 1;
        for (let y = 0; y < currentPiece.shape.length; y++) {
            for (let x = 0; x < currentPiece.shape[y].length; x++) {
                if (currentPiece.shape[y][x] && currentPiece.y + y >= 0) {
                    drawBlock(ctx, currentPiece.x + x, currentPiece.y + y, currentPiece.color);
                }
            }
        }
    }
}

function drawNextPiece() {
    nextCtx.fillStyle = '#0a0a0a';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
    const blockSize = 25;
    const shape = nextPiece.shape;
    const offsetX = (nextCanvas.width / blockSize - shape[0].length) / 2;
    const offsetY = (nextCanvas.height / blockSize - shape.length) / 2;
    for (let y = 0; y < shape.length; y++) {
        for (let x = 0; x < shape[y].length; x++) {
            if (shape[y][x]) {
                drawBlock(nextCtx, offsetX + x, offsetY + y, nextPiece.color, blockSize);
            }
        }
    }
}

function updateUI() {
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
    document.getElementById('lines').textContent = lines;
    const linesInCurrentLevel = lines % 10;
    const progress = (linesInCurrentLevel / 10) * 100;
    document.getElementById('levelProgress').style.width = progress + '%';
}

function showOverlay(title, message) {
    document.getElementById('overlayTitle').textContent = title;
    document.getElementById('overlayMessage').textContent = message;
    document.getElementById('overlay').style.display = 'block';
}

function hideOverlay() {
    document.getElementById('overlay').style.display = 'none';
}

function gameLoop(time = 0) {
    if (!gameStarted) return;
    const delta = time - lastTime;
    lastTime = time;
    if (!gameOver && !paused) {
        dropCounter += delta;
        if (dropCounter > dropInterval) {
            moveDown();
        }
    }
    drawBoard();
    animationId = requestAnimationFrame(gameLoop);
}

document.addEventListener('keydown', (e) => {
    if (!gameStarted || gameOver) return;
    if (e.key === 'p' || e.key === 'P') {
        paused = !paused;
        if (paused) {
            showOverlay('PAUSA', 'Presiona P para continuar');
        } else {
            hideOverlay();
        }
        e.preventDefault();
        return;
    }
    if (paused) return;
    switch (e.key) {
        case 'ArrowLeft':
            moveHorizontal(-1);
            e.preventDefault();
            break;
        case 'ArrowRight':
            moveHorizontal(1);
            e.preventDefault();
            break;
        case 'ArrowDown':
            moveDown();
            score += 1;
            updateUI();
            e.preventDefault();
            break;
        case 'ArrowUp':
            rotatePiece();
            e.preventDefault();
            break;
        case ' ':
            hardDrop();
            e.preventDefault();
            break;
    }
});

function restartGame() {
    board = createBoard();
    score = 0;
    level = 1;
    lines = 0;
    gameOver = false;
    paused = false;
    dropInterval = 1000;
    dropCounter = 0;
    lastTime = 0;
    gameStarted = true;
    nextPiece = createPiece();
    spawnPiece();
    updateUI();
    hideOverlay();
    if (animationId) {
        cancelAnimationFrame(animationId);
    }
    canvas.focus();
    animationId = requestAnimationFrame(gameLoop);
}

window.addEventListener('load', () => {
    restartGame();
});



