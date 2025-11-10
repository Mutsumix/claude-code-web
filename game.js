// ゲーム設定
const COLS = 13;  // 横13マス
const ROWS = 20;
const BLOCK_SIZE = 20;
const CLEAR_REQUIREMENT = 7;  // 横に7個繋がったら消える

// Canvas取得
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('nextCanvas');
const nextCtx = nextCanvas.getContext('2d');

// ゲーム状態
let board = [];
let score = 0;
let level = 1;
let lines = 0;
let gameOver = false;
let isPaused = false;
let gameLoop = null;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;

// 現在のピースと次のピース
let currentPiece = null;
let nextPiece = null;

// テトリミノの定義
const PIECES = {
    I: {
        shape: [
            [0, 0, 0, 0],
            [1, 1, 1, 1],
            [0, 0, 0, 0],
            [0, 0, 0, 0]
        ],
        color: '#00f0f0'
    },
    O: {
        shape: [
            [1, 1],
            [1, 1]
        ],
        color: '#f0f000'
    },
    T: {
        shape: [
            [0, 1, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#a000f0'
    },
    S: {
        shape: [
            [0, 1, 1],
            [1, 1, 0],
            [0, 0, 0]
        ],
        color: '#00f000'
    },
    Z: {
        shape: [
            [1, 1, 0],
            [0, 1, 1],
            [0, 0, 0]
        ],
        color: '#f00000'
    },
    J: {
        shape: [
            [1, 0, 0],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#0000f0'
    },
    L: {
        shape: [
            [0, 0, 1],
            [1, 1, 1],
            [0, 0, 0]
        ],
        color: '#f0a000'
    }
};

// ボード初期化
function createBoard() {
    board = Array(ROWS).fill(null).map(() => Array(COLS).fill(0));
}

// ランダムなピースを生成
function randomPiece() {
    const pieces = Object.keys(PIECES);
    const key = pieces[Math.floor(Math.random() * pieces.length)];
    const piece = PIECES[key];

    return {
        shape: piece.shape,
        color: piece.color,
        x: Math.floor(COLS / 2) - Math.floor(piece.shape[0].length / 2),
        y: 0
    };
}

// ピースを描画
function drawPiece(piece, context, offsetX = 0, offsetY = 0) {
    piece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) {
                context.fillStyle = piece.color;
                context.fillRect(
                    (piece.x + x + offsetX) * BLOCK_SIZE,
                    (piece.y + y + offsetY) * BLOCK_SIZE,
                    BLOCK_SIZE - 1,
                    BLOCK_SIZE - 1
                );

                // 立体感を出す
                context.strokeStyle = '#fff';
                context.lineWidth = 2;
                context.strokeRect(
                    (piece.x + x + offsetX) * BLOCK_SIZE,
                    (piece.y + y + offsetY) * BLOCK_SIZE,
                    BLOCK_SIZE - 1,
                    BLOCK_SIZE - 1
                );
            }
        });
    });
}

// 次のピースを描画
function drawNextPiece() {
    nextCtx.fillStyle = '#000';
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);

    if (nextPiece) {
        const tempPiece = {
            shape: nextPiece.shape,
            color: nextPiece.color,
            x: Math.floor((6 - nextPiece.shape[0].length) / 2),
            y: Math.floor((6 - nextPiece.shape.length) / 2)
        };

        tempPiece.shape.forEach((row, y) => {
            row.forEach((value, x) => {
                if (value) {
                    nextCtx.fillStyle = tempPiece.color;
                    nextCtx.fillRect(
                        (tempPiece.x + x) * BLOCK_SIZE,
                        (tempPiece.y + y) * BLOCK_SIZE,
                        BLOCK_SIZE - 1,
                        BLOCK_SIZE - 1
                    );

                    nextCtx.strokeStyle = '#fff';
                    nextCtx.lineWidth = 2;
                    nextCtx.strokeRect(
                        (tempPiece.x + x) * BLOCK_SIZE,
                        (tempPiece.y + y) * BLOCK_SIZE,
                        BLOCK_SIZE - 1,
                        BLOCK_SIZE - 1
                    );
                }
            });
        });
    }
}

// ボードを描画
function drawBoard() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    board.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) {
                ctx.fillStyle = value;
                ctx.fillRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE - 1, BLOCK_SIZE - 1);

                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.strokeRect(x * BLOCK_SIZE, y * BLOCK_SIZE, BLOCK_SIZE - 1, BLOCK_SIZE - 1);
            }
        });
    });
}

// 衝突判定
function collide(piece) {
    for (let y = 0; y < piece.shape.length; y++) {
        for (let x = 0; x < piece.shape[y].length; x++) {
            if (piece.shape[y][x]) {
                const newX = piece.x + x;
                const newY = piece.y + y;

                if (newX < 0 || newX >= COLS || newY >= ROWS) {
                    return true;
                }

                if (newY >= 0 && board[newY][newX]) {
                    return true;
                }
            }
        }
    }
    return false;
}

// ピースを固定
function mergePiece() {
    currentPiece.shape.forEach((row, y) => {
        row.forEach((value, x) => {
            if (value) {
                const boardY = currentPiece.y + y;
                const boardX = currentPiece.x + x;
                if (boardY >= 0 && boardY < ROWS && boardX >= 0 && boardX < COLS) {
                    board[boardY][boardX] = currentPiece.color;
                }
            }
        });
    });
}

// 行削除のチェック（横に7個以上繋がっているかチェック）
function clearLines() {
    let linesCleared = 0;

    for (let y = ROWS - 1; y >= 0; y--) {
        // 横に連続したブロックを数える
        let consecutiveCount = 0;
        let maxConsecutive = 0;

        for (let x = 0; x < COLS; x++) {
            if (board[y][x]) {
                consecutiveCount++;
                maxConsecutive = Math.max(maxConsecutive, consecutiveCount);
            } else {
                consecutiveCount = 0;
            }
        }

        // 7個以上繋がっている場合、その行を削除
        if (maxConsecutive >= CLEAR_REQUIREMENT) {
            board.splice(y, 1);
            board.unshift(Array(COLS).fill(0));
            linesCleared++;
            y++; // 削除した行をもう一度チェック
        }
    }

    if (linesCleared > 0) {
        lines += linesCleared;
        // スコア計算
        const points = [0, 100, 300, 500, 800];
        score += points[Math.min(linesCleared, 4)] * level;

        // レベルアップ（10行ごと）
        level = Math.floor(lines / 10) + 1;
        dropInterval = Math.max(100, 1000 - (level - 1) * 100);

        updateScore();
    }
}

// スコア更新
function updateScore() {
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
}

// ピースを回転
function rotate(piece) {
    const newShape = [];
    const size = piece.shape.length;

    for (let y = 0; y < size; y++) {
        newShape[y] = [];
        for (let x = 0; x < size; x++) {
            newShape[y][x] = piece.shape[size - 1 - x][y];
        }
    }

    return newShape;
}

// ピースを下に移動
function drop() {
    currentPiece.y++;
    if (collide(currentPiece)) {
        currentPiece.y--;
        mergePiece();
        clearLines();

        // 次のピースを生成
        currentPiece = nextPiece;
        nextPiece = randomPiece();
        drawNextPiece();

        if (collide(currentPiece)) {
            endGame();
        }
    }
    dropCounter = 0;
}

// ゲームオーバー
function endGame() {
    gameOver = true;
    cancelAnimationFrame(gameLoop);
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOver').classList.add('show');
}

// ゲームループ
function update(time = 0) {
    if (gameOver || isPaused) return;

    const deltaTime = time - lastTime;
    lastTime = time;
    dropCounter += deltaTime;

    if (dropCounter > dropInterval) {
        drop();
    }

    draw();
    gameLoop = requestAnimationFrame(update);
}

// 描画
function draw() {
    drawBoard();
    if (currentPiece) {
        drawPiece(currentPiece, ctx);
    }
}

// キー入力処理
document.addEventListener('keydown', event => {
    if (gameOver || isPaused) return;

    if (event.key === 'ArrowLeft') {
        currentPiece.x--;
        if (collide(currentPiece)) {
            currentPiece.x++;
        }
    } else if (event.key === 'ArrowRight') {
        currentPiece.x++;
        if (collide(currentPiece)) {
            currentPiece.x--;
        }
    } else if (event.key === 'ArrowDown') {
        drop();
    } else if (event.key === 'ArrowUp') {
        const originalShape = currentPiece.shape;
        currentPiece.shape = rotate(currentPiece);

        if (collide(currentPiece)) {
            currentPiece.shape = originalShape;
        }
    } else if (event.key === ' ') {
        event.preventDefault();
        // ハードドロップ
        while (!collide({ ...currentPiece, y: currentPiece.y + 1 })) {
            currentPiece.y++;
        }
        drop();
    }

    draw();
});

// ゲーム開始
document.getElementById('startBtn').addEventListener('click', () => {
    if (!gameLoop || gameOver) {
        createBoard();
        score = 0;
        level = 1;
        lines = 0;
        gameOver = false;
        isPaused = false;
        dropCounter = 0;
        dropInterval = 1000;

        currentPiece = randomPiece();
        nextPiece = randomPiece();

        updateScore();
        drawNextPiece();
        document.getElementById('gameOver').classList.remove('show');

        lastTime = 0;
        gameLoop = requestAnimationFrame(update);
    }
});

// 一時停止
document.getElementById('pauseBtn').addEventListener('click', () => {
    if (!gameOver) {
        isPaused = !isPaused;
        document.getElementById('pauseBtn').textContent = isPaused ? '再開' : '一時停止';

        if (!isPaused) {
            lastTime = performance.now();
            gameLoop = requestAnimationFrame(update);
        }
    }
});

// 初期化
createBoard();
drawBoard();
drawNextPiece();
