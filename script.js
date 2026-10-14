/* =========================================
   QUIZNOVA — QUIZ DATA
========================================= */

const questions = [
    {
        question: "Which language is primarily used to structure a web page?",
        options: ["CSS", "HTML", "JavaScript", "Python"],
        answer: 1
    },
    {
        question: "Which CSS property changes the text color?",
        options: ["font-style", "background-color", "color", "text-size"],
        answer: 2
    },
    {
        question: "Which keyword declares a block-scoped variable in JavaScript?",
        options: ["var", "let", "define", "dim"],
        answer: 1
    },
    {
        question: "What does CSS stand for?",
        options: [
            "Creative Style System",
            "Computer Styled Sections",
            "Cascading Style Sheets",
            "Colorful Style Syntax"
        ],
        answer: 2
    },
    {
        question: "Which HTML tag is used to create a hyperlink?",
        options: ["<link>", "<a>", "<href>", "<url>"],
        answer: 1
    },
    {
        question: "Which method selects an element by its ID?",
        options: [
            "document.querySelectorAll()",
            "document.getElementById()",
            "document.getElementsByClassName()",
            "document.createElement()"
        ],
        answer: 1
    },
    {
        question: "Which symbol is used for strict equality in JavaScript?",
        options: ["=", "==", "===", "!="],
        answer: 2
    },
    {
        question: "Which CSS layout system is designed primarily for one-dimensional layouts?",
        options: ["Flexbox", "Grid", "Float", "Position"],
        answer: 0
    },
    {
        question: "Which event occurs when a user clicks a button?",
        options: ["change", "mouseover", "submit", "click"],
        answer: 3
    },
    {
        question: "Which HTML element is best suited for the main content of a page?",
        options: ["<footer>", "<aside>", "<main>", "<nav>"],
        answer: 2
    }
];

/* =========================================
   QUIZ STATE AND DOM ELEMENTS
========================================= */

const TIME_PER_QUESTION = 15;

let currentQuestionIndex = 0;
let score = 0;
let selectedAnswer = null;
let answerLocked = false;
let userAnswers = [];
let timeLeft = TIME_PER_QUESTION;
let timerInterval = null;
let timerAdvanceTimeout = null;
let soundEnabled = true;
let audioContext = null;

const welcomeScreen = document.getElementById("welcome-screen");
const quizScreen = document.getElementById("quiz-screen");
const resultScreen = document.getElementById("result-screen");

const startButton = document.getElementById("start-btn");
const nextButton = document.getElementById("next-btn");
const restartButton = document.getElementById("restart-btn");

const questionCounter = document.getElementById("question-counter");
const questionText = document.getElementById("question-text");
const answerOptions = document.getElementById("answer-options");

const progressBar = document.getElementById("progress-bar");
const progressTrack = document.getElementById("progress-track");
const progressPercent = document.getElementById("progress-percent");

const selectionHint = document.getElementById("selection-hint");
const answerFeedback = document.getElementById("answer-feedback");
const feedbackTitle = document.getElementById("feedback-title");
const feedbackText = document.getElementById("feedback-text");

const resultHeading = document.getElementById("result-heading");
const resultMessage = document.getElementById("result-message");
const finalScore = document.getElementById("final-score");
const totalScore = document.getElementById("total-score");
const scorePercentage = document.getElementById("score-percentage");
const answerReview = document.getElementById("answer-review");


const timerElement = document.getElementById("timer");
const timerValue = document.getElementById("timer-value");
const soundToggle = document.getElementById("sound-toggle");
const soundIcon = document.getElementById("sound-icon");

/* =========================================
   SOUND ENGINE
========================================= */

function playTone(frequency, duration, type = "sine", volume = 0.08) {
    if (!soundEnabled) return;

    try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;

        if (!audioContext) {
            audioContext = new AudioContextClass();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume().catch(() => {});
        }

        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);

        gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(
            volume,
            audioContext.currentTime + 0.02
        );
        gainNode.gain.exponentialRampToValueAtTime(
            0.0001,
            audioContext.currentTime + duration
        );

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration + 0.03);
    } catch (error) {
        // Sound is optional; the quiz should still work if audio fails.
    }
}

function playCorrectSound() {
    playTone(660, 0.13, "sine", 0.07);
    window.setTimeout(() => playTone(880, 0.2, "sine", 0.07), 110);
}

function playIncorrectSound() {
    playTone(240, 0.22, "triangle", 0.06);
}

function playTimeoutSound() {
    playTone(330, 0.14, "triangle", 0.06);
    window.setTimeout(() => playTone(220, 0.22, "triangle", 0.06), 160);
}

function toggleSound() {
    soundEnabled = !soundEnabled;
    soundIcon.textContent = soundEnabled ? "🔊" : "🔇";
    soundToggle.setAttribute("aria-pressed", String(soundEnabled));
    soundToggle.setAttribute(
        "aria-label",
        soundEnabled ? "Mute sound effects" : "Enable sound effects"
    );
    soundToggle.title = soundEnabled ? "Mute sound effects" : "Enable sound effects";
}

/* =========================================
   COUNTDOWN TIMER
========================================= */

function stopTimer() {
    if (timerInterval !== null) {
        window.clearInterval(timerInterval);
        timerInterval = null;
    }

    if (timerAdvanceTimeout !== null) {
        window.clearTimeout(timerAdvanceTimeout);
        timerAdvanceTimeout = null;
    }
}

function updateTimerDisplay() {
    timerValue.textContent = String(timeLeft);
    timerElement.classList.remove("timer-warning", "timer-danger");

    if (timeLeft <= 5) {
        timerElement.classList.add("timer-danger");
    } else if (timeLeft <= 10) {
        timerElement.classList.add("timer-warning");
    }

    timerElement.setAttribute("aria-label", `Time remaining: ${timeLeft} seconds`);
}

function startTimer() {
    stopTimer();
    timeLeft = TIME_PER_QUESTION;
    updateTimerDisplay();

    timerInterval = window.setInterval(() => {
        timeLeft -= 1;
        updateTimerDisplay();

        if (timeLeft <= 0) {
            if (timerInterval !== null) {
                window.clearInterval(timerInterval);
                timerInterval = null;
            }
            handleTimeExpired();
        }
    }, 1000);
}

function handleTimeExpired() {
    if (answerLocked) return;

    answerLocked = true;
    selectedAnswer = -1;
    playTimeoutSound();

    const currentQuestion = questions[currentQuestionIndex];
    const buttons = answerOptions.querySelectorAll(".answer-option");

    buttons.forEach((button, index) => {
        button.disabled = true;
        button.setAttribute("aria-pressed", "false");

        if (index === currentQuestion.answer) {
            button.classList.add("correct");
        }
    });

    selectionHint.textContent = "Time is up! Moving to the next question.";
    feedbackTitle.textContent = "⏰ Time's up!";
    feedbackText.textContent =
        `The correct answer was: ${currentQuestion.options[currentQuestion.answer]}.`;
    answerFeedback.className = "answer-feedback feedback-incorrect";
    answerFeedback.hidden = false;
    nextButton.disabled = true;

    timerAdvanceTimeout = window.setTimeout(() => {
        timerAdvanceTimeout = null;
        handleNext();
    }, 1500);
}

/* =========================================
   START AND LOAD QUESTIONS
========================================= */

function startQuiz() {
    stopTimer();

    currentQuestionIndex = 0;
    score = 0;
    selectedAnswer = null;
    answerLocked = false;
    userAnswers = [];
    timeLeft = TIME_PER_QUESTION;

    welcomeScreen.hidden = true;
    resultScreen.hidden = true;
    quizScreen.hidden = false;

    loadQuestion();
}

function loadQuestion() {
    const currentQuestion = questions[currentQuestionIndex];

    selectedAnswer = null;
    answerLocked = false;

    questionCounter.textContent =
        `Question ${currentQuestionIndex + 1} of ${questions.length}`;
    questionText.textContent = currentQuestion.question;

    const progress = ((currentQuestionIndex + 1) / questions.length) * 100;
    progressBar.style.width = `${progress}%`;
    progressPercent.textContent = `${Math.round(progress)}%`;
    progressTrack.setAttribute("aria-valuemax", String(questions.length));
    progressTrack.setAttribute("aria-valuenow", String(currentQuestionIndex + 1));
    progressTrack.setAttribute(
        "aria-valuetext",
        `Question ${currentQuestionIndex + 1} of ${questions.length}`
    );

    selectionHint.textContent = "Select one answer to continue.";
    answerFeedback.hidden = true;
    answerFeedback.className = "answer-feedback";
    feedbackTitle.textContent = "";
    feedbackText.textContent = "";

    nextButton.disabled = true;
    nextButton.innerHTML = currentQuestionIndex === questions.length - 1
        ? "Submit Quiz <span aria-hidden=\"true\">✓</span>"
        : "Next Question <span aria-hidden=\"true\">→</span>";

    answerOptions.replaceChildren();

    currentQuestion.options.forEach((option, index) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "answer-option";
        button.setAttribute("aria-pressed", "false");

        const letter = document.createElement("span");
        letter.className = "option-letter";
        letter.setAttribute("aria-hidden", "true");
        letter.textContent = String.fromCharCode(65 + index);

        const optionText = document.createElement("span");
        optionText.className = "option-text";
        optionText.textContent = option;

        button.append(letter, optionText);
        button.addEventListener("click", () => selectAnswer(index));
        answerOptions.appendChild(button);
    });

    startTimer();
}

/* =========================================
   SELECT AN ANSWER
========================================= */

function selectAnswer(index) {
    if (answerLocked) return;

    answerLocked = true;
    selectedAnswer = index;
    stopTimer();

    const currentQuestion = questions[currentQuestionIndex];
    const isCorrect = index === currentQuestion.answer;
    const buttons = answerOptions.querySelectorAll(".answer-option");

    buttons.forEach((button, buttonIndex) => {
        button.disabled = true;
        button.classList.remove("selected");
        button.setAttribute("aria-pressed", String(buttonIndex === index));

        if (buttonIndex === index) {
            button.classList.add("selected");
        }

        if (buttonIndex === currentQuestion.answer) {
            button.classList.add("correct");
        }

        if (buttonIndex === index && !isCorrect) {
            button.classList.add("incorrect");
        }
    });

    if (isCorrect) {
        selectionHint.textContent = "Great job! You got it right.";
        feedbackTitle.textContent = "✓ Correct answer!";
        answerFeedback.classList.add("feedback-correct");
        playCorrectSound();
    } else {
        selectionHint.textContent = "Not quite. Keep learning!";
        feedbackTitle.textContent = "✗ Incorrect answer";
        answerFeedback.classList.add("feedback-incorrect");
        playIncorrectSound();
    }

    feedbackText.textContent =
        `The correct answer is: ${currentQuestion.options[currentQuestion.answer]}.`;
    answerFeedback.hidden = false;
    nextButton.disabled = false;
}

/* =========================================
   NEXT QUESTION OR SUBMIT
========================================= */

function handleNext() {
    if (selectedAnswer === null || !answerLocked) return;

    // Clear a pending automatic advance if the function was called manually.
    if (timerAdvanceTimeout !== null) {
        window.clearTimeout(timerAdvanceTimeout);
        timerAdvanceTimeout = null;
    }

    const currentQuestion = questions[currentQuestionIndex];
    userAnswers[currentQuestionIndex] = selectedAnswer;
    if (selectedAnswer === currentQuestion.answer) {
        score += 1;
    }

    if (currentQuestionIndex < questions.length - 1) {
        currentQuestionIndex += 1;
        loadQuestion();
    } else {
        showResults();
    }
}

/* =========================================
   SHOW FINAL RESULTS
========================================= */

function renderAnswerReview() {
    answerReview.replaceChildren();

    const missedQuestions = questions
        .map((question, index) => ({
            question,
            index,
            userAnswer: userAnswers[index]
        }))
        .filter(({ question, userAnswer }) =>
            userAnswer !== question.answer
        );

    if (missedQuestions.length === 0) {
        const successMessage = document.createElement("p");
        successMessage.className = "review-success";
        successMessage.textContent =
            "🎉 Perfect! You answered every question correctly.";
        answerReview.appendChild(successMessage);
        return;
    }

    missedQuestions.forEach(({ question, index, userAnswer }) => {
        const card = document.createElement("article");
        card.className = "review-card review-wrong";

        const questionHeading = document.createElement("h4");
        questionHeading.className = "review-question";
        questionHeading.textContent =
            `Question ${index + 1}: ${question.question}`;

        const yourAnswer = document.createElement("p");
        yourAnswer.className = "review-answer user-answer";

        const yourAnswerLabel = document.createElement("span");
        yourAnswerLabel.className = "review-answer-label";
        yourAnswerLabel.textContent = "Your answer: ";

        const yourAnswerText = document.createElement("span");
        yourAnswerText.textContent =
            userAnswer === -1 || userAnswer === undefined
                ? "Not answered (time expired)"
                : question.options[userAnswer];

        yourAnswer.append(yourAnswerLabel, yourAnswerText);

        const correctAnswer = document.createElement("p");
        correctAnswer.className = "review-answer correct-answer";

        const correctAnswerLabel = document.createElement("span");
        correctAnswerLabel.className = "review-answer-label";
        correctAnswerLabel.textContent = "Correct answer: ";

        const correctAnswerText = document.createElement("span");
        correctAnswerText.textContent =
            question.options[question.answer];

        correctAnswer.append(correctAnswerLabel, correctAnswerText);

        card.append(questionHeading, yourAnswer, correctAnswer);
        answerReview.appendChild(card);
    });
}

function showResults() {
    stopTimer();
    quizScreen.hidden = true;
    resultScreen.hidden = false;

    const percentage = Math.round((score / questions.length) * 100);
    renderAnswerReview();
    finalScore.textContent = String(score);
    totalScore.textContent = String(questions.length);
    scorePercentage.textContent = `${percentage}% accuracy`;

    if (percentage === 100) {
        resultHeading.textContent = "Perfect Score! 🎉";
        resultMessage.textContent = "Incredible! You answered every question correctly.";
    } else if (percentage >= 70) {
        resultHeading.textContent = "Excellent Work! 🌟";
        resultMessage.textContent = "Great job! You have a strong understanding of the basics.";
    } else if (percentage >= 40) {
        resultHeading.textContent = "Good Effort! 💪";
        resultMessage.textContent = "You're making progress. Keep learning and try again!";
    } else {
        resultHeading.textContent = "Keep Practicing! 🚀";
        resultMessage.textContent = "Every attempt helps you improve. Give it another shot!";
    }
}

function restartQuiz() {
    startQuiz();
}

/* =========================================
   EVENT LISTENERS
========================================= */

startButton.addEventListener("click", startQuiz);
nextButton.addEventListener("click", handleNext);
restartButton.addEventListener("click", restartQuiz);
soundToggle.addEventListener("click", toggleSound);
