document.addEventListener('DOMContentLoaded', () => {
    const usersListContainer = document.getElementById('users-list'); // Контейнер для списка пользователей

    if (usersListContainer) {
        fetch('/users')
            .then(response => response.json())
            .then(users => {
                usersListContainer.innerHTML = ''; // Очистка контейнера перед добавлением новых данных

                users.forEach(user => {
                    if (user.role === 'admin' || user.role === 'student') {
                        return; // Пропускаем администраторов и студентов
                    }

                    const userDiv = document.createElement('div');
                    userDiv.classList.add('user');

                    // Генерация кнопок для пользователей
                    let actionButtons = '';
                    if (user.status === 'Активен') {
                        actionButtons = ` 
                            <button class="button" onclick="deleteUser(${user.id}, '${user.name}')">Удалить аккаунт преподавателя</button>
                            <button class="button" onclick="editUser(${user.id}, '${user.name}')">Редактировать информацию о преподавателе</button>
                        `;
                    } else if (user.status === 'Ожидает подтверждения') {
                        actionButtons = ` 
                            <button class="button" onclick="activateUser(${user.id}, '${user.name}')">Подтвердить аккаунт преподавателя</button>
                            <button class="button" onclick="rejectUser(${user.id}, '${user.name}')">Отклонить и удалить заявку на создание аккаунта</button>
                        `;
                    }

                    // Шаблон для каждого пользователя
                    let groupsHtml = '';
                    if (user.groups) {
                        user.groups.forEach(group => {
                            // Если пользователь - учитель, показываем студентов в группе
                            if (user.role === 'teacher') {
                                groupsHtml += `
                                    <div class="group">
                                        <p><strong>Группа:</strong> ${group.name}</p>
                                        ${group.students && group.students.length > 0 ? `
                                            <ul class="students">
                                                ${group.students.map(student => {
                                                    // Кнопки действий для студентов
                                                    let StudentActionButtons = '';
                                                    if (student.status === 'Активен') {
                                                        StudentActionButtons = ` 
                                                            <button class="button" onclick="deleteStudent(${student.id})">Удалить аккаунт студента</button>
                                                            <button class="button" onclick="editStudent(${student.id})">Редактировать информацию о студенте</button>
                                                        `;
                                                    } else if (student.status === 'Ожидает подтверждения') {
                                                        StudentActionButtons = ` 
                                                            <button class="button" onclick="approveStudent(${student.id})">Подтвердить аккаунт студента</button>
                                                            <button class="button" onclick="rejectStudent(${student.id})">Отклонить и удалить заявку на создание аккаунта</button>
                                                        `;
                                                    }

                                                    // Отображение студента с его кнопками
                                                    return `
                                                        <li>
                                                            <p><strong>Имя студента - </strong> ${student.name}</p>
                                                            <p><strong>Email - </strong> ${student.email}</p>
                                                            <p><strong>ID - </strong> ${student.id}</p>
                                                            <p><strong>Статус: </strong> ${student.status}</p>
                                                            ${StudentActionButtons}
                                                        </li>
                                                    `;
                                                }).join('')}
                                            </ul>
                                        ` : '<p>В этой группе нет студентов.</p>'}
                                    </div>
                                `;
                            }
                        });
                    }

                    // Разметка пользователя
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

// Функция для показа уведомления в правом нижнем углу
function showNotification(message) {
    // Создаем элемент уведомления
    const notification = document.createElement('div');
    notification.classList.add('notification');
    notification.textContent = message;

    // Добавляем уведомление в body
    document.body.appendChild(notification);

    // Через 3 секунды скрываем уведомление
    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => {
            notification.remove();
        }, 500); // Задержка для плавного исчезновения
    }, 3000); // Убираем уведомление через 3 секунды
}

// Функции обработки кнопок

function deleteUser(userId) {
    // Логика для удаления пользователя
    console.log(`Удалить пользователя с ID: ${userId}`);
    // Здесь можно выполнить запрос на сервер для удаления
}

function editUser(userId) {
    // Логика для редактирования информации о пользователе
    console.log(`Редактировать информацию о пользователе с ID: ${userId}`);
    // Здесь можно открыть форму для редактирования данных пользователя
}

async function activateUser(userId, userName) {
    try {
        const response = await fetch(`/api/users/activate/${userId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            throw new Error('Ошибка при активации пользователя');
        }

        const data = await response.json();
        console.log('Пользователь активирован:', data);

        // Показываем уведомление
        showNotification(`Аккаунт пользователя ${userName} был активирован`);

    } catch (error) {
        console.error('Ошибка fetchAPI:', error);
    }
}



function rejectUser(userId) {
    // Логика для отклонения аккаунта пользователя
    console.log(`Отклонить аккаунт пользователя с ID: ${userId}`);
    // Здесь можно выполнить запрос на сервер для отклонения аккаунта
}

function deleteStudent(studentId) {
    // Логика для удаления студента
    console.log(`Удалить студента с ID: ${studentId}`);
    // Здесь можно выполнить запрос на сервер для удаления студента
}

function editStudent(studentId) {
    // Логика для редактирования информации о студенте
    console.log(`Редактировать информацию о студенте с ID: ${studentId}`);
    // Здесь можно открыть форму для редактирования данных студента
}

function approveStudent(studentId) {
    // Логика для подтверждения аккаунта студента
    console.log(`Подтвердить аккаунт студента с ID: ${studentId}`);
    // Здесь можно выполнить запрос на сервер для подтверждения студента
}

function rejectStudent(studentId) {
    // Логика для отклонения аккаунта студента
    console.log(`Отклонить аккаунт студента с ID: ${studentId}`);
    // Здесь можно выполнить запрос на сервер для отклонения студента
}
