let score = 0;
let combo = 0;
let gameOver = false;
let time = 30;
let timer;
let lastGameMode = "";
let currentDuration = 30;

let player1Score = 0;
let player2Score = 0;
let versusRunning = false;

let leaderboardRealtimeChannel = null;
let realtimeRefreshTimer = null;

const bgMusic = document.getElementById("bgMusic");
const homeScreen = document.getElementById("homeScreen");
const soloMenu = document.getElementById("soloMenu");
const gameScreen = document.getElementById("gameScreen");
const versusMenu = document.getElementById("versusMenu");
const versusScreen = document.getElementById("versusScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const leaderboardScreen = document.getElementById("leaderboardScreen");

const btnSolo = document.getElementById("btnSolo");
const btnVersus = document.getElementById("btnVersus");
const btn30 = document.getElementById("btn30");
const btn60 = document.getElementById("btn60");
const btnVersusStart = document.getElementById("btnVersusStart");

const backFromSolo = document.getElementById("backFromSolo");
const backFromVersus = document.getElementById("backFromVersus");
const backToHome = document.getElementById("backToHome");
const backToHomeFromGameOver =
    document.getElementById("backToHomeFromGameOver");

const scoreElement = document.getElementById("score");
const timerElement = document.getElementById("timer");
const comboElement = document.getElementById("combo");
const questionElement = document.getElementById("question");
const choicesElement = document.getElementById("choices");
const bonusMessage = document.getElementById("bonusMessage");
const finalScore = document.getElementById("finalScore");
const playerName = document.getElementById("playerName");
const saveScore = document.getElementById("saveScore");
const soloSaveArea = document.getElementById("soloSaveArea");
const playAgain = document.getElementById("playAgain");

const homeLeaderboard30 =
    document.getElementById("homeLeaderboard30");

const homeLeaderboard60 =
    document.getElementById("homeLeaderboard60");

const gameLeaderboardList =
    document.getElementById("gameLeaderboardList");

const gameLeaderboardTitle =
    document.getElementById("gameLeaderboardTitle");

const leaderboard =
    document.getElementById("leaderboard");

const player1ScoreElement =
    document.getElementById("player1Score");

const player2ScoreElement =
    document.getElementById("player2Score");

const player1Question =
    document.getElementById("player1Question");

const player2Question =
    document.getElementById("player2Question");

const player1Choices =
    document.getElementById("player1Choices");

const player2Choices =
    document.getElementById("player2Choices");


async function getOnlineLeaderboard(mode) {
    try {
        const scores = await window.MathRushLeaderboard.list(mode);
        if (!Array.isArray(scores)) throw new Error("Invalid leaderboard response");
        return scores;
    } catch (error) {
        console.error("Could not load leaderboard:", error);
        return null;
    }
}

async function submitOnlineScore(name, scoreValue, mode) {
    try {
        await window.MathRushLeaderboard.submit(name, scoreValue, mode);
        return true;
    } catch (error) {
        console.error("Could not save score:", error);
        return false;
    }
}

async function refreshVisibleLeaderboards() {
    if (homeScreen.style.display === "flex") {
        await showHomeLeaderboards();
        return;
    }

    if (gameScreen.style.display === "flex") {
        await showGameLeaderboard();
        return;
    }

    if (leaderboardScreen.style.display === "flex") {
        await showLeaderboard();
    }
}


function hideAllScreens() {
    homeScreen.style.display = "none";
    soloMenu.style.display = "none";
    gameScreen.style.display = "none";
    versusMenu.style.display = "none";
    versusScreen.style.display = "none";
    gameOverScreen.style.display = "none";
    leaderboardScreen.style.display = "none";
}


function playMusic() {
    if (!bgMusic) {
        return;
    }

    bgMusic.currentTime = 0;
    bgMusic.play().catch(() => {});
}


function stopMusic() {
    if (!bgMusic) {
        return;
    }

    bgMusic.pause();
    bgMusic.currentTime = 0;
}


async function showHome() {
    clearInterval(timer);
    versusRunning = false;
    stopMusic();

    hideAllScreens();

    homeScreen.style.display = "flex";

    await showHomeLeaderboards();
}


btnSolo.addEventListener("click", () => {
    playMusic();

    hideAllScreens();

    soloMenu.style.display = "flex";
});


btnVersus.addEventListener("click", () => {
    playMusic();

    hideAllScreens();

    versusMenu.style.display = "flex";
});


backFromSolo.addEventListener("click", () => {
    showHome();
});


backFromVersus.addEventListener("click", () => {
    showHome();
});


backToHome.addEventListener("click", () => {
    showHome();
});


backToHomeFromGameOver.addEventListener(
    "click",
    () => {
        showHome();
    }
);


function generateQuestion() {
    const operators = ["+", "*", "-", "/"];
    const operator = operators[Math.floor(Math.random() * operators.length)];
    let number1 = 1 + Math.floor(Math.random() * 50);
    let number2 = 1 + Math.floor(Math.random() * 50);
    if (operator === "-" && number1 < number2) [number1, number2] = [number2, number1];
    if (operator === "/") {
        number2 = 1 + Math.floor(Math.random() * 10);
        number1 = number2 * (1 + Math.floor(Math.random() * 10));
    }
    const answer = operator === "+" ? number1 + number2 :
        operator === "-" ? number1 - number2 :
        operator === "*" ? number1 * number2 : number1 / number2;
    const choices = new Set([answer]);
    const spread = Math.max(4, Math.floor(answer * 0.1));
    while (choices.size < 3) {
        const offset = 1 + Math.floor(Math.random() * spread);
        const candidate = answer + (Math.random() < 0.5 ? -offset : offset);
        if (candidate >= 0) choices.add(candidate);
    }
    const shuffled = [...choices];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return { number1, number2, operator, answer, choices: shuffled };
}

function showQuestion(question) {
    choicesElement.innerHTML = "";

    questionElement.textContent =
        `${question.number1} ${question.operator} ${question.number2} = ?`;

    question.choices.forEach(choice => {
        const button =
            document.createElement("button");

        button.textContent = choice;

        button.addEventListener(
            "click",
            () => {
                if (gameOver) {
                    return;
                }

                const buttons =
                    choicesElement.querySelectorAll("button");

                buttons.forEach(btn => {
                    btn.disabled = true;
                });

                if (choice === question.answer) {
                    button.classList.add("correct");

                    combo++;

                    if (combo >= 10) {
                        score += 3;

                        if (combo === 10) {
                            showBonus(
                                "⚡ COMBO 10! +3 SCORE"
                            );
                        }
                    } else if (combo >= 5) {
                        score += 2;

                        if (combo === 5) {
                            showBonus(
                                "🔥 COMBO 5! +2 SCORE"
                            );
                        }
                    } else {
                        score += 1;
                    }

                    scoreElement.textContent =
                        `Score: ${score}`;

                    updateCombo();

                    setTimeout(() => {
                        if (!gameOver) {
                            showQuestion(
                                generateQuestion()
                            );
                        }
                    }, 100);
                } else {
                    button.classList.add("wrong");

                    score =
                        Math.max(
                            0,
                            score - 1
                        );

                    combo = 0;

                    scoreElement.textContent =
                        `Score: ${score}`;

                    comboElement.textContent =
                        "🔥 Combo: 0";

                    setTimeout(() => {
                        if (!gameOver) {
                            showQuestion(
                                generateQuestion()
                            );
                        }
                    }, 500);
                }
            }
        );

        choicesElement.appendChild(button);
    });
}


function startGame(duration) {
    clearInterval(timer);

    lastGameMode = "solo";
    currentDuration = duration;

    score = 0;
    combo = 0;
    time = duration;
    gameOver = false;

    timerElement.classList.remove("warning");

    hideAllScreens();

    gameScreen.style.display = "flex";

    if (bgMusic && bgMusic.paused) {
        bgMusic.play().catch(() => {});
    }

    soloSaveArea.style.display = "none";

    scoreElement.textContent = "Score: 0";
    timerElement.textContent = `Time: ${time}`;
    comboElement.textContent = "🔥 Combo: 0";

    bonusMessage.classList.remove("show");
    bonusMessage.textContent = "";

    showQuestion(generateQuestion());

    showGameLeaderboard();

    timer = setInterval(() => {
        time--;

        timerElement.textContent =
            `Time: ${time}`;

        if (time <= 5 && time > 0) {
            timerElement.classList.add("warning");

            if (navigator.vibrate) {
                navigator.vibrate(150);
            }
        } else {
            timerElement.classList.remove("warning");
        }

        if (time <= 0) {
            clearInterval(timer);

            timerElement.classList.remove("warning");

            gameOver = true;

            stopMusic();

            gameScreen.style.display = "none";
            gameOverScreen.style.display = "flex";
            soloSaveArea.style.display = "flex";

            finalScore.textContent =
                `Score: ${score}`;
        }
    }, 1000);
}


btn30.addEventListener("click", () => {
    startGame(30);
});


btn60.addEventListener("click", () => {
    startGame(60);
});


saveScore.addEventListener(
    "click",
    async () => {
        const name = playerName.value.trim();

        if (name === "") {
            return;
        }

        saveScore.disabled = true;
        saveScore.textContent = "Saving...";

        const success =
            await submitOnlineScore(
                name,
                score,
                currentDuration
            );

        saveScore.disabled = false;
        saveScore.textContent = "Save Score";

        if (!success) {
            alert(
                "Could not save your score. Please try again."
            );
            return;
        }

        playerName.value = "";

        await showLeaderboard();
    }
);


function renderScores(list, scores, limit = 10) {
    list.replaceChildren();
    const rows = scores === null ? ["Leaderboard unavailable. Retrying shortly."] :
        scores.length === 0 ? ["No scores yet"] :
        scores.slice(0, limit).map(player => player.player_name + " - " + player.score);
    for (const text of rows) {
        const item = document.createElement("li");
        item.textContent = text;
        list.appendChild(item);
    }
}

async function showHomeLeaderboards() {
    homeLeaderboard30.innerHTML = "<li>Loading...</li>";
    homeLeaderboard60.innerHTML = "<li>Loading...</li>";
    const [scores30, scores60] = await Promise.all([
        getOnlineLeaderboard(30), getOnlineLeaderboard(60)
    ]);
    renderScores(homeLeaderboard30, scores30, 5);
    renderScores(homeLeaderboard60, scores60, 5);
}

async function showGameLeaderboard() {
    const mode = currentDuration;
    gameLeaderboardList.innerHTML = "<li>Loading...</li>";
    gameLeaderboardTitle.textContent = mode + " SEC LEADERBOARD";
    const scores = await getOnlineLeaderboard(mode);
    if (mode === currentDuration) renderScores(gameLeaderboardList, scores, 5);
}

async function showLeaderboard() {
    hideAllScreens();
    leaderboardScreen.style.display = "flex";
    leaderboard.innerHTML = "<li>Loading...</li>";
    renderScores(leaderboard, await getOnlineLeaderboard(currentDuration));
}

playAgain.addEventListener(
    "click",
    () => {
        if (lastGameMode === "solo") {
            hideAllScreens();

            soloMenu.style.display = "flex";

            return;
        }

        if (lastGameMode === "versus") {
            startVersusGame();
        }
    }
);


btnVersusStart.addEventListener(
    "click",
    () => {
        startVersusGame();
    }
);


function startVersusGame() {
    clearInterval(timer);

    lastGameMode = "versus";

    player1Score = 0;
    player2Score = 0;
    versusRunning = true;

    hideAllScreens();

    versusScreen.style.display = "flex";

    soloSaveArea.style.display = "none";

    playMusic();

    player1ScoreElement.textContent = "Score: 0";
    player2ScoreElement.textContent = "Score: 0";

    showVersusQuestion(
        generateQuestion()
    );
}


function showVersusQuestion(question) {
    player1Question.textContent =
        `${question.number1} ${question.operator} ${question.number2} = ?`;

    player2Question.textContent =
        `${question.number1} ${question.operator} ${question.number2} = ?`;

    player1Choices.innerHTML = "";
    player2Choices.innerHTML = "";

    let answered = false;

    function checkAnswer(
        choice,
        player,
        clickedButton
    ) {
        if (
            !versusRunning ||
            answered
        ) {
            return;
        }

        answered = true;

        const buttons1 =
            player1Choices.querySelectorAll("button");

        const buttons2 =
            player2Choices.querySelectorAll("button");

        buttons1.forEach(button => {
            button.disabled = true;
        });

        buttons2.forEach(button => {
            button.disabled = true;
        });

        const isCorrect =
            choice === question.answer;

        if (isCorrect) {
            clickedButton.classList.add("correct");

            if (player === 1) {
                player1Score++;

                player1ScoreElement.textContent =
                    `Score: ${player1Score}`;
            } else {
                player2Score++;

                player2ScoreElement.textContent =
                    `Score: ${player2Score}`;
            }
        } else {
            clickedButton.classList.add("wrong");

            const allButtons = [
                ...buttons1,
                ...buttons2
            ];

            allButtons.forEach(button => {
                if (
                    Number(button.textContent) ===
                    question.answer
                ) {
                    button.classList.add(
                        "show-correct"
                    );
                }
            });

            if (player === 1) {
                player2Score++;

                player2ScoreElement.textContent =
                    `Score: ${player2Score}`;
            } else {
                player1Score++;

                player1ScoreElement.textContent =
                    `Score: ${player1Score}`;
            }
        }

        setTimeout(() => {
            if (!versusRunning) {
                return;
            }

            if (
                player1Score >= 10 ||
                player2Score >= 10
            ) {
                endVersusGame();
                return;
            }

            showVersusQuestion(
                generateQuestion()
            );
        }, 700);
    }

    question.choices.forEach(choice => {
        const button1 =
            document.createElement("button");

        button1.textContent = choice;

        button1.addEventListener(
            "click",
            () => {
                checkAnswer(
                    choice,
                    1,
                    button1
                );
            }
        );

        player1Choices.appendChild(button1);

        const button2 =
            document.createElement("button");

        button2.textContent = choice;

        button2.addEventListener(
            "click",
            () => {
                checkAnswer(
                    choice,
                    2,
                    button2
                );
            }
        );

        player2Choices.appendChild(button2);
    });
}


function updateCombo() {
    comboElement.textContent =
        `🔥 Combo: ${combo}`;

    if (
        combo > 0 &&
        combo % 5 === 0
    ) {
        time += 3;

        timerElement.textContent =
            `Time: ${time}`;

        showBonus(
            `🔥 COMBO ${combo}! +3 SECONDS`
        );
    }
}


function showBonus(message) {
    bonusMessage.textContent = message;

    bonusMessage.classList.remove("show");

    void bonusMessage.offsetWidth;

    bonusMessage.classList.add("show");

    setTimeout(() => {
        bonusMessage.classList.remove("show");
    }, 1000);
}


function endVersusGame() {
    versusRunning = false;

    stopMusic();

    versusScreen.style.display = "none";
    gameOverScreen.style.display = "flex";
    soloSaveArea.style.display = "none";

    if (player1Score >= 10) {
        finalScore.textContent =
            `PLAYER 1 WINS! ${player1Score} - ${player2Score}`;
    } else {
        finalScore.textContent =
            `PLAYER 2 WINS! ${player2Score} - ${player1Score}`;
    }
}




// The home screen is visible in HTML/CSS even if a script fails to load.
const startupNotice = document.getElementById("startupNotice");
if (startupNotice) startupNotice.hidden = true;
btnSolo.disabled = false;
btnVersus.disabled = false;
showHome();
setInterval(() => {
    if (document.visibilityState === "visible") refreshVisibleLeaderboards();
}, 30000);
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshVisibleLeaderboards();
});
