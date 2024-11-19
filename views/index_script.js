document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');

    // Функциональность входа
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
