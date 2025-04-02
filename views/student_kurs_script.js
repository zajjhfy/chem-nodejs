const toggleSliderButton = document.getElementById('toggle-slider');
const toggleNotesButton = document.getElementById('toggle-notes');
const toggleAccountButton = document.getElementById('account-button');
const slider = document.getElementById('slider');
const account_card = document.getElementById('account-card');
const notesSlider = document.getElementById('notes-slider');
const overlay = document.getElementById('overlay');
const chaptersList = document.getElementById('chapters-list');
const lessonsContainer = document.getElementById('lessons-container');
const lessonsList = document.getElementById('lessons-list');
const backToChaptersButton = document.getElementById('back-to-chapters');
const lessonContent = document.getElementById('lesson-content');
const mainContainer = document.getElementById('main-container');
const logoutBtn = document.getElementById('logout');

async function loadCourseContent() {
    try {
        const response = await fetch('/api/course-content', {
            credentials: 'include'
        });
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const chapters = await response.json();
        renderCourseContent(chapters);
    } catch (error) {
        console.error('Ошибка:', error);
        mainContainer.innerHTML = '<p>Ошибка загрузки курса</p>';
    }
}

async function loadAccountInfo() {
    try {
        const response = await fetch('/api/account-info');
        
        if (!response.ok) throw new Error('Ошибка загрузки');
        
        const accInfo = await response.json();
        
        if (accInfo.length > 0) {
            renderAccountInfo(accInfo[0]);
        } else {
            throw new Error('Данные отсутствуют');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        document.getElementById('account-info').innerHTML = '<p>Ошибка загрузки аккаунта</p>';
    }
}

function renderAccountInfo(user) {
    try {
        const account_container = document.getElementById('account-info');
        let status = user.status_id == 2 ? 'Активен' : 'Ожидает активации';
        
        account_container.innerHTML = `
            <p><strong>${user.name}</strong></p>
            <p><strong>${user.email}</strong></p>
            <p><strong>Студент</strong></p>
            <p><strong>Статус - ${status}</strong></p>
        `;
    } catch (error) {
        console.error('Ошибка загрузки данных аккаунта:', error);
    }
}

function renderCourseContent(chapters) {
    chaptersList.innerHTML = '';
    lessonsList.innerHTML = '';
    backToChaptersButton.style.display = 'none'; 

    chapters.forEach(chapter => {
        const chapterItem = document.createElement('li');
        chapterItem.className = 'chapter-item';
        chapterItem.textContent = `${chapter.order_number}. ${chapter.name}`;
        chapterItem.addEventListener('click', () => {
            chaptersList.style.transform = 'translateX(-100%)';
            chaptersList.style.opacity = '0';

            setTimeout(() => {
                chaptersList.style.display = 'none';
                lessonsContainer.style.display = 'block';
                backToChaptersButton.style.display = 'block'; 
                lessonsContainer.style.transform = 'translateX(100%)';

                setTimeout(() => {
                    lessonsContainer.style.transform = 'translateX(0)';
                    lessonsContainer.style.opacity = '1';
                }, 50);

                renderLessons(chapter);
            }, 300);
        });

        chaptersList.appendChild(chapterItem);
    });
}

function renderLessons(chapter) {
    lessonsList.innerHTML = '';
    chapter.lessons.forEach(lesson => {
        const lessonItem = document.createElement('li');
        lessonItem.className = 'lesson-item';
        lessonItem.textContent = `${lesson.order_number} ${lesson.name}`;
        lessonItem.addEventListener('click', () => loadLesson(lesson));
        lessonsList.appendChild(lessonItem);
    });
}


async function loadLesson(lesson) {
    try {
        document.getElementById('current-lesson-title').textContent = `${lesson.order_number} ${lesson.name}`;
        
        lessonContent.innerHTML = `
            <div class="lesson-info">
                <p>Тип: ${lesson.type}</p>
                ${lesson.max_score ? `<p>Максимальный балл: ${lesson.max_score}</p>` : ''}
                ${lesson.student_score !== null ? `<p class="your-score">Ваш результат: ${lesson.student_score}</p>` : ''}
            </div>
            <div class="lesson-text">
                <p>Контент урока будет здесь...</p>
            </div>
        `;
        
        closeSliders();
    } catch (error) {
        console.error('Ошибка загрузки урока:', error);
    }
}

function toggleSlider() {
    slider.classList.toggle('open');
    overlay.classList.toggle('active');
    notesSlider.classList.remove('open');
}

function toggleNotesSlider() {
    notesSlider.classList.toggle('open');
    overlay.classList.toggle('active');
    slider.classList.remove('open');
}

function toggleAccount(){
    account_card.classList.toggle('open');
    slider.classList.remove('open');
    overlay.classList.remove('active');
}

function closeSliders() {
    slider.classList.remove('open');
    notesSlider.classList.remove('open');
    account_card.classList.remove('open');
    overlay.classList.remove('active');
}

async function logOut(logoutBtn){
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            
            try {
                const response = await fetch('/logout', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });

                const result = await response.json();
                
                if (response.ok) {
                    window.location.href = result.redirectUrl || '/index.html';
                } else {
                    alert('Ошибка при выходе: ' + (result.error || 'Неизвестная ошибка'));
                }
            } catch (error) {
                console.error('Ошибка:', error);
                alert('Произошла ошибка при отправке запроса на сервер.');
            }
        });
    }
}

function init() {
    toggleSliderButton.addEventListener('click', toggleSlider);
    toggleNotesButton.addEventListener('click', toggleNotesSlider);
    toggleAccountButton.addEventListener('click', toggleAccount);
    overlay.addEventListener('click', closeSliders);
    backToChaptersButton.addEventListener('click', () => {
        lessonsContainer.style.transform = 'translateX(100%)';
        lessonsContainer.style.opacity = '0';
    
        setTimeout(() => {
            lessonsContainer.style.display = 'none';
            backToChaptersButton.style.display = 'none'; // Скрываем кнопку при возврате
            chaptersList.style.display = 'block';
            chaptersList.style.transform = 'translateX(-100%)';
    
            setTimeout(() => {
                chaptersList.style.transform = 'translateX(40px)';
                chaptersList.style.opacity = '1';
            }, 50);
        }, 300);
    });

    logOut(logoutBtn);
    loadCourseContent();
    loadAccountInfo();
}

document.addEventListener('DOMContentLoaded', function() {
    init();
});