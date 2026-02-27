const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 게임 상수 정의
const PADDLE_WIDTH = 120;
const PADDLE_HEIGHT = 15;
const PADDLE_Y_OFFSET = 20;
const BALL_RADIUS = 10;

// 패들 객체
const paddle = {
    x: (canvas.width - PADDLE_WIDTH) / 2,
    y: canvas.height - PADDLE_HEIGHT - PADDLE_Y_OFFSET,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    dx: 8
};

// 공 객체
const ball = {
    x: canvas.width / 2,
    y: paddle.y - BALL_RADIUS,
    radius: BALL_RADIUS,
    speed: 5,
    dx: 4,
    dy: -4
};

// 벽돌 관련 설정
const brickInfo = {
    rowCount: 5,
    columnCount: 9,
    width: 75,
    height: 20,
    padding: 10,
    offsetTop: 40,
    offsetLeft: 30
};

// 게임 상태 변수
let score = 0;
let lives = 3;
let bricks = [];
let rightPressed = false;
let leftPressed = false;

// 스테이지 초기화 함수
function resetBricks() {
    bricks = [];
    for (let c = 0; c < brickInfo.columnCount; c++) {
        bricks[c] = [];
        for (let r = 0; r < brickInfo.rowCount; r++) {
            // 간단한 스테이지 구성 (모두 일반 블록)
            bricks[c][r] = { x: 0, y: 0, status: 1 };
        }
    }
}
resetBricks();

// 키보드 이벤트 리스너
document.addEventListener('keydown', e => {
    if (e.key === 'Right' || e.key === 'ArrowRight') {
        rightPressed = true;
    } else if (e.key === 'Left' || e.key === 'ArrowLeft') {
        leftPressed = true;
    }
});

document.addEventListener('keyup', e => {
    if (e.key === 'Right' || e.key === 'ArrowRight') {
        rightPressed = false;
    } else if (e.key === 'Left' || e.key === 'ArrowLeft') {
        leftPressed = false;
    }
});

// 그리기 함수들
function drawBall() {
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.closePath();
}

function drawPaddle() {
    ctx.beginPath();
    ctx.rect(paddle.x, paddle.y, paddle.width, paddle.height);
    ctx.fillStyle = '#0095DD';
    ctx.fill();
    ctx.closePath();
}

function drawBricks() {
    for (let c = 0; c < brickInfo.columnCount; c++) {
        for (let r = 0; r < brickInfo.rowCount; r++) {
            if (bricks[c][r].status === 1) {
                const brickX = c * (brickInfo.width + brickInfo.padding) + brickInfo.offsetLeft;
                const brickY = r * (brickInfo.height + brickInfo.padding) + brickInfo.offsetTop;
                bricks[c][r].x = brickX;
                bricks[c][r].y = brickY;
                ctx.beginPath();
                ctx.rect(brickX, brickY, brickInfo.width, brickInfo.height);
                ctx.fillStyle = '#0095DD';
                ctx.fill();
                ctx.closePath();
            }
        }
    }
}

function drawScore() {
    ctx.font = '16px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText(`Score: ${score}`, 8, 20);
}

function drawLives() {
    ctx.font = '16px Arial';
    ctx.fillStyle = '#fff';
    ctx.fillText(`Lives: ${lives}`, canvas.width - 65, 20);
}

// 충돌 감지 함수
function collisionDetection() {
    for (let c = 0; c < brickInfo.columnCount; c++) {
        for (let r = 0; r < brickInfo.rowCount; r++) {
            const b = bricks[c][r];
            if (b.status === 1) {
                if (
                    ball.x > b.x &&
                    ball.x < b.x + brickInfo.width &&
                    ball.y > b.y &&
                    ball.y < b.y + brickInfo.height
                ) {
                    ball.dy = -ball.dy;
                    b.status = 0;
                    score++;
                    if (score === brickInfo.rowCount * brickInfo.columnCount) {
                        alert('STAGE CLEAR!');
                        document.location.reload();
                    }
                }
            }
        }
    }
}

// 공 위치 리셋
function resetBallAndPaddle() {
    ball.x = canvas.width / 2;
    ball.y = paddle.y - BALL_RADIUS;
    ball.dx = 4 * (Math.random() > 0.5 ? 1 : -1);
    ball.dy = -4;
    paddle.x = (canvas.width - paddle.width) / 2;
}

// 게임 업데이트 함수
function update() {
    // 패들 이동
    if (rightPressed && paddle.x < canvas.width - paddle.width) {
        paddle.x += paddle.dx;
    } else if (leftPressed && paddle.x > 0) {
        paddle.x -= paddle.dx;
    }

    // 공 이동
    ball.x += ball.dx;
    ball.y += ball.dy;

    // 벽 충돌 감지 (좌/우)
    if (ball.x + ball.dx > canvas.width - ball.radius || ball.x + ball.dx < ball.radius) {
        ball.dx = -ball.dx;
    }

    // 벽 충돌 감지 (상)
    if (ball.y + ball.dy < ball.radius) {
        ball.dy = -ball.dy;
    } else if (ball.y + ball.dy > canvas.height - ball.radius) {
        // 패들 충돌 감지
        if (ball.x > paddle.x && ball.x < paddle.x + paddle.width) {
            ball.dy = -ball.dy;
        } else {
            // 생명 감소
            lives--;
            if (!lives) {
                alert('GAME OVER');
                document.location.reload();
            } else {
                resetBallAndPaddle();
            }
        }
    }

    collisionDetection();
}

// 메인 그리기 및 게임 루프 함수
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBricks();
    drawPaddle();
    drawBall();
    drawScore();
    drawLives();
    
    update();

    requestAnimationFrame(draw);
}

draw();
