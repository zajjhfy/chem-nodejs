/**
 * @file index_script.js
 * @module mainMenuScript
 * @description Скрипт главной страницы сайта
 * @author Артём Зубарев
 * @version 1.0.0
 */

/**
 * @function onDOMContentLoaded
 * @description Обработчик события загрузки DOM.
 * Навешивает обработчик клика на элемент с id "login",
 * при клике происходит переход на страницу авторизации.
 * @listens document#DOMContentLoaded
 */
document.addEventListener('DOMContentLoaded', () => {
    const login = document.getElementById('login');
    login.addEventListener('click', () => {
        window.location.href = '/login.html';
    });
});
