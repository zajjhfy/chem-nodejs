/**
 * @file login_script.js
 * @module loginScript
 * @description Модуль авторизации
 * @author Артём Зубарев
 * @version 1.0.0
 */

/**
 * @function onDOMContentLoaded
 * @description Обработчик события загрузки DOM.
 * Навешивает обработчик отправки формы входа.
 * @listens document#DOMContentLoaded
 */
document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');

    /**
     * @function onSubmitLoginForm
     * @description Обработчик отправки формы входа.
     * Отправляет данные формы на сервер, обрабатывает ответ и перенаправляет пользователя.
     * @param {Event} e - Событие отправки формы.
     * @returns {Promise<void>} Асинхронная функция без возвращаемого значения.
     */
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(loginForm);
        const login_data = Object.fromEntries(formData);

        try {
            const response = await fetch('/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(login_data)
            });

            const result = await response.json();

            if (response.ok) {
                alert('Вход успешен: ' + result.message);
                // Перенаправляем на страницу в зависимости от роли
                window.location.href = result.redirectUrl;
            } else {
                alert('Ошибка: ' + result.message);
            }
        } catch (error) {
            console.error('Ошибка:', error);
        }
    });
});
