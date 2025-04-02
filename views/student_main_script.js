document.addEventListener('DOMContentLoaded', function() {
    const toggleSliderButton = document.getElementById('toggle-slider');
    const slider = document.getElementById('slider');
    const overlay = document.getElementById('overlay');
    const lessonsList = document.getElementById('lessons-list');
    const accountButton = document.getElementById('account-button');
    const accountWindow = document.getElementById('account-window');

    const lessons = [
        "Урок 1.1 - Вещество",
        "Урок 1.2 - Физические и химические превращения",
        "Урок 1.3 - Атомы и молекулы"
    ];

    // Заполняем список уроков
    lessons.forEach(lesson => {
        const li = document.createElement('li');
        li.textContent = lesson;
        lessonsList.appendChild(li);
    });

    // Открытие/закрытие слайдера
    toggleSliderButton.addEventListener('click', function() {
        slider.classList.toggle('open');
        overlay.classList.toggle('active');
    });

    // Закрытие слайдера при клике на оверлей
    overlay.addEventListener('click', function() {
        slider.classList.remove('open');
        overlay.classList.remove('active');
    });

    // Открытие окна аккаунта
    accountButton.addEventListener('click', function() {
        accountWindow.classList.toggle('active');
    });
});