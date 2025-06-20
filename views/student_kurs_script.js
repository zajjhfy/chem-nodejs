/**
 * @file student_kurs_script.js
 * @module studentKursScript
 * @description Скрипт для страницы курса студента: управление слайдами, уроками, чатом и подтверждением VR-кода.
 * @author Артём Зубарев
 * @version 1.0.0
 */

/**
 * @typedef {Object} Elements
 * @property {HTMLElement} toggleSliderButton
 * @property {HTMLElement} toggleNotesButton
 * @property {HTMLElement} toggleAccountButton
 * @property {HTMLElement} toggleChatButton
 * @property {HTMLElement} slider
 * @property {HTMLElement} account_card
 * @property {HTMLElement} chat_slider
 * @property {HTMLElement} notesSlider
 * @property {HTMLElement} overlay
 * @property {HTMLElement} chaptersList
 * @property {HTMLElement} lessonsContainer
 * @property {HTMLElement} lessonsList
 * @property {HTMLElement} backToChaptersButton
 * @property {HTMLElement} lessonContent
 * @property {HTMLElement} mainContainer
 * @property {HTMLElement} logoutBtn
 * @property {HTMLElement} messagesContainer
 * @property {HTMLInputElement} messageInput
 * @property {HTMLFormElement} chatForm
 * @property {HTMLElement} vrCodeBlock
 * @property {HTMLElement} vrCodeElement
 * @property {HTMLElement} timerElement
 */

/**
 * @type {Elements}
 * @description Ссылка на все ключевые элементы страницы.
 */
const elements = {
    toggleSliderButton: document.getElementById('toggle-slider'),
    toggleNotesButton: document.getElementById('toggle-notes'),
    toggleAccountButton: document.getElementById('account-button'),
    toggleChatButton: document.getElementById('chat-button'),
    slider: document.getElementById('slider'),
    account_card: document.getElementById('account-card'),
    chat_slider: document.getElementById('chat'),
    notesSlider: document.getElementById('notes-slider'),
    overlay: document.getElementById('overlay'),
    chaptersList: document.getElementById('chapters-list'),
    lessonsContainer: document.getElementById('lessons-container'),
    lessonsList: document.getElementById('lessons-list'),
    backToChaptersButton: document.getElementById('back-to-chapters'),
    lessonContent: document.getElementById('lesson-content'),
    mainContainer: document.getElementById('main-container'),
    logoutBtn: document.getElementById('logout'),
    messagesContainer: document.getElementById('messages'),
    messageInput: document.getElementById('message-text'),
    chatForm: document.getElementById('chat-form'),
    vrCodeBlock: document.getElementById('vr-code-block'),
    vrCodeElement: document.getElementById('vr-code'),
    timerElement: document.createElement('div')
};

/**
 * Универсальная функция получения данных от сервера
 * @param {string} url - URL API-запроса
 * @param {RequestInit} [options={}] - Настройки запроса (опционально)
 * @returns {Promise<any>} - Результат ответа в JSON
 */
async function fetchData(url, options = {}) {
    try {
        const response = await fetch(url, {
            credentials: 'include',
            ...options
        });

        if (!response.ok) throw new Error(`Ошибка загрузки: ${response.status}`);
        return await response.json();
    } catch (error) {
        console.error(`Ошибка при запросе к ${url}:`, error);
        throw error;
    }
}

/** @type {Object<string, HTMLElement>} */
const sliders = {
    slider: elements.slider,
    notesSlider: elements.notesSlider,
    account_card: elements.account_card,
    chat_slider: elements.chat_slider
};

/**
 * @function toggleSlider
 * @description Открывает или закрывает указанный слайдер, закрывая все остальные.
 * При открытии чат-слайдера автоматически обновляет сообщения.
 * @param {'slider'|'account_card'|'chat_slider'} sliderName - Имя слайдера.
 */
function toggleSlider(sliderName) {
    // Закрываем все слайдеры кроме текущего
    Object.entries(sliders).forEach(([name, slider]) => {
        if (name === sliderName) {
            slider.classList.toggle('open');
        } else {
            slider.classList.remove('open');
        }
    });

    // Управляем overlay
    const isAnyOpen = Object.values(sliders).some(s => s.classList.contains('open'));
    elements.overlay.classList.toggle('active', isAnyOpen);

    // Обновляем чат если он открыт
    if (sliderName === 'chat_slider' && sliders.chat_slider.classList.contains('open')) {
        updateChatMessages();
    }
}

/**
 * @function closeAllSliders
 * @description Закрывает все слайдеры и скрывает оверлей.
 */
function closeAllSliders() {
    Object.values(sliders).forEach(slider => slider.classList.remove('open'));
    elements.overlay.classList.remove('active');
}

/**
 * @function loadCourseContent
 * @description Загружает содержание курса с сервера и рендерит его.
 */
async function loadCourseContent() {
    try {
        const chapters = await fetchData('/api/course-content');
        renderCourseContent(chapters);
    } catch {
        elements.mainContainer.innerHTML = '<p>Ошибка загрузки курса</p>';
    }
}

/**
 * @function renderCourseContent
 * @description Отрисовывает список глав курса.
 * @param {Array<Object>} chapters - Массив объектов глав.
 */
function renderCourseContent(chapters) {
    elements.chaptersList.innerHTML = '';
    elements.lessonsList.innerHTML = '';
    elements.backToChaptersButton.style.display = 'none';

    chapters.forEach(chapter => {
        const chapterItem = document.createElement('li');
        chapterItem.className = 'chapter-item';
        chapterItem.textContent = `${chapter.order_number}. ${chapter.name}`;
        chapterItem.addEventListener('click', () => showLessons(chapter));
        elements.chaptersList.appendChild(chapterItem);
    });
}

function showLessons(chapter) {
    elements.chaptersList.style.transform = 'translateX(-100%)';
    elements.chaptersList.style.opacity = '0';

    setTimeout(() => {
        elements.chaptersList.style.display = 'none';
        elements.lessonsContainer.style.display = 'block';
        elements.backToChaptersButton.style.display = 'block';
        elements.lessonsContainer.style.transform = 'translateX(100%)';

        setTimeout(() => {
            elements.lessonsContainer.style.transform = 'translateX(0)';
            elements.lessonsContainer.style.opacity = '1';
        }, 50);

        renderLessons(chapter);
    }, 300);
}

/**
 * @function formatLessonNumber
 * @description Убирает завершающий ноль из номера урока.
 * @param {string} order_number - Номер урока (строка).
 * @returns {string} Отформатированный номер.
 */
function formatLessonNumber(order_number) {
    return order_number.replace(/0$/, '');
}

/**
 * @function renderLessons
 * @description Отрисовывает список уроков для главы.
 * @param {Object} chapter - Объект главы, содержит массив lessons.
 */
function renderLessons(chapter) {
    elements.lessonsList.innerHTML = '';
    chapter.lessons.forEach(lesson => {
        const lessonItem = document.createElement('li');
        lessonItem.className = 'lesson-item';
        const formattedNumber = formatLessonNumber(lesson.order_number);
        lessonItem.textContent = `${formattedNumber} ${lesson.name} (${getLessonTypeName(lesson.type)})`;
        lessonItem.addEventListener('click', () => loadLesson(lesson));
        elements.lessonsList.appendChild(lessonItem);
    });
}

/**
 * @function loadLesson
 * @description Загружает и отображает содержимое выбранного урока.
 * @param {Object} lesson - Объект урока.
 */
async function loadLesson(lesson) {
    try {
        const formattedNumber = formatLessonNumber(lesson.order_number);
        const scoreHTML = lesson.student_grade === 'Зачёт' ? `${lesson.student_grade}` : 'Вы ещё не проходили этот урок';

        document.getElementById('current-lesson-title').textContent =
            `${formattedNumber} ${lesson.name} (${getLessonTypeName(lesson.type)}) - ${scoreHTML}`;

        const { content } = await fetchData(`/api/lessons/${lesson.id}/content`);

        elements.lessonContent.innerHTML = createLessonHTML(lesson, content);
        closeAllSliders();
    } catch {
        elements.lessonContent.innerHTML = `
            <div class="lesson-error">
                <p>Произошла ошибка при загрузке урока</p>
                <button class="retry-button" onclick="loadLesson(${JSON.stringify(lesson)})">Попробовать снова</button>
            </div>
        `;
    }
}

function getLessonTypeName(type) {
    const types = {
        "lecture": "Лекция",
        "practice": "Практика",
        "test": "Тест"
    };
    return types[type] || type;
}

/**
 * @function createLessonHTML
 * @description Оборачивает сгенерированный HTML-контент урока
 * в контейнер с data-атрибутом lesson-id.
 * @param {Object} lesson - Объект урока.
 * @param {Object} content - Контент урока.
 * @returns {string} HTML-строка.
 */
function createLessonHTML(lesson, content) {
    return `
        <div class="lesson-content">
            ${renderLessonContent(content, lesson.type)}
        </div>
    `;
}

/**
 * @function renderLessonContent
 * @description Генерирует HTML по блокам контента урока.
 * @param {Object} content - Контент урока с массивом blocks.
 * @returns {string} HTML-строка.
 */
function renderLessonContent(content) {
    if (!content || !Array.isArray(content.blocks)) {
        return '<div class="lesson-content-container"><p>Контент урока отсутствует или некорректен</p></div>';
    }

    const html = content.blocks.map(renderBlock).join('');
    return `<div class="lesson-content-container">${html}</div>`;
}

function renderBlock(block) {
    switch (block.type) {
        case 'title':
            return `<h1 class="lesson-title">${block.content}</h1>`;
        case 'text':
            return `<p class="lesson-text">${block.content}</p>`;
        case 'list':
            return `<ul class="lesson-list">${block.items.map(item => `<li>${item}</li>`).join('')}</ul>`;
        case 'reaction_types':
            return `
                <div class="reaction-types">
                    <h3>Типы химических реакций:</h3>
                    <div class="types-grid">
                        ${block.items.map(type => `
                            <div class="reaction-type">
                                <h4>${type.name}</h4>
                                <p>${type.description}</p>
                            </div>
                        `).join('')}
                    </div>
                </div>`;
        case 'image':
            return `
                <figure class="lesson-image">
                    <img src="${block.url}" alt="${block.caption || 'Иллюстрация'}">
                    ${block.caption ? `<figcaption>${block.caption}</figcaption>` : ''}
                </figure>`;
        case 'interactive_vr':
            const c = block.content;
            return `
                <div class="interactive-section">
                    <h2>${c.title}</h2>
                    ${c.description ? `<p>${c.description}</p>` : ''}
                    ${c.features ? `
                        <div class="vr-features">
                            ${c.features.map(feature => `
                                <div class="vr-feature">
                                    <h3>${feature.title}</h3>
                                    ${feature.details ? `
                                        <ul class="feature-details">
                                            ${feature.details.map(detail => `<li>${detail}</li>`).join('')}
                                        </ul>` : ''}
                                </div>
                            `).join('')}
                        </div>` : ''}
                    ${c.example ? `
                        <div class="vr-example">
                            <h3>${c.example.title}</h3>
                            <p>${c.example.description}</p>
                        </div>` : ''}
                    ${c.conclusion || c.cta ? `
                        <div class="vr-conclusion">
                            ${c.conclusion ? `<p>${c.conclusion}</p>` : ''}
                            ${c.cta ? `<p class="cta">${c.cta}</p>` : ''}
                        </div>` : ''}
                </div>`;
        case 'subtitle':
            return `<h2 class="lesson-subtitle">${block.content}</h2>`;
        case 'formula':
            return `<div class="chemical-formula">${block.content}</div>`;
        case 'table':
            return `
                <table class="lesson-table">
                    ${block.content.headers ? `
                        <thead>
                            <tr>
                                ${block.content.headers.map(header => `<th>${header}</th>`).join('')}
                            </tr>
                        </thead>` : ''}
                    <tbody>
                        ${block.content.rows.map(row => `
                            <tr>
                                ${row.map(cell => `<td>${cell}</td>`).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>`;
        case 'steps':
            return `
                <div class="experiment-steps">
                    <h3>Этапы эксперимента:</h3>
                    <ol>
                        ${block.items.map(step => `<li>${step}</li>`).join('')}
                    </ol>
                </div>`;
        case 'warning':
            return `<div class="warning-box">⚠️ ${block.content}</div>`;
        default:
            console.warn(`Unknown block type: ${block.type}`);
            return '';
    }
}

/**
 * @function loadAccountInfo
 * @description Загружает и отображает информацию об аккаунте студента.
 */
async function loadAccountInfo() {
    try {
        const accInfo = await fetchData('/api/account-info');
        if (accInfo.length > 0) {
            renderAccountInfo(accInfo[0]);
        }
    } catch {
        document.getElementById('account-info').innerHTML = '<p>Ошибка загрузки аккаунта</p>';
    }
}

/**
 * @function renderAccountInfo
 * @description Отрисовывает карточку с информацией о пользователе и код для авторизации VR-устройства.
 * @param {Object} user - Данные пользователя.
 */
async function renderAccountInfo(user) {
    const status = user.status_id == 2 ? 'Активен' : 'Ожидает активации';
    document.getElementById('account-info').innerHTML = `
        <p><strong>${user.name}</strong></p>
        <p><strong>${user.email}</strong></p>
        <p><strong>Студент</strong></p>
        <p><strong>Статус - ${status}</strong></p>
    `;

    // Загружаем VR-код из сессии
    if (user.role === 'student') {
        await loadVrCode();
    }
}

/**
 * @function loadVrCode
 * @description Асинхронно загружает VR-код с сервера и отображает его, если получен успешно.
 * @throws {Error} Если не удаётся получить данные от сервера.
 * @returns {Promise<void>}
 */
async function loadVrCode() {
    try {
        const { code, expiresIn } = await fetchData('/api/get-verify-code');
        if (code) {
            showVrCode(code, expiresIn);
        }
    } catch (error) {
        console.error('Ошибка загрузки VR-кода:', error);
    }
}

/**
 * @function showVrCode
 * @description Показывает VR-код и запускает обратный отсчёт времени действия кода.
 * @param {string} code - Верификационный код, который нужно отобразить.
 * @param {number} expiresIn - Время жизни кода в миллисекундах.
 */
function showVrCode(code, expiresIn) {
    elements.vrCodeElement.textContent = code;
    elements.vrCodeBlock.style.display = 'flex';

    elements.timerElement.style.fontSize = '12px';
    elements.vrCodeBlock.appendChild(elements.timerElement);

    const updateTimer = () => {
        const secondsLeft = Math.round(expiresIn / 1000);
        elements.timerElement.textContent = `Истекает через: ${secondsLeft} сек`;
        expiresIn -= 1000;

        if (expiresIn <= 0) {
            elements.vrCodeBlock.style.display = 'none';
            clearInterval(interval);
        }
    };

    const interval = setInterval(updateTimer, 1000);
    updateTimer();
}


/**
 * @function updateChatMessages
 * @description Загружает и обновляет список сообщений текущего чата. Отображает сообщение об ошибке в случае неудачи.
 * @throws {Error} Если не удаётся получить данные от сервера.
 * @returns {Promise<void>}
 */
async function updateChatMessages() {
    try {
        const chatData = await fetchData('/api/chat');
        elements.messagesContainer.innerHTML = '';

        if (!chatData.currentChat?.messages?.length) {
            elements.messagesContainer.textContent = 'Сообщений пока нет.';
            return;
        }

        chatData.currentChat.messages.forEach(msg => {
            const isMyMessage = msg.senderId === chatData.currentChat.participants.sender.id;
            const senderName = isMyMessage ? 'Вы' : msg.senderName || 'Учитель';

            const messageDiv = document.createElement('div');
            messageDiv.className = `chat-message ${isMyMessage ? 'my-message' : 'other-message'}`;
            messageDiv.innerHTML = `
                <div class="message-header">
                    <strong>${senderName}</strong>
                    <span class="message-time">${new Date(msg.sentAt).toLocaleTimeString()}</span>
                </div>
                <div class="message-text">${msg.text}</div>
            `;
            elements.messagesContainer.appendChild(messageDiv);
        });

        elements.messagesContainer.scrollTop = elements.messagesContainer.scrollHeight;
    } catch {
        elements.messagesContainer.textContent = 'Ошибка загрузки чата';
    }
}

/**
 * @function sendMessage
 * @description Отправляет новое сообщение в чат и обновляет список сообщений.
 * @param {Event} e - Событие отправки формы.
 * @throws {Error} Если не удаётся отправить сообщение на сервер.
 * @returns {Promise<void>}
 */
async function sendMessage(e) {
    e.preventDefault();
    const messageText = elements.messageInput.value.trim();
    if (!messageText) return;

    elements.messageInput.disabled = true;

    try {
        await fetchData('/api/chat/message', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message: messageText })
        });

        elements.messageInput.value = '';
        updateChatMessages();
    } catch (error) {
        alert(error.message);
    } finally {
        elements.messageInput.disabled = false;
    }
}

let editingNoteId = null;

const noteEditorBlock = document.getElementById('note-editor-inline');
const noteTitleInput = document.getElementById('note-title');
const noteContentInput = document.getElementById('note-content');
const saveNoteButton = document.getElementById('save-note-button');
const cancelNoteButton = document.getElementById('cancel-note-button');
const createNoteButton = document.getElementById('create-note-button');

async function loadNotes() {
    const notes = await fetchData('/api/notes');
    const list = document.getElementById('notes-list');
    list.innerHTML = '';

    // Отрисовка каждой заметки
    notes.forEach(note => {
        const noteDiv = document.createElement('div');
        noteDiv.className = 'note-item';
        noteDiv.innerHTML = `
            <h4>${note.title}</h4>
            <p>${note.content}</p>
            <button onclick="editNote('${note.id}')" data-tooltip="Редактировать заметку"><img style="width: 28px; height: 28px;" src="./src/edit-icon.png"></button>
            <button onclick="deleteNote('${note.id}')" data-tooltip="Удалить заметку"><img style="width: 30px; height: 30px;" src="./src/delete-icon.png"></button>
        `;
        list.appendChild(noteDiv);
    });
}

function openNoteEditor() {
    noteEditorBlock.style.display = 'flex';
}

function closeNoteEditor() {
    noteEditorBlock.style.display = 'none';
    noteTitleInput.value = '';
    noteContentInput.value = '';
    editingNoteId = null;
}


saveNoteButton.addEventListener('click', async () => {
    const title = noteTitleInput.value.trim();
    const content = noteContentInput.value.trim();
    if (!title || !content) return alert('Введите заголовок и текст заметки');

    if (editingNoteId) {
        await updateNote(editingNoteId, title, content);
    } else {
        await createNote(title, content);
    }

    closeNoteEditor();
    await loadNotes();
});

/**
 * Редактирует выбранную заметку.
 * @param {string} noteId
 */
async function editNote(noteId) {
    const notes = await fetchData('/api/notes');
    const note = notes.find(n => n.id === noteId);
    if (note) {
        editingNoteId = note.id;
        noteTitleInput.value = note.title;
        noteContentInput.value = note.content;
        openNoteEditor();
    }
}

async function createNote(title, content) {
    await fetchData('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content })
    });
}

async function updateNote(id, title, content) {
    await fetchData(`/api/notes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content })
    });
}

async function deleteNote(id) {
    await fetchData(`/api/notes/${id}`, { method: 'DELETE' });
    await loadNotes();
}


/**
 * @function logOut
 * @description Выполняет выход пользователя из системы и перенаправляет на главную страницу, если указан redirectUrl.
 * @throws {Error} Если не удаётся выполнить выход с сервера.
 * @returns {Promise<void>}
 */
async function logOut() {
    try {
        const result = await fetchData('/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });

        if (result.redirectUrl) {
            window.location.href = result.redirectUrl;
        }
    } catch (error) {
        alert('Ошибка при выходе: ' + (error.message || 'Неизвестная ошибка'));
    }
}

/**
 * @function init
 * @description Инициализирует интерфейс: навешивает обработчики событий, запускает таймер обновления чата, загружает данные пользователя и курса.
 */
function init() {
    // Обработчики событий
    elements.toggleSliderButton.addEventListener('click', () => toggleSlider('slider'));
    elements.toggleNotesButton.addEventListener('click', async () => {
        toggleSlider('notesSlider');
        await loadNotes();
    });
    elements.toggleAccountButton.addEventListener('click', () => toggleSlider('account_card'));
    elements.toggleChatButton.addEventListener('click', () => toggleSlider('chat_slider'));
    elements.overlay.addEventListener('click', closeAllSliders);

    createNoteButton.addEventListener('click', () => {
        editingNoteId = null;
        noteTitleInput.value = '';
        noteContentInput.value = '';
        openNoteEditor();
    });
    
    cancelNoteButton.addEventListener('click', () => {
        closeNoteEditor();
    });
    

    elements.backToChaptersButton.addEventListener('click', () => {
        elements.lessonsContainer.style.transform = 'translateX(100%)';
        elements.lessonsContainer.style.opacity = '0';

        setTimeout(() => {
            elements.lessonsContainer.style.display = 'none';
            elements.backToChaptersButton.style.display = 'none';
            elements.chaptersList.style.display = 'block';
            elements.chaptersList.style.transform = 'translateX(-100%)';

            setTimeout(() => {
                elements.chaptersList.style.transform = 'translateX(40px)';
                elements.chaptersList.style.opacity = '1';
            }, 50);
        }, 300);
    });

    elements.logoutBtn?.addEventListener('click', logOut);
    elements.chatForm.addEventListener('submit', sendMessage);

    // Загрузка данных
    loadCourseContent();
    loadAccountInfo();

    // Обновление чата
    let chatUpdateInterval;
    /**
     * @function startChatUpdater
     * @description Запускает периодическое обновление сообщений в чате при открытом окне чата.
     */
    function startChatUpdater() {
        chatUpdateInterval = setInterval(() => {
            if (elements.chat_slider.classList.contains('open')) {
                updateChatMessages();
            }
        }, 100000);
    }
    startChatUpdater();
}

document.addEventListener('DOMContentLoaded', init);