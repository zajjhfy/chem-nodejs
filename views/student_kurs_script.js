// Общие элементы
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

// Общая функция для загрузки данных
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

// Управление слайдерами
const sliders = {
    slider: elements.slider,
    notesSlider: elements.notesSlider,
    account_card: elements.account_card,
    chat_slider: elements.chat_slider
};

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

// Закрытие всех слайдеров
function closeAllSliders() {
    Object.values(sliders).forEach(slider => slider.classList.remove('open'));
    elements.overlay.classList.remove('active');
}

// Загрузка и отображение контента курса
async function loadCourseContent() {
    try {
        const chapters = await fetchData('/api/course-content');
        renderCourseContent(chapters);
    } catch {
        elements.mainContainer.innerHTML = '<p>Ошибка загрузки курса</p>';
    }
}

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

function formatLessonNumber(order_number) {
    return order_number.replace(/0$/, '');
}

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

// Загрузка и отображение урока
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

function createLessonHTML(lesson, content) {
    return `
        <div class="lesson-content">
            ${renderLessonContent(content, lesson.type)}
        </div>
    `;
}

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
            return `<p>${block.content}</p>`;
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
                    <p>${c.description}</p>
                    <div class="vr-features">
                        ${c.features.map(feature => `
                            <div class="vr-feature">
                                <h3>${feature.title}</h3>
                                <ul class="feature-details">
                                    ${feature.details.map(detail => `<li>${detail}</li>`).join('')}
                                </ul>
                            </div>
                        `).join('')}
                    </div>
                    ${c.example ? `
                        <div class="vr-example">
                            <h3>${c.example.title}</h3>
                            <p>${c.example.description}</p>
                        </div>` : ''}
                    <div class="vr-conclusion">
                        <p>${c.conclusion}</p>
                        ${c.cta ? `<p class="cta">${c.cta}</p>` : ''}
                        ${c.question ? `<div class="reflection-question">${c.question}</div>` : ''}
                    </div>
                </div>`;
        case 'subtitle':
            // Добавляем обработку для subtitle
            return `<h2 class="lesson-subtitle">${block.content}</h2>`;
        default:
            return '';
    }
}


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

// Показ кода с таймером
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


// Управление чатом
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

async function sendMessage(e) {
    e.preventDefault();
    const messageText = elements.messageInput.value.trim();
    if (!messageText) return;

    elements.messageInput.disabled = true;
    
    try {
        await fetchData('/api/chat/message', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({message: messageText})
        });
        
        elements.messageInput.value = '';
        updateChatMessages();
    } catch (error) {
        alert(error.message);
    } finally {
        elements.messageInput.disabled = false;
    }
}

// Выход из системы
async function logOut() {
    try {
        const result = await fetchData('/logout', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'}
        });
        
        if (result.redirectUrl) {
            window.location.href = result.redirectUrl;
        }
    } catch (error) {
        alert('Ошибка при выходе: ' + (error.message || 'Неизвестная ошибка'));
    }
}

// Инициализация
function init() {
    // Обработчики событий
    elements.toggleSliderButton.addEventListener('click', () => toggleSlider('slider'));
    elements.toggleNotesButton.addEventListener('click', () => toggleSlider('notesSlider'));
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