document.addEventListener('DOMContentLoaded', () => {
    const usersListContainer = document.getElementById('users-list'); // Контейнер для списка пользователей

    if (usersListContainer) {
        fetch('/users')
            .then(response => response.json())
            .then(users => {
                usersListContainer.innerHTML = ''; // Очистка контейнера перед добавлением новых данных

                users.forEach(user => {
                    // Пропускаем администраторов
                    if (user.role === 'admin') {
                        return; // Если роль пользователя - "admin", пропускаем его
                    }

                    if (user.role === 'student') {
                        return; // Если роль пользователя - "admin", пропускаем его
                    }

                    const userDiv = document.createElement('div');
                    userDiv.classList.add('user');

                    // Генерация кнопок в зависимости от статуса пользователя
                    let actionButtons = '';
                    if (user.status === 'Активен') {
                        actionButtons = ` 
                            <button class="button">Удалить пользователя</button>
                            <button class="button">Редактировать информацию о пользователе</button>
                        `;
                    } else if (user.status === 'Ожидает подтверждения') {
                        actionButtons = ` 
                            <button class="button">Подтвердить аккаунт пользователя</button>
                            <button class="button">Отклонить и удалить заявку на создание аккаунта</button>
                        `;
                    }

                    // Шаблон для каждого пользователя
                    let groupsHtml = '';
                    if (user.groups) {
                        user.groups.forEach(group => {
                            // Только для учителей, отображаем студентов в группе
                            if (user.role === 'teacher') {
                                groupsHtml += `
                                    <div class="group">
                                        <p><strong>Группа:</strong> ${group.name}</p>
                                        ${group.students && group.students.length > 0 ? `
                                            <ul class="students">
                                                ${group.students.map(student => `
                                                    <li>
                                                        <p><strong>Имя студента:</strong> ${student.name}</p>
                                                        <p><strong>Email:</strong> ${student.email}</p>
                                                        <p><strong>Статус:</strong> ${student.status}</p>
                                                    </li>
                                                `).join('')}
                                            </ul>
                                        ` : '<p>Нет студентов в этой группе.</p>'}
                                    </div>
                                `;
                            }
                        });
                    }

                    userDiv.innerHTML = `
                        <div class="info">
                            <h1><strong>Имя:</strong> ${user.name}</h1>
                            <p><strong>Статус:</strong> ${user.status}</p>
                        </div>
                        <div class="extra-info">
                            <p><strong>ID пользователя:</strong> ${user.id}</p>
                            <p><strong>Email:</strong> ${user.email}</p>
                            <p><strong>Роль:</strong> ${user.role}</p>
                            ${groupsHtml}
                            ${actionButtons}
                        </div>
                    `;

                    usersListContainer.appendChild(userDiv);
                });
            })
            .catch(error => {
                console.error('Ошибка при загрузке пользователей:', error);
                usersListContainer.innerHTML = '<p>Не удалось загрузить пользователей.</p>';
            });
    }
});
