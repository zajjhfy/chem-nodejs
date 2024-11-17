document.addEventListener('DOMContentLoaded', () => {
    const usersListContainer = document.getElementById('users-list'); // Контейнер для списка пользователей
    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');
    const signInTab = document.querySelector('.signin-active');
    const signUpTab = document.querySelector('.signup-inactive');

    // Переключение между формами
    signInTab.addEventListener('click', () => {
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
        signInTab.classList.add('active');
        signUpTab.classList.remove('active');
    });

    signUpTab.addEventListener('click', () => {
        loginForm.style.display = 'none';
        signupForm.style.display = 'block';
        signUpTab.classList.add('active');
        signInTab.classList.remove('active');
    });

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
    
    // Функциональность регистрации
    signupForm.addEventListener('submit', async (e) => {
        const formData = new FormData(signupForm);
        const signup_data = Object.fromEntries(formData);

        try {
            const response = await fetch('/signup', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(signup_data)
            });

            const result = await response.json();

            if (response.ok) {
                alert(result.message);
            } else {
                alert(result.message);
            }
        } catch (error) {
            console.error('Ошибка:', error);
        }
    });

    // Обновление размеров экрана
    function updateDimensions() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        
        const widthElement = document.getElementById('width');
        const heightElement = document.getElementById('height');
        
        if (widthElement) {
            widthElement.textContent = width;
        }
        
        if (heightElement) {
            heightElement.textContent = height;
        }
    }

    window.addEventListener('resize', updateDimensions);
    document.addEventListener('DOMContentLoaded', updateDimensions);
});
