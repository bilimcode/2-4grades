// Секретный ключ
const SECRET_SALT = "MySchoolSecretKey2026";
const MAX_PC_COUNT = 24;

let selectedSubject = '';
let selectedClass = '';
let currentLessonFilter = 'all';
let currentLessonQuery = '';

// Конфигурация для уроков с распределением по вариантам (СОР / СОЧ)
// Ключ: "Класс_НомерУрока"
const MULTI_FORM_LESSONS = {
    "2 Класс_7": [],
    "2 Класс_15": [],
    "2 Класс_25": [],
    "2 Класс_33": [],

    "3 Класс_7": [],
    "3 Класс_15": [],
    "3 Класс_25": [],
    "3 Класс_33": [],

    "4 Класс_7": [],
    "4 Класс_15": [],
    "4 Класс_25": [],
    "4 Класс_33": []
};

function generatePasswordForHour(hourTimestamp) {
    const str = SECRET_SALT + hourTimestamp;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = (hash << 5) - hash + str.charCodeAt(i);
        hash |= 0;
    }
    const code = Math.abs(hash % 900000) + 100000;
    return code.toString();
}

function generateCurrentPassword() {
    const hourTimestamp = Math.floor(Date.now() / 3600000);
    return generatePasswordForHour(hourTimestamp);
}

function updateTimer() {
    const now = new Date();
    const minutesLeft = 59 - now.getMinutes();
    const secondsLeft = 59 - now.getSeconds();

    const formattedMinutes = String(minutesLeft).padStart(2, '0');
    const formattedSeconds = String(secondsLeft).padStart(2, '0');

    const timerElement = document.getElementById('seconds-left');
    if (timerElement) {
        timerElement.innerText = `${formattedMinutes}:${formattedSeconds}`;
    }
}
setInterval(updateTimer, 1000);
updateTimer();

function goToStep(step) {
    document.querySelectorAll('.step-page').forEach(page => page.classList.remove('active'));
    document.getElementById(`step-${step}`).classList.add('active');

    const map = [
        ['bc-subject', 1],
        ['bc-class', 2],
        ['bc-pass', 3],
        ['bc-lessons', 4]
    ];

    map.forEach(([id, idx]) => {
        const el = document.getElementById(id);
        el.classList.remove('active', 'done');
        if (idx === step) el.classList.add('active');
        else if (idx < step) el.classList.add('done');
    });

    if (step === 3) {
        const input = document.getElementById('pass-input');
        if (input) setTimeout(() => input.focus(), 60);
    }
}

function selectSubject(subjectName, iconClass) {
    selectedSubject = subjectName;
    document.getElementById('bc-subject').innerHTML = `<i class="fa-solid ${iconClass}"></i> ${subjectName}`;
    goToStep(2);
}

function selectClass(className) {
    selectedClass = className;
    document.getElementById('bc-class').innerHTML = `<i class="fa-solid fa-users"></i> ${className}`;
    goToStep(3);
}

function verifyPassword() {
    const inputVal = document.getElementById('pass-input').value.trim();
    const currentHour = Math.floor(Date.now() / 3600000);
    const validPasswords = [
        generatePasswordForHour(currentHour),
        generatePasswordForHour(currentHour - 1)
    ];

    if (validPasswords.includes(inputVal)) {
        document.getElementById('error-msg').style.display = 'none';
        document.getElementById('pass-input').value = '';
        updatePcBadge();
        loadLessons();
        goToStep(4);
    } else {
        document.getElementById('error-msg').style.display = 'block';
    }
}

function parseValidPcNumber(raw) {
    if (raw === null || raw === undefined) return null;
    const cleaned = String(raw).trim();
    if (!/^\d+$/.test(cleaned)) return null;
    const num = Number(cleaned);
    if (!Number.isInteger(num) || num < 1 || num > MAX_PC_COUNT) return null;
    return num;
}

function updatePcBadge() {
    const badge = document.getElementById('pc-badge');
    if (!badge) return;
    const saved = parseValidPcNumber(localStorage.getItem('pc_no'));
    badge.innerText = saved !== null ? `№${saved}` : 'не выбран';
}

function getPcNumber(forcePrompt = false) {
    if (!forcePrompt) {
        const saved = parseValidPcNumber(localStorage.getItem('pc_no'));
        if (saved !== null) return saved;
    }

    localStorage.removeItem('pc_no');

    while (true) {
        const answer = prompt(`Введите номер вашего компьютера (от 1 до ${MAX_PC_COUNT}):`);
        if (answer === null) return null;

        const parsed = parseValidPcNumber(answer);
        if (parsed !== null) {
            localStorage.setItem('pc_no', String(parsed));
            updatePcBadge();
            return parsed;
        }
        alert(`Пожалуйста, введите целое число от 1 до ${MAX_PC_COUNT}.`);
    }
}

function resetPcNumber() {
    getPcNumber(true);
}

function getLessonSearchText(lesson) {
    return `${lesson.id} урок ${lesson.id} ${lesson.title}`.toLowerCase();
}

function renderFilteredLessons() {
    const container = document.getElementById('lessons-container');
    if (!container) return;

    const list = getLessonsFor(selectedSubject, selectedClass);
    const query = currentLessonQuery.trim().toLowerCase();

    const filtered = list.filter(lesson => {
        const configKey = `${selectedClass}_${lesson.id}`;
        const formsArray = (MULTI_FORM_LESSONS[configKey] || []).filter(Boolean);
        const isPlaceholder = !lesson.url || lesson.url === '#' || lesson.url.includes('example.com');
        const hasExam = formsArray.length > 0;
        const hasReadyTask = hasExam || !isPlaceholder;

        if (currentLessonFilter === 'exam' && !hasExam) return false;
        if (currentLessonFilter === 'ready' && !hasReadyTask) return false;

        if (!query) return true;

        if (/^\d+$/.test(query)) {
            return String(lesson.id) === query || lesson.title.toLowerCase().includes(query);
        }

        return getLessonSearchText(lesson).includes(query);
    });

    container.innerHTML = '';

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-lessons">
                <i class="fa-solid fa-face-meh" style="font-size: 1.6rem; margin-bottom: 8px; display: block;"></i>
                Ничего не найдено. Попробуй очистить поиск или выбрать «Все».
            </div>
        `;
        return;
    }

    filtered.forEach(lesson => {
        const card = document.createElement('div');
        card.className = 'lesson-card';

        const configKey = `${selectedClass}_${lesson.id}`;
        const formsArray = (MULTI_FORM_LESSONS[configKey] || []).filter(Boolean);
        const isPlaceholder = !lesson.url || lesson.url === '#' || lesson.url.includes('example.com');

        if (formsArray.length > 0) {
            card.innerHTML = `
                <div class="lesson-top">
                    <span class="lesson-tag tag-exam"><i class="fa-solid fa-layer-group"></i> Варианты</span>
                    <div class="lesson-title">${lesson.title}</div>
                </div>
                <button type="button" class="lesson-btn multi-form-btn">
                    Открыть задание <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </button>
            `;

            const btn = card.querySelector('.multi-form-btn');
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();

                if (formsArray.length === 1) {
                    window.open(formsArray[0], '_blank', 'noopener,noreferrer');
                    return;
                }

                const pcNum = getPcNumber(false);
                if (pcNum === null) return;

                const index = (pcNum - 1) % formsArray.length;
                window.open(formsArray[index], '_blank', 'noopener,noreferrer');
            });
        } else if (isPlaceholder) {
            card.innerHTML = `
                <div class="lesson-top">
                    <span class="lesson-tag tag-empty">Скоро</span>
                    <div class="lesson-title">${lesson.title}</div>
                </div>
                <span class="lesson-btn is-disabled">Задания пока нет</span>
            `;
        } else {
            card.innerHTML = `
                <div class="lesson-top">
                    <span class="lesson-tag"><i class="fa-solid fa-star"></i> Урок ${lesson.id}</span>
                    <div class="lesson-title">${lesson.title}</div>
                </div>
                <a href="${lesson.url}" target="_blank" rel="noopener noreferrer" class="lesson-btn">
                    Открыть задание <i class="fa-solid fa-arrow-up-right-from-square"></i>
                </a>
            `;
        }

        container.appendChild(card);
    });
}

function loadLessons() {
    document.getElementById('lessons-heading').innerText = `${selectedSubject} — ${selectedClass}`;
    currentLessonQuery = '';
    currentLessonFilter = 'all';

    const searchInput = document.getElementById('lesson-search');
    const clearBtn = document.getElementById('clear-search');
    if (searchInput) searchInput.value = '';
    if (clearBtn) clearBtn.classList.remove('visible');

    document.querySelectorAll('.filter-pill').forEach(pill => {
        pill.classList.toggle('active', pill.dataset.filter === 'all');
    });

    renderFilteredLessons();
}

document.addEventListener('DOMContentLoaded', () => {
    updatePcBadge();

    const passInput = document.getElementById('pass-input');
    if (passInput) {
        passInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') verifyPassword();
        });
    }

    const searchInput = document.getElementById('lesson-search');
    const clearBtn = document.getElementById('clear-search');
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            currentLessonQuery = searchInput.value;
            if (clearBtn) clearBtn.classList.toggle('visible', currentLessonQuery.length > 0);
            renderFilteredLessons();
        });
    }

    if (clearBtn && searchInput) {
        clearBtn.addEventListener('click', () => {
            searchInput.value = '';
            currentLessonQuery = '';
            clearBtn.classList.remove('visible');
            renderFilteredLessons();
            searchInput.focus();
        });
    }

    document.querySelectorAll('.filter-pill').forEach(pill => {
        pill.addEventListener('click', () => {
            currentLessonFilter = pill.dataset.filter || 'all';
            document.querySelectorAll('.filter-pill').forEach(p => {
                p.classList.toggle('active', p === pill);
            });
            renderFilteredLessons();
        });
    });
});
