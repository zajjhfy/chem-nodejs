document.addEventListener('DOMContentLoaded', () => {
    const usersListContainer = document.getElementById('users-list'); // Контейнер для списка пользователей

    if (usersListContainer) {
        fetch('/users')
            .then(response => response.json())
            .then(users => {
                usersListContainer.innerHTML = ''; // Очистка контейнера перед добавлением новых данных

                users.forEach(user => {
                    const userDiv = document.createElement('div');
                    userDiv.classList.add('user');

                    // Генерация кнопок в зависимости от статуса пользователя
                    let actionButtons = '';
                    if (user.status === 'active') {
                        actionButtons = `
                            <button>Деактивировать пользователя</button>
                            <button>Отправить уведомление</button>
                        `;
                    } else if (user.status === 'pending') {
                        actionButtons = `
                            <button>Активировать пользователя</button>
                            <button>Отправить напоминание</button>
                        `;
                    } else {
                        actionButtons = `
                            <button>Связаться с пользователем</button>
                        `;
                    }

                    // Шаблон для каждого пользователя
                    userDiv.innerHTML = `
                        <div class="info">
                            <p><strong>Имя:</strong> ${user.name}</p>
                            <p><strong>Статус:</strong> ${user.status}</p>
                            <img class="arrow" src="src/arrow_down.png" alt="Toggle Info">
                        </div>
                        <div class="extra-info">
                            <p><strong>ID пользователя:</strong> ${user.id}</p>
                            <p><strong>Email:</strong> ${user.email}</p>
                            <p><strong>Роль:</strong> ${user.role}</p>
                            <p><strong>Группа:</strong> ${user.group}</p>
                            ${actionButtons}
                        </div>
                    `;

                    // Добавляем обработчик для разворачивания/сворачивания
                    userDiv.querySelector('.arrow').addEventListener('click', () => {
                        userDiv.classList.toggle('expanded');
                    });

                    usersListContainer.appendChild(userDiv);
                });
            })
            .catch(error => {
                console.error('Ошибка при загрузке пользователей:', error);
                usersListContainer.innerHTML = '<p>Не удалось загрузить пользователей.</p>';
            });
    }
});
