document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    // 오버레이 및 버튼 요소
    const startScreen = document.getElementById('start-screen');
    const stageClearScreen = document.getElementById('stage-clear-screen');
    const gameOverScreen = document.getElementById('game-over-screen');
    const startButton = document.getElementById('start-button');
    const nextStageButton = document.getElementById('next-stage-button');
    const restartButton = document.getElementById('restart-button');

    // 게임 정보 표시 요소
    const scoreDisplay = document.getElementById('score');
    const stageDisplay = document.getElementById('stage');
    const livesDisplay = document.getElementById('lives');

    // 게임 상태 변수
    let score = 0;
    let lives = 3;
    let stage = 1;
    let gameState = 'start'; // 'start', 'playing', 'stageClear', 'gameOver'

    // 공 관련 변수
    let ball = {
        x: canvas.width / 2,
        y: canvas.height - 30,
        dx: 4,
        dy: -4,
        radius: 10,
        speed: 4
    };

    // 패들 관련 변수
    let paddle = {
        height: 15,
        width: 100,
        x: (canvas.width - 100) / 2
    };

    // 벽돌 관련 변수
    const brick = {
        rowCount: 5,
        columnCount: 9,
        width: 75,
        height: 20,
        padding: 10,
        offsetTop: 40,
        offsetLeft: 30
    };
    let bricks = [];

    // 조작 관련 변수
    let rightPressed = false;
    let leftPressed = false;

    // --- 이벤트 리스너 설정 ---
    document.addEventListener('keydown', keyDownHandler);
    document.addEventListener('keyup', keyUpHandler);
    document.addEventListener('mousemove', mouseMoveHandler);
    startButton.addEventListener('click', startGame);
    nextStageButton.addEventListener('click', nextStage);
    restartButton.addEventListener('click', restartGame);

    // --- 조작 핸들러 ---
    function keyDownHandler(e) {
        if (e.key === 'Right' || e.key === 'ArrowRight') {
            rightPressed = true;
        } else if (e.key === 'Left' || e.key === 'ArrowLeft') {
            leftPressed = true;
        }
    }

    function keyUpHandler(e) {
        if (e.key === 'Right' || e.key === 'ArrowRight') {
            rightPressed = false;
        } else if (e.key === 'Left' || e.key === 'ArrowLeft') {
            leftPressed = false;
        }
    }

    function mouseMoveHandler(e) {
        const relativeX = e.clientX - canvas.offsetLeft;
        if (relativeX > 0 && relativeX < canvas.width) {
            paddle.x = relativeX - paddle.width / 2;
        }
    }
    
    // --- 게임 상태 관리 함수 ---
    function startGame() {
        resetGame(1, 3);
        gameState = 'playing';
        hideAllScreens();
        gameLoop();
    }

    function nextStage() {
        stage++;
        resetForNewStage();
        gameState = 'playing';
        hideAllScreens();
        gameLoop(); // BUG FIX: 게임 루프를 다시 시작하여 다음 스테이지 진행
    }

    function restartGame() {
        resetGame(1, 3);
        score = 0;
        updateGameInfo();
        gameState = 'playing';
        hideAllScreens();
        gameLoop(); // BUG FIX: 게임 루프를 다시 시작하여 게임 재시작
    }

    function showScreen(screen) {
        hideAllScreens();
        screen.style.display = 'flex';
    }

    function hideAllScreens() {
        startScreen.style.display = 'none';
        stageClearScreen.style.display = 'none';
        gameOverScreen.style.display = 'none';
    }

    // --- 그리기 함수 ---
    function drawBall() {
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFD700'; // 밝은 노란색/금색
        ctx.fill();
        ctx.closePath();
    }

    function drawPaddle() {
        ctx.beginPath();
        ctx.rect(paddle.x, canvas.height - paddle.height, paddle.width, paddle.height);
        ctx.fillStyle = '#0095DD';
        ctx.fill();
        ctx.closePath();
    }

    function drawBricks() {
        for (let c = 0; c < brick.columnCount; c++) {
            for (let r = 0; r < brick.rowCount; r++) {
                if (bricks[c][r].status > 0) {
                    const brickX = c * (brick.width + brick.padding) + brick.offsetLeft;
                    const brickY = r * (brick.height + brick.padding) + brick.offsetTop;
                    bricks[c][r].x = brickX;
                    bricks[c][r].y = brickY;
                    ctx.beginPath();
                    ctx.rect(brickX, brickY, brick.width, brick.height);
                    
                    // 벽돌 종류에 따라 색상 변경
                    switch(bricks[c][r].type) {
                        case 'strong':
                            ctx.fillStyle = bricks[c][r].status === 2 ? '#B22222' : '#CD5C5C'; // 내구도에 따라 색상 변경
                            break;
                        case 'unbreakable':
                            ctx.fillStyle = '#808080'; // 회색
                            break;
                        case 'item':
                            ctx.fillStyle = '#9400D3'; // 보라색
                            break;
                        default: // normal
                            ctx.fillStyle = '#4CAF50'; // 초록색
                    }
                    
                    ctx.fill();
                    ctx.closePath();
                }
            }
        }
    }
    
    // --- 게임 로직 함수 ---
    function createBricks() {
        bricks = [];
        const stageLayout = getStageLayout(stage);
        brick.rowCount = stageLayout.length;
        brick.columnCount = stageLayout[0].length;

        for (let c = 0; c < brick.columnCount; c++) {
            bricks[c] = [];
            for (let r = 0; r < brick.rowCount; r++) {
                const brickType = stageLayout[r][c];
                let status = 0;
                let type = 'normal';

                switch(brickType) {
                    case 1: // Normal
                        status = 1;
                        type = 'normal';
                        break;
                    case 2: // Strong
                        status = 2;
                        type = 'strong';
                        break;
                    case 3: // Item
                        status = 1;
                        type = 'item';
                        break;
                    case 4: // Unbreakable
                        status = 1;
                        type = 'unbreakable';
                        break;
                    default: // Empty
                        status = 0;
                        type = 'empty';
                }
                bricks[c][r] = { x: 0, y: 0, status: status, type: type };
            }
        }
    }

    function getStageLayout(level) {
        // 간단한 스테이지 레이아웃 예시
        const layouts = [
            // Stage 1
            [
                [1,1,1,1,1,1,1,1,1],
                [1,1,1,1,1,1,1,1,1],
                [0,0,1,1,3,1,1,0,0],
                [0,0,0,1,1,1,0,0,0],
            ],
            // Stage 2
            [
                [2,2,2,2,2,2,2,2,2],
                [1,1,1,1,4,1,1,1,1],
                [1,1,0,3,0,3,0,1,1],
                [0,1,1,1,1,1,1,1,0],
                [0,0,1,1,1,1,1,0,0],
            ],
            // Stage 3
             [
                [4,4,4,1,3,1,4,4,4],
                [4,2,1,1,1,1,1,2,4],
                [1,1,1,0,0,0,1,1,1],
                [2,0,2,0,2,0,2,0,2],
                [1,3,1,0,0,0,1,3,1],
            ]
        ];
        return layouts[(level - 1) % layouts.length]; // 스테이지가 많아지면 반복
    }

    function collisionDetection() {
        for (let c = 0; c < brick.columnCount; c++) {
            for (let r = 0; r < brick.rowCount; r++) {
                const b = bricks[c][r];
                if (b.status > 0) {
                    // BUG FIX: 공의 중심점이 아닌, 공의 반지름을 포함한 경계로 충돌을 감지하도록 수정
                    if (ball.x + ball.radius > b.x && 
                        ball.x - ball.radius < b.x + brick.width && 
                        ball.y + ball.radius > b.y && 
                        ball.y - ball.radius < b.y + brick.height) {
                        
                        ball.dy = -ball.dy;
                        if (b.type !== 'unbreakable') {
                            b.status--;
                            if (b.status === 0) {
                                score += 10;
                            }
                        }
                        return; // 한 번에 하나의 벽돌만 충돌 처리
                    }
                }
            }
        }
    }

    function updateGameInfo() {
        scoreDisplay.textContent = score;
        stageDisplay.textContent = stage;
        livesDisplay.textContent = lives;
    }

    function checkStageClear() {
        for (let c = 0; c < brick.columnCount; c++) {
            for (let r = 0; r < brick.rowCount; r++) {
                const b = bricks[c][r];
                if (b.status > 0 && b.type !== 'unbreakable') {
                    return false; // 아직 깰 벽돌이 남음
                }
            }
        }
        return true;
    }
    
    function resetBallAndPaddle() {
        ball.x = canvas.width / 2;
        ball.y = canvas.height - 30;
        // 공의 방향을 랜덤하게 설정하여 재시작 시 단조로움 방지
        ball.dx = ball.speed * (Math.random() > 0.5 ? 1 : -1);
        ball.dy = -ball.speed;
        paddle.x = (canvas.width - paddle.width) / 2;
    }
    
    function resetForNewStage() {
        createBricks();
        resetBallAndPaddle();
        // 공 속도 점진적 증가
        ball.speed += 0.5;
    }

    function resetGame(startStage, startLives) {
        stage = startStage;
        lives = startLives;
        score = 0;
        ball.speed = 4;
        resetForNewStage();
        updateGameInfo();
    }

    // --- 메인 게임 루프 ---
    function gameLoop() {
        if (gameState !== 'playing') {
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        drawBricks();
        drawBall();
        drawPaddle();
        collisionDetection();
        updateGameInfo();

        // 공 움직임
        ball.x += ball.dx;
        ball.y += ball.dy;

        // 벽 충돌 (좌/우)
        if (ball.x + ball.dx > canvas.width - ball.radius || ball.x + ball.dx < ball.radius) {
            ball.dx = -ball.dx;
        }
        // 벽 충돌 (상)
        if (ball.y + ball.dy < ball.radius) {
            ball.dy = -ball.dy;
        } 
        // 바닥 충돌
        else if (ball.y + ball.dy > canvas.height - ball.radius) {
            // 패들에 맞았는지 확인
            if (ball.x > paddle.x && ball.x < paddle.x + paddle.width) {
                ball.dy = -ball.dy;
                // 패들의 어느 부분에 맞았는지에 따라 각도 조절 (옵션)
                let collidePoint = (ball.x - (paddle.x + paddle.width / 2)) / (paddle.width / 2);
                ball.dx = collidePoint * 5;
            } else {
                lives--;
                if (lives <= 0) {
                    gameState = 'gameOver';
                    showScreen(gameOverScreen);
                } else {
                    resetBallAndPaddle();
                }
            }
        }

        // 패들 움직임
        if (rightPressed && paddle.x < canvas.width - paddle.width) {
            paddle.x += 7;
        } else if (leftPressed && paddle.x > 0) {
            paddle.x -= 7;
        }

        // 스테이지 클리어 확인
        if (checkStageClear()) {
            gameState = 'stageClear';
            showScreen(stageClearScreen);
        }

        requestAnimationFrame(gameLoop);
    }

    // 초기 화면 표시
    showScreen(startScreen);
});
