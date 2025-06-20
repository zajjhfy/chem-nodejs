/**
 * @file teacher_menu_script.js
 * @module teacherMenuScript
 * @description Скрипт страницы преподавателя: управление курсами, уроками, чатом, аккаунтом и UI.
 * @author Артём Зубарев
 * @version 1.0.0
 */

/**
 * @typedef {Object} Elements
 * @property {HTMLElement} toggleSliderButton - Кнопка открытия основного слайдера
 * @property {HTMLElement} toggleAccountButton - Кнопка открытия слайдера аккаунта
 * @property {HTMLElement} toggleChatButton - Кнопка открытия чат-слайдера
 * @property {HTMLElement} slider - Основной слайдер
 * @property {HTMLElement} account_card - Слайдер информации об аккаунте
 * @property {HTMLElement} chat_slider - Слайдер чата
 * @property {HTMLElement} overlay - Полупрозрачный фон под слайдерами
 * @property {HTMLElement} chaptersList - Список глав курса
 * @property {HTMLElement} lessonsContainer - Контейнер для списка уроков
 * @property {HTMLElement} lessonsList - Список уроков выбранной главы
 * @property {HTMLElement} backToChaptersButton - Кнопка возврата к списку глав
 * @property {HTMLElement} lessonContent - Контейнер с содержимым урока
 * @property {HTMLElement} mainContainer - Главный контейнер страницы
 * @property {HTMLElement} logoutBtn - Кнопка выхода из системы
 * @property {HTMLElement} messagesContainer - Контейнер для сообщений чата
 * @property {HTMLInputElement} messageInput - Поле ввода текста сообщения
 * @property {HTMLFormElement} chatForm - Форма отправки сообщения
 * @property {HTMLElement} vrCodeBlock - Блок для кода VR-шлема
 * @property {HTMLElement} vrCodeElement - Элемент с самим кодом VR-шлема
 * @property {HTMLElement} chatList - Список доступных чатов
 * @property {HTMLElement} chatHeader - Заголовок чат-слайдера
 * @property {HTMLDivElement} timerElement - Элемент для отображения таймера
*/

/**
 * @type {Elements}
 * @description Ссылка на все ключевые элементы страницы.
 */
const elements = {
    toggleSliderButton: document.getElementById('toggle-slider'),
    toggleAccountButton: document.getElementById('account-button'),
    toggleChatButton: document.getElementById('chat-button'),
    slider: document.getElementById('slider'),
    account_card: document.getElementById('account-card'),
    chat_slider: document.getElementById('chat'),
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
    chatList: document.getElementById('chat-list'),
    chatHeader: document.getElementById('chat-header'),
    timerElement: document.createElement('div')
};

/**
 * @function fetchData
 * @description Универсальная асинхронная функция для выполнения fetch-запросов с обработкой ошибок.
 * Использует credentials: 'include' для отправки cookies и сессий.
 * @param {string} url - URL для запроса.
 * @param {RequestInit} [options={}] - Опции fetch (метод, заголовки, тело и т.д.).
 * @returns {Promise<any>} Распарсенный JSON-ответ.
 * @throws {Error} При неуспешном HTTP-коде или сетевой ошибке.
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

/**
 * @typedef {Object.<string, HTMLElement>} SliderMap
 * @description Карта всех слайдеров по имени.
 */
const sliders = {
    slider: elements.slider,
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
    Object.entries(sliders).forEach(([name, slider]) => {
        if (name === sliderName) {
            slider.classList.toggle('open');
        } else {
            slider.classList.remove('open');
        }
    });

    const isAnyOpen = Object.values(sliders).some(s => s.classList.contains('open'));
    elements.overlay.classList.toggle('active', isAnyOpen);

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

/**
 * @function showLessons
 * @description Анимирует переход к списку уроков выбранной главы.
 * @param {Object} chapter - Объект главы курса.
 */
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
 * @function setupCollapsibleLesson
 * @description Настраивает сворачиваемые/разворачиваемые блоки контента урока.
 */
function setupCollapsibleLesson() {
    const lessonHeaders = document.querySelectorAll('.lesson-header');

    lessonHeaders.forEach(header => {
        const button = header.querySelector('.toggle-button');
        const wrapper = header.nextElementSibling;

        wrapper.style.maxHeight = '0';
        wrapper.classList.remove('expanded');
        button.classList.remove('expanded');

        header.addEventListener('click', () => {
            if (wrapper.classList.contains('expanded')) {
                // Сворачиваем
                wrapper.style.maxHeight = wrapper.scrollHeight + 'px';
                setTimeout(() => {
                    wrapper.classList.remove('expanded');
                    wrapper.style.maxHeight = '0';
                    button.classList.remove('expanded');
                }, 10);
            } else {
                // Разворачиваем
                wrapper.classList.add('expanded');
                wrapper.style.maxHeight = wrapper.scrollHeight + 'px';
                button.classList.add('expanded');

                setTimeout(() => {
                    if (wrapper.classList.contains('expanded')) {
                        wrapper.style.maxHeight = 'none';
                    }
                }, 500);
            }
        });
    });
}

/**
 * @function renderStudentResults
 * @description Отрисовывает таблицы с результатами студентов для урока.
 * @param {number|string} lessonId - ID урока.
 * @param {Array<Object>} resultsData - Данные оценок студентов.
 */
function renderStudentResults(lessonId, resultsData) {
    const lessonContainer = document.querySelector(`.lesson-content[data-lesson-id="${lessonId}"]`);
    if (!lessonContainer) return;

    const resultsContainer = document.createElement('div');
    resultsContainer.className = 'student-results-container';

    const lessonResults = resultsData.find(item => item.lesson_id == lessonId);
    if (!lessonResults) {
        resultsContainer.innerHTML = '<p>Нет данных об оценках для этого урока</p>';
        lessonContainer.appendChild(resultsContainer);
        return;
    }

    lessonResults.groups.forEach(group => {
        const groupTable = document.createElement('div');
        groupTable.className = 'group-results-table';

        groupTable.innerHTML = `
            <h3>${group.group_name}</h3>
            <table>
                <thead>
                    <tr>
                        <th>Студент</th>
                        <th>Оценка</th>
                        <th>Дата</th>
                    </tr>
                </thead>
                <tbody>
                    ${group.students.map(student => `
                        <tr>
                            <td>${student.name}</td>
                            <td class="grade-${student.grade === 'Зачёт' ? 'passed' : 'failed'}">
                                ${student.grade}
                            </td>
                            <td>${student.grade_date ? new Date(student.grade_date).toLocaleDateString() : '-'}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;

        resultsContainer.appendChild(groupTable);
    });

    lessonContainer.appendChild(resultsContainer);
}

/**
 * @function loadLesson
 * @description Загружает и отображает содержимое выбранного урока,
 * а также результаты студентов.
 * @param {Object} lesson - Объект урока.
 */
async function loadLesson(lesson) {
    try {
        const formattedNumber = formatLessonNumber(lesson.order_number);

        document.getElementById('current-lesson-title').textContent =
            `${formattedNumber} ${lesson.name} (${getLessonTypeName(lesson.type)})`;

        const { content } = await fetchData(`/api/lessons/${lesson.id}/content`);

        elements.lessonContent.innerHTML = createLessonHTML(lesson, content);
        elements.lessonContent.setAttribute('data-lesson-id', lesson.id);

        try {
            const resultsData = await fetchData('/api/teacher/grades');
            renderStudentResults(lesson.id, resultsData);
        } catch (error) {
            console.error('Ошибка загрузки результатов:', error);
        }

        const dynamicTitle = document.getElementById('dynamic-lesson-title');
        if (dynamicTitle) {
            dynamicTitle.textContent = `${formattedNumber} ${lesson.name} (${getLessonTypeName(lesson.type)})`;
        }

        setupCollapsibleLesson();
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
        <div class="lesson-content" data-lesson-id="${lesson.id}">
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
    return `
        <div class="lesson-content-container">
            <div class="lesson-header">
                <h1 id="dynamic-lesson-title"></h1>
                <button class="toggle-button">▲</button>
            </div>
            <div class="lesson-content-wrapper">
                <div class="lesson-main-content">
                    ${html}
                </div>
            </div>
        </div>
    `;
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
 * @description Загружает и отображает информацию об аккаунте преподавателя.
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
 * @description Отрисовывает карточку с информацией о пользователе.
 * @param {Object} user - Данные пользователя.
 */
async function renderAccountInfo(user) {
    const status = user.status_id == 2 ? 'Активен' : 'Ожидает активации';
    document.getElementById('account-info').innerHTML = `
        <p><strong>${user.name}</strong></p>
        <p><strong>${user.email}</strong></p>
        <p><strong>Преподаватель</strong></p>
        <p><strong>Статус - ${status}</strong></p>`;
}

/**
 * @function updateChatMessages
 * @description Обновляет список доступных чатов и сообщений в текущем чате.
 * @param {?string} [chatId=null] - Опциональный ID чата для активации.
 */
async function updateChatMessages(chatId = null) {
    try {
        const chatData = await fetchData('/api/chat');
        
        const groupsResponse = await fetchData('/api/groups');
        const validGroupIds = groupsResponse.map(g => g.id);
        
        chatData.availableChats = chatData.availableChats.filter(chat => 
            !chat.groupId || validGroupIds.includes(chat.groupId)
        );
        elements.messagesContainer.innerHTML = '';

        if (chatId) {
            await fetchData('/api/chat/active', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ chatId })
            });
        }

        renderChatList(chatData.availableChats);

        if (!chatData.currentChat?.messages?.length) {
            elements.messagesContainer.textContent = 'Сообщений пока нет.';
            return;
        }

        chatData.currentChat.messages.forEach(msg => {
            const isMyMessage = msg.senderId === chatData.currentChat.participants.sender.id;
            const senderName = isMyMessage ? 'Вы' : msg.senderName || 'Преподаватель';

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
 * @function renderChatList
 * @description Отрисовывает панель со списком доступных чатов.
 * @param {Array<Object>} availableChats - Массив объектов чатов.
 */
function renderChatList(availableChats) {
    console.log('Received chats data:', availableChats);
    elements.chatList.innerHTML = '';

    const groupedChats = availableChats.reduce((groups, chat) => {
        const groupId = chat.groupId || 'default';
        if (!groups[groupId]) {
            groups[groupId] = {
                groupId,
                groupName: chat.groupName || 'Без группы',
                chats: []
            };
        }
        groups[groupId].chats.push(chat);
        return groups;
    }, {});

    for (const groupId in groupedChats) {
        const group = groupedChats[groupId];

        const groupHeader = document.createElement('div');
        groupHeader.className = 'chat-group-header';
        groupHeader.textContent = group.groupName;
        elements.chatList.appendChild(groupHeader);

        group.chats.forEach(chat => {
            const chatItem = document.createElement('div');
            chatItem.className = 'chat-list-item';
            chatItem.textContent = chat.participantName;
            chatItem.addEventListener('click', () => {
                updateChatMessages(chat.chatId);
            });
            elements.chatList.appendChild(chatItem);
        });
    }
}

/**
 * @function sendMessage
 * @description Отправляет сообщение из формы чата.
 * @param {Event} e - Событие отправки формы.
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

/**
 * @function logOut
 * @description Выполняет выход из системы и перенаправление.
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
 * @description Инициализирует страницу: навешивает обработчики,
 * загружает курс, информацию об аккаунте и запускает авто-обновление чата.
 * @listens document#DOMContentLoaded
 */
function init() {
    // Обработчики событий
    elements.toggleSliderButton.addEventListener('click', () => toggleSlider('slider'));
    elements.toggleAccountButton.addEventListener('click', () => toggleSlider('account_card'));
    elements.toggleChatButton.addEventListener('click', () => toggleSlider('chat_slider'));
    elements.overlay.addEventListener('click', closeAllSliders);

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