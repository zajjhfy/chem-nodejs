/**
 * @file register_script.js
 * @module registerScript
 * @description Модуль регистрации с возможностью перехода на страницу входа
 * @author Зубарев Артём
 * @version 1.0.0
 */

/**
 * @function onDOMContentLoaded
 * @description Обработчик события загрузки DOM.
 * Навешивает обработчики отправки формы регистрации и перехода на страницу входа.
 * @listens document#DOMContentLoaded
 */
document.addEventListener('DOMContentLoaded', () => {
    const registerForm = document.getElementById('register-form');
    const loginButton = document.getElementById('button_login');

    /**
     * @function onSubmitRegisterForm
     * @description Обработчик отправки формы регистрации.
     * Отправляет данные формы на сервер, обрабатывает ответ и перенаправляет пользователя.
     * @param {Event} e - Событие отправки формы.
     * @returns {Promise<void>} Асинхронная функция без возвращаемого значения.
     */
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(registerForm);
        const registerData = Object.fromEntries(formData);

        // Валидация роли
        if (registerData.role !== 'student' && registerData.role !== 'teacher') {
            alert('Ошибка: Роль должна быть "student" или "teacher"');
            return;
        }

        try {
            const response = await fetch('/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(registerData)
            });

            const result = await response.json();

            if (response.ok) {
                alert('Регистрация успешна: ' + result.message);
                window.location.href = result.redirectUrl;
            } else {
                alert('Ошибка: ' + result.message);
            }
        } catch (error) {
            console.error('Ошибка:', error);
            alert('Произошла ошибка при регистрации');
        }
    });

    /**
     * @function onClickLoginButton
     * @description Обработчик клика по кнопке входа.
     * Перенаправляет пользователя на страницу входа.
     */
    loginButton.addEventListener('click', () => {
        window.location.href = '/login.html'; 
    });
});