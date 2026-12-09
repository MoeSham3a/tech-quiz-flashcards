// ========================================
// A350 Tech Quiz — Application State
// ========================================

const REMARKS_STORAGE_KEY = 'a350_quiz_remarks';

const state = {
    mode: null, // 'exam' or 'study'
    filters: {
        book: 'all',
        topic: 'all'
    },
    // Exam mode specific
    examSection: 1, // 1 for closed book, 2 for open book
    section1Questions: [],
    section2Questions: [],
    section1Answers: [],
    section2Answers: [],
    section1Score: 0,
    section2Score: 0,
    section1TimeUsed: 0,
    section2TimeUsed: 0,
    timerInterval: null,
    timeRemaining: 0, // in seconds
    timerStartTime: null,

    // General
    currentQuestionIndex: 0,
    questions: [],
    userAnswers: [],
    score: 0,
    isReviewMode: false,
    isInReviewMode: false // For reviewing within active section
};

// ========================================
// DOM Elements
// ========================================

const screens = {
    home: document.getElementById('home-screen'),
    quiz: document.getElementById('quiz-screen'),
    transition: document.getElementById('transition-screen'),
    results: document.getElementById('results-screen')
};

const homeElements = {
    examBtn: document.getElementById('exam-mode-btn'),
    studyBtn: document.getElementById('study-mode-btn'),
    bookFilter: document.getElementById('book-filter'),
    topicFilter: document.getElementById('topic-filter')
};

const quizElements = {
    currentSection: document.getElementById('current-section'),
    sectionBadge: document.getElementById('section-badge'),
    timerBadge: document.getElementById('timer-badge'),
    timerDisplay: document.getElementById('timer-display'),
    currentQuestion: document.getElementById('current-question'),
    totalQuestions: document.getElementById('total-questions'),
    currentScore: document.getElementById('current-score'),
    quitBtn: document.getElementById('quit-btn'),
    progressFill: document.getElementById('progress-fill'),
    questionSection: document.getElementById('question-section'),
    questionManual: document.getElementById('question-manual'),
    questionTopic: document.getElementById('question-topic'),
    questionReference: document.getElementById('question-reference'),
    questionText: document.getElementById('question-text'),
    optionsContainer: document.getElementById('options-container'),
    feedbackContainer: document.getElementById('feedback-container'),
    feedbackIcon: document.getElementById('feedback-icon'),
    feedbackText: document.getElementById('feedback-text'),
    sourceNotes: document.getElementById('source-notes'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    submitSectionBtn: document.getElementById('submit-section-btn'),
    reviewAnswersBtn: document.getElementById('review-answers-btn')
};

const transitionElements = {
    section1Score: document.getElementById('section1-score'),
    section1Time: document.getElementById('section1-time'),
    startSection2Btn: document.getElementById('start-section2-btn')
};

const resultsElements = {
    finalScore: document.getElementById('final-score'),
    correctCount: document.getElementById('correct-count'),
    incorrectCount: document.getElementById('incorrect-count'),
    percentage: document.getElementById('percentage'),
    performanceMessage: document.getElementById('performance-message'),
    scoreRingFill: document.getElementById('score-ring-fill'),
    reviewBtn: document.getElementById('review-btn'),
    restartBtn: document.getElementById('restart-btn')
};

const remarkElements = {
    modal: document.getElementById('remark-modal'),
    remarkBtn: document.getElementById('remark-btn'),
    remarkCategory: document.getElementById('remark-category'),
    remarkText: document.getElementById('remark-text'),
    submitRemarkBtn: document.getElementById('submit-remark-btn'),
    cancelRemarkBtn: document.getElementById('cancel-remark-btn'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    remarkIndicator: document.getElementById('remark-indicator'),
    remarkCount: document.getElementById('remark-count'),
    existingRemarks: document.getElementById('existing-remarks'),
    adminModal: document.getElementById('admin-modal'),
    adminAccessBtn: document.getElementById('admin-access-btn'),
    closeAdminModalBtn: document.getElementById('close-admin-modal-btn'),
    adminRemarksList: document.getElementById('admin-remarks-list'),
    clearAllRemarksBtn: document.getElementById('clear-all-remarks-btn'),
    exportRemarksBtn: document.getElementById('export-remarks-btn')
};

// ========================================
// Utility Functions
// ========================================

function showScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    screens[screenName].classList.add('active');
}

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function hasValidAnswer(question) {
    return typeof question.correct_answer === 'number'
        && question.correct_answer >= 0
        && question.correct_answer < question.options.length;
}

function populateTopicFilter() {
    const topics = [...new Set(a350QuestionDatabase.questions.map(q => q.topic).filter(Boolean))].sort();
    topics.forEach(topic => {
        const option = document.createElement('option');
        option.value = topic;
        option.textContent = topic;
        homeElements.topicFilter.appendChild(option);
    });
}

function filterQuestions({ excludeUnanswered = false } = {}) {
    let filtered = a350QuestionDatabase.questions;

    if (state.filters.book !== 'all') {
        filtered = filtered.filter(q => q.section === state.filters.book);
    }

    if (state.filters.topic !== 'all') {
        filtered = filtered.filter(q => q.topic === state.filters.topic);
    }

    if (excludeUnanswered) {
        filtered = filtered.filter(hasValidAnswer);
    }

    return filtered;
}

function getQuestionsForExam() {
    // Get up to 20 closed book and 20 open book questions with known answers
    const allQuestions = filterQuestions({ excludeUnanswered: true });
    const closedBookQuestions = allQuestions.filter(q => q.section === 'Closed Book');
    const openBookQuestions = allQuestions.filter(q => q.section === 'Open Book');

    const section1 = shuffleArray(closedBookQuestions).slice(0, Math.min(20, closedBookQuestions.length));
    const section2 = shuffleArray(openBookQuestions).slice(0, Math.min(20, openBookQuestions.length));

    if (section1.length === 0 || section2.length === 0) {
        return null;
    }

    return { section1, section2 };
}

function getQuestionsForStudy() {
    const filtered = filterQuestions({ excludeUnanswered: false });
    return shuffleArray(filtered);
}

// ========================================
// Timer Functions
// ========================================

function startTimer(duration) {
    stopTimer();
    state.timeRemaining = duration;
    state.timerStartTime = Date.now();
    updateTimerDisplay();

    state.timerInterval = setInterval(() => {
        state.timeRemaining--;
        updateTimerDisplay();

        if (state.timeRemaining <= 0) {
            handleTimeExpired();
        }
    }, 1000);
}

function stopTimer() {
    if (state.timerInterval) {
        clearInterval(state.timerInterval);
        state.timerInterval = null;
    }
}

function updateTimerDisplay() {
    const timerElement = quizElements.timerDisplay;
    timerElement.textContent = formatTime(state.timeRemaining);

    timerElement.classList.remove('timer-normal', 'timer-warning', 'timer-critical');

    if (state.timeRemaining > 300) {
        timerElement.classList.add('timer-normal');
    } else if (state.timeRemaining > 60) {
        timerElement.classList.add('timer-warning');
    } else {
        timerElement.classList.add('timer-critical');
    }
}

function handleTimeExpired() {
    stopTimer();
    submitCurrentSection();
}

// ========================================
// Quiz Functions
// ========================================

function startQuiz(mode) {
    state.mode = mode;

    if (mode === 'exam') {
        const examQuestions = getQuestionsForExam();

        if (!examQuestions) {
            alert('Not enough answered questions for exam mode with the current filters. Need at least 1 Closed Book and 1 Open Book question.');
            return;
        }

        state.section1Questions = examQuestions.section1;
        state.section2Questions = examQuestions.section2;
        state.section1Answers = new Array(state.section1Questions.length).fill(null);
        state.section2Answers = new Array(state.section2Questions.length).fill(null);
        state.section1Score = 0;
        state.section2Score = 0;
        state.examSection = 1;

        startExamSection(1);
    } else {
        state.questions = getQuestionsForStudy();
        state.userAnswers = new Array(state.questions.length).fill(null);
        state.score = 0;
        state.currentQuestionIndex = 0;
        state.isReviewMode = false;

        if (state.questions.length === 0) {
            alert('No questions available with the selected filters.');
            return;
        }

        quizElements.sectionBadge.classList.add('hidden');
        quizElements.timerBadge.classList.add('hidden');
        quizElements.reviewAnswersBtn.classList.add('hidden');

        showScreen('quiz');
        displayQuestion();
        updateProgress();
    }
}

function startExamSection(sectionNumber) {
    state.examSection = sectionNumber;
    state.currentQuestionIndex = 0;
    state.isInReviewMode = false;

    if (sectionNumber === 1) {
        state.questions = state.section1Questions;
        state.userAnswers = state.section1Answers;
        startTimer(20 * 60); // 20 minutes
    } else {
        state.questions = state.section2Questions;
        state.userAnswers = state.section2Answers;
        startTimer(40 * 60); // 40 minutes
    }

    quizElements.sectionBadge.classList.remove('hidden');
    quizElements.timerBadge.classList.remove('hidden');
    quizElements.currentSection.textContent = sectionNumber;

    showScreen('quiz');
    displayQuestion();
    updateProgress();
}

function displayQuestion() {
    const question = state.questions[state.currentQuestionIndex];
    const userAnswer = state.userAnswers[state.currentQuestionIndex];
    const hasAnswered = userAnswer !== null || state.isReviewMode || state.isInReviewMode;
    const answerKnown = hasValidAnswer(question);

    quizElements.currentQuestion.textContent = state.currentQuestionIndex + 1;
    quizElements.totalQuestions.textContent = state.questions.length;

    if (state.mode === 'exam') {
        quizElements.currentScore.textContent = state.examSection === 1 ? state.section1Score : state.section2Score;
    } else {
        quizElements.currentScore.textContent = state.score;
    }

    quizElements.questionSection.textContent = question.section;

    if (hasAnswered) {
        quizElements.questionTopic.style.display = 'inline-block';
        quizElements.questionTopic.textContent = question.topic;

        if (question.manual && question.manual !== 'Not provided in source') {
            quizElements.questionManual.style.display = 'inline-block';
            quizElements.questionManual.textContent = question.manual;
        } else {
            quizElements.questionManual.style.display = 'none';
        }

        if (question.reference && question.reference !== 'Not provided in source') {
            quizElements.questionReference.style.display = 'block';
            quizElements.questionReference.textContent = `Reference: ${question.reference}`;
        } else {
            quizElements.questionReference.style.display = 'block';
            quizElements.questionReference.textContent = `ID: ${question.id}`;
        }
    } else {
        quizElements.questionManual.style.display = 'none';
        quizElements.questionTopic.style.display = 'none';
        quizElements.questionReference.style.display = 'none';
    }

    quizElements.questionText.textContent = question.question;
    quizElements.optionsContainer.innerHTML = '';

    question.options.forEach((option, index) => {
        const button = document.createElement('button');
        button.className = 'option-btn';
        button.textContent = option;
        button.dataset.index = index;

        if (state.isReviewMode || state.isInReviewMode || userAnswer !== null) {
            button.disabled = true;

            if (answerKnown && index === question.correct_answer) {
                button.classList.add('correct');
            }

            if (answerKnown && userAnswer === index && index !== question.correct_answer) {
                button.classList.add('incorrect');
            }

            if (userAnswer === index) {
                button.classList.add('selected');
            }
        } else {
            button.addEventListener('click', () => selectAnswer(index));
        }

        quizElements.optionsContainer.appendChild(button);
    });

    if (userAnswer !== null || state.isReviewMode || state.isInReviewMode) {
        showFeedback(question, userAnswer);
    } else {
        quizElements.feedbackContainer.classList.add('hidden');
    }

    updateNavigationButtons();
    updateProgress();
    updateRemarkIndicator();
}

function selectAnswer(answerIndex) {
    const question = state.questions[state.currentQuestionIndex];
    state.userAnswers[state.currentQuestionIndex] = answerIndex;

    if (hasValidAnswer(question) && answerIndex === question.correct_answer) {
        if (state.mode === 'exam') {
            if (state.examSection === 1) {
                state.section1Score++;
            } else {
                state.section2Score++;
            }
        } else {
            state.score++;
        }
    }

    displayQuestion();
}

function showFeedback(question, userAnswer) {
    quizElements.feedbackContainer.classList.remove('hidden', 'correct', 'incorrect', 'neutral');

    if (!hasValidAnswer(question)) {
        quizElements.feedbackContainer.classList.add('neutral');
        quizElements.feedbackIcon.textContent = 'ℹ️';
        quizElements.feedbackText.textContent =
            'No official answer marked in source — included in Study Mode for your review (ungraded).';
    } else {
        const isCorrect = userAnswer === question.correct_answer;
        quizElements.feedbackContainer.classList.add(isCorrect ? 'correct' : 'incorrect');
        quizElements.feedbackIcon.textContent = isCorrect ? '✅' : '❌';
        quizElements.feedbackText.textContent = isCorrect
            ? 'Correct! Well done.'
            : `Incorrect. The correct answer is: ${question.options[question.correct_answer]}`;
    }

    if (question.source_notes) {
        quizElements.sourceNotes.classList.remove('hidden');
        quizElements.sourceNotes.textContent = `Note: ${question.source_notes}`;
    } else {
        quizElements.sourceNotes.classList.add('hidden');
    }
}

function updateNavigationButtons() {
    const isFirstQuestion = state.currentQuestionIndex === 0;
    const isLastQuestion = state.currentQuestionIndex === state.questions.length - 1;
    const hasAnswered = state.userAnswers[state.currentQuestionIndex] !== null;

    quizElements.prevBtn.disabled = isFirstQuestion;

    if (state.mode === 'exam' && !state.isInReviewMode) {
        quizElements.reviewAnswersBtn.classList.remove('hidden');
    } else {
        quizElements.reviewAnswersBtn.classList.add('hidden');
    }

    if (state.mode === 'exam') {
        if (isLastQuestion) {
            quizElements.nextBtn.classList.add('hidden');
            quizElements.submitSectionBtn.classList.remove('hidden');
            quizElements.submitSectionBtn.disabled = false;
        } else {
            quizElements.nextBtn.classList.remove('hidden');
            quizElements.submitSectionBtn.classList.add('hidden');
            quizElements.nextBtn.disabled = !hasAnswered && !state.isInReviewMode;
        }
    } else {
        if (isLastQuestion) {
            quizElements.nextBtn.classList.add('hidden');
            quizElements.submitSectionBtn.classList.remove('hidden');
            const allAnswered = state.userAnswers.every(answer => answer !== null);
            quizElements.submitSectionBtn.disabled = !allAnswered;
        } else {
            quizElements.nextBtn.classList.remove('hidden');
            quizElements.submitSectionBtn.classList.add('hidden');
            quizElements.nextBtn.disabled = !hasAnswered && !state.isReviewMode;
        }
    }
}

function updateProgress() {
    const progress = ((state.currentQuestionIndex + 1) / state.questions.length) * 100;
    quizElements.progressFill.style.width = `${progress}%`;
}

function nextQuestion() {
    if (state.currentQuestionIndex < state.questions.length - 1) {
        state.currentQuestionIndex++;
        displayQuestion();
    }
}

function prevQuestion() {
    if (state.currentQuestionIndex > 0) {
        state.currentQuestionIndex--;
        displayQuestion();
    }
}

function enterReviewMode() {
    state.isInReviewMode = true;
    state.currentQuestionIndex = 0;
    displayQuestion();
}

function submitCurrentSection() {
    if (state.mode === 'exam') {
        stopTimer();

        const timeUsed = state.examSection === 1
            ? (20 * 60) - state.timeRemaining
            : (40 * 60) - state.timeRemaining;

        if (state.examSection === 1) {
            state.section1TimeUsed = timeUsed;
            state.section1Answers = [...state.userAnswers];
            showTransitionScreen();
        } else {
            state.section2TimeUsed = timeUsed;
            state.section2Answers = [...state.userAnswers];
            showFinalResults();
        }
    } else {
        showStudyResults();
    }
}

function quitQuiz() {
    if (confirm('Are you sure you want to quit? Your progress will be lost.')) {
        stopTimer();
        resetState();
        showScreen('home');
    }
}

// ========================================
// Transition Screen
// ========================================

function showTransitionScreen() {
    transitionElements.section1Score.textContent = `${state.section1Score}/${state.section1Questions.length}`;
    transitionElements.section1Time.textContent = formatTime(state.section1TimeUsed);
    showScreen('transition');
}

// ========================================
// Results Functions
// ========================================

function showFinalResults() {
    const totalQuestions = state.section1Questions.length + state.section2Questions.length;
    const correctAnswers = state.section1Score + state.section2Score;
    const incorrectAnswers = totalQuestions - correctAnswers;
    const percentage = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;

    resultsElements.finalScore.textContent = `${correctAnswers}/${totalQuestions}`;
    resultsElements.correctCount.textContent = correctAnswers;
    resultsElements.incorrectCount.textContent = incorrectAnswers;
    resultsElements.percentage.textContent = `${percentage}%`;

    updateScoreRing(percentage);
    updatePerformanceMessage(percentage);

    showScreen('results');
}

function showStudyResults() {
    const gradedQuestions = state.questions.filter(hasValidAnswer);
    const totalGraded = gradedQuestions.length;
    const ungradedCount = state.questions.length - totalGraded;
    const correctAnswers = state.score;
    const incorrectAnswers = totalGraded - correctAnswers;
    const percentage = totalGraded > 0 ? Math.round((correctAnswers / totalGraded) * 100) : 0;

    resultsElements.finalScore.textContent = `${correctAnswers}/${totalGraded}`;
    resultsElements.correctCount.textContent = correctAnswers;
    resultsElements.incorrectCount.textContent = incorrectAnswers;
    resultsElements.percentage.textContent = `${percentage}%`;

    updateScoreRing(percentage);
    updatePerformanceMessage(percentage, ungradedCount);

    showScreen('results');
}

function updateScoreRing(percentage) {
    const circumference = 2 * Math.PI * 54;
    const offset = circumference - (percentage / 100) * circumference;
    resultsElements.scoreRingFill.style.strokeDashoffset = offset;

    if (!document.querySelector('#scoreGradient')) {
        const svg = document.querySelector('.score-ring');
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        const gradient = document.createElementNS('http://www.w3.org/2000/svg', 'linearGradient');
        gradient.setAttribute('id', 'scoreGradient');
        gradient.setAttribute('x1', '0%');
        gradient.setAttribute('y1', '0%');
        gradient.setAttribute('x2', '100%');
        gradient.setAttribute('y2', '100%');

        const stop1 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop1.setAttribute('offset', '0%');
        stop1.setAttribute('style', 'stop-color:hsl(230, 100%, 60%);stop-opacity:1');

        const stop2 = document.createElementNS('http://www.w3.org/2000/svg', 'stop');
        stop2.setAttribute('offset', '100%');
        stop2.setAttribute('style', 'stop-color:hsl(280, 100%, 60%);stop-opacity:1');

        gradient.appendChild(stop1);
        gradient.appendChild(stop2);
        defs.appendChild(gradient);
        svg.appendChild(defs);
    }
}

function updatePerformanceMessage(percentage, ungradedCount = 0) {
    let message = '';
    if (percentage >= 90) {
        message = '🌟 Outstanding! You have exceptional A350 knowledge!';
    } else if (percentage >= 75) {
        message = '🎉 Great job! You\'re doing very well!';
    } else if (percentage >= 60) {
        message = '👍 Good work! Keep practicing to improve.';
    } else if (percentage >= 50) {
        message = '📚 You\'re making progress. Review the material and try again.';
    } else {
        message = '💪 Don\'t give up! More study time will help you improve.';
    }

    if (ungradedCount > 0) {
        message += ` (${ungradedCount} ungraded question${ungradedCount > 1 ? 's' : ''} without source answers excluded from score.)`;
    }

    resultsElements.performanceMessage.textContent = message;
}

function reviewAnswers() {
    if (state.mode === 'exam') {
        state.questions = [...state.section1Questions, ...state.section2Questions];
        state.userAnswers = [...state.section1Answers, ...state.section2Answers];
        state.score = state.section1Score + state.section2Score;
    }

    state.isReviewMode = true;
    state.currentQuestionIndex = 0;

    quizElements.sectionBadge.classList.add('hidden');
    quizElements.timerBadge.classList.add('hidden');
    quizElements.reviewAnswersBtn.classList.add('hidden');

    showScreen('quiz');
    displayQuestion();
}

function restartQuiz() {
    stopTimer();
    resetState();
    showScreen('home');
}

function resetState() {
    state.mode = null;
    state.examSection = 1;
    state.section1Questions = [];
    state.section2Questions = [];
    state.section1Answers = [];
    state.section2Answers = [];
    state.section1Score = 0;
    state.section2Score = 0;
    state.section1TimeUsed = 0;
    state.section2TimeUsed = 0;
    state.currentQuestionIndex = 0;
    state.questions = [];
    state.userAnswers = [];
    state.score = 0;
    state.isReviewMode = false;
    state.isInReviewMode = false;
    state.timeRemaining = 0;
}

// ========================================
// Remark System Functions
// ========================================

function getRemarks() {
    const remarks = localStorage.getItem(REMARKS_STORAGE_KEY);
    return remarks ? JSON.parse(remarks) : {};
}

function saveRemarks(remarks) {
    localStorage.setItem(REMARKS_STORAGE_KEY, JSON.stringify(remarks));
}

function addRemark(questionId, category, suggestion) {
    const remarks = getRemarks();

    if (!remarks[questionId]) {
        remarks[questionId] = [];
    }

    const remark = {
        id: `remark_${Date.now()}`,
        questionId: questionId,
        category: category,
        suggestion: suggestion,
        timestamp: Date.now(),
        status: 'pending'
    };

    remarks[questionId].push(remark);
    saveRemarks(remarks);
    return remark;
}

function getRemarksForQuestion(questionId) {
    const remarks = getRemarks();
    return remarks[questionId] || [];
}

function clearRemark(questionId, remarkId) {
    const remarks = getRemarks();

    if (remarks[questionId]) {
        remarks[questionId] = remarks[questionId].filter(r => r.id !== remarkId);

        if (remarks[questionId].length === 0) {
            delete remarks[questionId];
        }

        saveRemarks(remarks);
    }
}

function clearAllRemarks() {
    if (confirm('Are you sure you want to clear ALL A350 remarks? This cannot be undone.')) {
        localStorage.removeItem(REMARKS_STORAGE_KEY);
        updateRemarkIndicator();
        showAdminPanel();
    }
}

function openRemarkModal() {
    const question = state.questions[state.currentQuestionIndex];
    remarkElements.modal.classList.remove('hidden');
    remarkElements.remarkText.value = '';
    remarkElements.remarkCategory.value = 'phrasing';
    displayExistingRemarksInModal(question.id);
}

function closeRemarkModal() {
    remarkElements.modal.classList.add('hidden');
}

function displayExistingRemarksInModal(questionId) {
    const remarks = getRemarksForQuestion(questionId);
    const container = remarkElements.existingRemarks;

    container.innerHTML = '';

    if (remarks.length > 0) {
        const title = document.createElement('h3');
        title.textContent = 'Existing Remarks:';
        container.appendChild(title);

        remarks.forEach(remark => {
            const item = document.createElement('div');
            item.className = 'remark-item';

            const header = document.createElement('div');
            header.className = 'remark-item-header';

            const category = document.createElement('span');
            category.className = 'remark-category';
            category.textContent = remark.category.replace('_', ' ');

            const timestamp = document.createElement('span');
            timestamp.className = 'remark-timestamp';
            timestamp.textContent = new Date(remark.timestamp).toLocaleDateString();

            header.appendChild(category);
            header.appendChild(timestamp);

            const suggestion = document.createElement('div');
            suggestion.className = 'remark-suggestion';
            suggestion.textContent = remark.suggestion;

            item.appendChild(header);
            item.appendChild(suggestion);
            container.appendChild(item);
        });
    }
}

function submitRemark() {
    const question = state.questions[state.currentQuestionIndex];
    const category = remarkElements.remarkCategory.value;
    const suggestion = remarkElements.remarkText.value.trim();

    if (!suggestion) {
        alert('Please enter a suggestion or description.');
        return;
    }

    addRemark(question.id, category, suggestion);
    updateRemarkIndicator();
    closeRemarkModal();

    alert('Thank you! Your remark has been submitted.');
}

function updateRemarkIndicator() {
    const question = state.questions[state.currentQuestionIndex];
    if (!question) return;

    const remarks = getRemarksForQuestion(question.id);

    if (remarks.length > 0) {
        remarkElements.remarkIndicator.classList.remove('hidden');
        remarkElements.remarkCount.textContent = remarks.length;
    } else {
        remarkElements.remarkIndicator.classList.add('hidden');
    }
}

function showAdminPanel() {
    remarkElements.adminModal.classList.remove('hidden');
    loadAdminRemarks();
}

function closeAdminPanel() {
    remarkElements.adminModal.classList.add('hidden');
}

function loadAdminRemarks() {
    const remarks = getRemarks();
    const container = remarkElements.adminRemarksList;

    container.innerHTML = '';

    const questionIds = Object.keys(remarks);

    if (questionIds.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--color-text-muted); padding: var(--spacing-lg);">No remarks found.</p>';
        return;
    }

    questionIds.forEach(questionId => {
        const question = a350QuestionDatabase.questions.find(q => q.id === questionId);

        if (question && remarks[questionId].length > 0) {
            const card = document.createElement('div');
            card.className = 'admin-remark-card';

            const header = document.createElement('div');
            header.className = 'admin-remark-header';

            const questionIdEl = document.createElement('div');
            questionIdEl.className = 'admin-question-id';
            questionIdEl.textContent = `Question ID: ${questionId}`;

            header.appendChild(questionIdEl);

            const questionText = document.createElement('div');
            questionText.className = 'admin-question-text';
            questionText.textContent = question.question.substring(0, 100) + '...';

            card.appendChild(header);
            card.appendChild(questionText);

            remarks[questionId].forEach(remark => {
                const remarkItem = document.createElement('div');
                remarkItem.className = 'remark-item';
                remarkItem.style.marginTop = 'var(--spacing-sm)';

                const remarkHeader = document.createElement('div');
                remarkHeader.style.display = 'flex';
                remarkHeader.style.justifyContent = 'space-between';
                remarkHeader.style.marginBottom = 'var(--spacing-xs)';

                const remarkCategory = document.createElement('span');
                remarkCategory.className = 'remark-category';
                remarkCategory.textContent = remark.category.replace('_', ' ');

                const clearBtn = document.createElement('button');
                clearBtn.className = 'clear-remark-btn';
                clearBtn.textContent = 'Clear';
                clearBtn.onclick = () => {
                    clearRemark(questionId, remark.id);
                    loadAdminRemarks();
                };

                remarkHeader.appendChild(remarkCategory);
                remarkHeader.appendChild(clearBtn);

                const remarkSuggestion = document.createElement('div');
                remarkSuggestion.className = 'remark-suggestion';
                remarkSuggestion.textContent = remark.suggestion;

                const remarkTimestamp = document.createElement('div');
                remarkTimestamp.className = 'remark-timestamp';
                remarkTimestamp.style.marginTop = 'var(--spacing-xs)';
                remarkTimestamp.textContent = `Submitted: ${new Date(remark.timestamp).toLocaleString()}`;

                remarkItem.appendChild(remarkHeader);
                remarkItem.appendChild(remarkSuggestion);
                remarkItem.appendChild(remarkTimestamp);

                card.appendChild(remarkItem);
            });

            container.appendChild(card);
        }
    });
}

function exportRemarks() {
    const remarks = getRemarks();
    const exportData = {
        exportDate: new Date().toISOString(),
        totalQuestions: Object.keys(remarks).length,
        remarks: remarks
    };

    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });

    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `a350_quiz_remarks_${Date.now()}.json`;
    link.click();

    URL.revokeObjectURL(url);
}

let adminModeEnabled = false;

function toggleAdminMode() {
    adminModeEnabled = !adminModeEnabled;

    if (adminModeEnabled) {
        remarkElements.adminAccessBtn.classList.remove('hidden');
    } else {
        remarkElements.adminAccessBtn.classList.add('hidden');
    }
}

// ========================================
// Event Listeners
// ========================================

homeElements.examBtn.addEventListener('click', () => startQuiz('exam'));
homeElements.studyBtn.addEventListener('click', () => startQuiz('study'));

homeElements.bookFilter.addEventListener('change', (e) => {
    state.filters.book = e.target.value;
});

homeElements.topicFilter.addEventListener('change', (e) => {
    state.filters.topic = e.target.value;
});

quizElements.prevBtn.addEventListener('click', prevQuestion);
quizElements.nextBtn.addEventListener('click', nextQuestion);
quizElements.submitSectionBtn.addEventListener('click', submitCurrentSection);
quizElements.quitBtn.addEventListener('click', quitQuiz);
quizElements.reviewAnswersBtn.addEventListener('click', enterReviewMode);

transitionElements.startSection2Btn.addEventListener('click', () => startExamSection(2));

resultsElements.reviewBtn.addEventListener('click', reviewAnswers);
resultsElements.restartBtn.addEventListener('click', restartQuiz);

remarkElements.remarkBtn.addEventListener('click', openRemarkModal);
remarkElements.submitRemarkBtn.addEventListener('click', submitRemark);
remarkElements.cancelRemarkBtn.addEventListener('click', closeRemarkModal);
remarkElements.closeModalBtn.addEventListener('click', closeRemarkModal);
remarkElements.adminAccessBtn.addEventListener('click', showAdminPanel);
remarkElements.closeAdminModalBtn.addEventListener('click', closeAdminPanel);
remarkElements.clearAllRemarksBtn.addEventListener('click', clearAllRemarks);
remarkElements.exportRemarksBtn.addEventListener('click', exportRemarks);

remarkElements.modal.addEventListener('click', (e) => {
    if (e.target === remarkElements.modal) {
        closeRemarkModal();
    }
});

remarkElements.adminModal.addEventListener('click', (e) => {
    if (e.target === remarkElements.adminModal) {
        closeAdminPanel();
    }
});

document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        toggleAdminMode();
    }
});

// ========================================
// Initialize
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    populateTopicFilter();
    console.log('A350 Tech Quiz initialized');
    console.log(`A350 question bank loaded: ${a350QuestionDatabase.questions.length} questions`);

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./service-worker.js')
            .then(r => console.log('[SW] Registered, scope:', r.scope))
            .catch(e => console.warn('[SW] Registration failed:', e));
    }
});
