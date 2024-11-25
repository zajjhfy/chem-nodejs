// Функция для получения и рендера пользователей
async function renderUsers() {
    const usersListContainer = document.getElementById('users-list');
    if (!usersListContainer) {
        console.error('Контейнер для списка пользователей не найден!');
        return;
    }

    try {
        const response = await fetch('/users');
        if (!response.ok) {
            throw new Error(`Ошибка загрузки пользователей: ${response.status}`);
        }

        const users = await response.json();
        usersListContainer.innerHTML = ''; // Очищаем контейнер перед добавлением новых данных

        let usersHTML = ''; // Строка для накопления HTML
        users.forEach(user => {
            if (user.role === 'admin' || user.role === 'student') {
                return; // Пропускаем администраторов и студентов
            }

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

            let groupsHtml = '';
            if (user.groups) {
                user.groups.forEach(group => {
                    if (user.role === 'teacher') {
                        groupsHtml += `
                            <div style="border-left: solid #000000; padding-left: 7px;" class="group">
                                <p><strong>Группа:</strong> ${group.name}</p>
                                ${group.students && group.students.length > 0 ? `
                                    <ul class="students">
                                        ${group.students.map(student => {
                                            let StudentActionButtons = '';
                                            if (student.status === 'Активен') {
                                                StudentActionButtons = `
                                                    <button class="button" onclick="deleteStudent(${student.id}, '${student.name}')">Удалить аккаунт студента</button>
                                                    <button class="button" onclick="editStudent(${student.id}, '${student.name}')">Редактировать информацию о студенте</button>
                                                `;
                                            } else if (student.status === 'Ожидает подтверждения') {
                                                StudentActionButtons = `
                                                    <button class="button" onclick="activateStudent(${student.id}, '${student.name}')">Подтвердить аккаунт студента</button>
                                                    <button class="button" onclick="rejectStudent(${student.id}, '${student.name}')">Отклонить и удалить заявку на создание аккаунта</button>
                                                `;
                                            }

                                            return `
                                                <li style="border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                                                    <p><strong>Имя студента:</strong> ${student.name}</p>
                                                    <p><strong>Email:</strong> ${student.email}</p>
                                                    <p><strong>ID:</strong> ${student.id}</p>
                                                    <p class="student-status"><strong>Статус:</strong> ${student.status}</p>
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

            usersHTML += `
                <div class="user">
                    <div class="info">
                        <h1 style="border-bottom: solid #000000;"><strong>${user.name}</strong></h1>
                        <p class="user-status"><strong>Статус:</strong> ${user.status}</p>
                    </div>
                    <div class="extra-info">
                        <p><strong>ID пользователя:</strong> ${user.id}</p>
                        <p><strong>Email:</strong> ${user.email}</p>
                        <p><strong>Роль:</strong> ${user.role}</p>
                        ${groupsHtml}
                        ${actionButtons}
                    </div>
                </div>
            `;
        });

        // Добавляем все пользователи в DOM за один раз
        usersListContainer.innerHTML = usersHTML;

    } catch (error) {
        console.error('Ошибка при загрузке пользователей:', error);
        usersListContainer.innerHTML = '<p>Не удалось загрузить пользователей.</p>';
    }
}


// Функция для открытия окна редактирования
async function editEntity(entityId, entityType) {
    const editPanel = document.getElementById('edit-panel');
    const editPanelContent = document.querySelector('.edit-panel-content');

    try {
        // Получаем данные объекта для редактирования
        const response = await fetch(`/api/users/${entityId}/edit`);
        const { user, groups } = await response.json(); // Получаем user и groups

        // Проверка на наличие элементов перед вставкой
        if (!editPanel || !editPanelContent) {
            console.error('Не найдены элементы для редактирования');
            return;
        }

        // Функция для генерации опций выбора групп
        const generateGroupOptions = (groups, selectedGroups = []) => {
            return groups.map(group => {
                const isSelected = selectedGroups.includes(group.id) ? 'selected' : '';
                return `<option value="${group.id}" ${isSelected}>${group.name}</option>`;
            }).join('');
        };

        // Формируем форму в зависимости от типа объекта
        if (entityType === 'student') {
            editPanelContent.innerHTML = `
                <h2 style="background-color: transparent; border-bottom: solid #000000;">Редактирование студента: ${user.name}</h2>
                <form style="display:flex; flex-direction: column; text-align: left; margin-left: 15%;" id="edit-entity-form">
                    <label for="entity-name">Имя</label>
                    <input class="input" type="text" id="entity-name" name="name" value="${user.name}" required>

                    <label for="entity-email">Email</label>
                    <input class="input" type="email" id="entity-email" name="email" value="${user.email}" required>

                    <label for="entity-group">Группа</label>
                    <select class="select" id="entity-group" name="groupId" required>
                        ${generateGroupOptions(groups, [user.group_id])}
                    </select>

                    <label for="entity-password">Пароль</label>
                    <input class="input" type="password" id="entity-password" name="password" placeholder="Введите новый пароль">

                    <button type="submit" class="save_button save-button">Сохранить изменения</button>
                </form>
            `;
        } else if (entityType === 'user') {
            editPanelContent.innerHTML = `
                <h2 style="background-color: transparent; border-bottom: solid #000000;">Редактирование преподавателя: ${user.name}</h2>
                <form style="display:flex; flex-direction: column; text-align: left; margin-left: 15%;" id="edit-entity-form">
                    <label for="entity-name">Имя</label>
                    <input class="input" type="text" id="entity-name" name="name" value="${user.name}" required>

                    <label for="entity-email">Email</label>
                    <input class="input" type="email" id="entity-email" name="email" value="${user.email}" required>

                    <label for="entity-groups">Группы:</label>
                    <select class="select_multi" id="entity-groups" name="groupIds" multiple>
                        ${generateGroupOptions(groups, user.groupIds)}
                    </select>

                    <label for="entity-password">Пароль</label>
                    <input class="input" type="password" id="entity-password" name="password" placeholder="Введите новый пароль">

                    <button type="submit" class="save_button save-button">Сохранить</button>
                </form>
            `;
        }

        // Обработчик формы для отправки данных
        const editForm = document.getElementById('edit-entity-form');
        if (editForm) {
            editForm.addEventListener('submit', async (e) => {
                e.preventDefault();

                // Для студентов отправляем одну группу
                const updatedEntity = {
                    id: entityId,
                    name: document.getElementById('entity-name').value,
                    email: document.getElementById('entity-email').value,
                    password: document.getElementById('entity-password').value,
                };
                
                if (entityType === 'student') {
                    const groupId = document.getElementById('entity-group').value;
                    if (groupId) {
                        updatedEntity.groupId = groupId;  // Убедись, что groupId правильно передается
                    } else {
                        console.error('Не выбрана группа для студента');
                        return;  // Прекратить выполнение, если группа не выбрана
                    }
                }                
                // Для преподавателей отправляем массив групп
                else if (entityType === 'user') {
                    const selectedGroups = Array.from(document.getElementById('entity-groups').selectedOptions).map(option => option.value);
                    if (selectedGroups.length === 0) {
                        console.error('Не выбраны группы для преподавателя');
                        return; // Прекратить выполнение, если группы не выбраны
                    }
                    updatedEntity.groupIds = selectedGroups;
                }

                // Отправка обновленных данных
                try {
                    const updateResponse = await fetch(
                        entityType === 'student' ? `/api/students/${entityId}/edit` : `/api/teachers/${entityId}/edit`,
                        {
                            method: 'PUT',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify(updatedEntity),
                        }
                    );

                    if (!updateResponse.ok) {
                        throw new Error(`Ошибка при сохранении: ${updateResponse.statusText}`);
                    }

                    // Закрываем панель после успешного обновления
                    closeEditPanel();
                    renderUsers(); // Обновляем список пользователей
                    showNotification(`${entityType === 'student' ? 'Студент' : 'Преподаватель'} ${updatedEntity.name} был успешно обновлён.`);
                } catch (error) {
                    console.error('Ошибка при редактировании:', error);
                }
            });
        } else {
            console.error('Форма редактирования не найдена');
        }
        
        // Показываем панель редактирования
        editPanel.classList.add('active');

    } catch (error) {
        console.error('Ошибка при загрузке данных для редактирования:', error);
    }
}


// Функция для закрытия окна редактирования
function closeEditPanel() {
    const editPanel = document.getElementById('edit-panel');
    editPanel.classList.remove('active');
    setTimeout(() => {
        editPanel.classList.add('hidden');
    }, 300); // Задержка для плавного закрытия
}

document.addEventListener('DOMContentLoaded', () => {
    renderUsers();
    document.getElementById('close-edit-panel').addEventListener('click', closeEditPanel);
});

// Функции для редактирования пользователя и студента
async function editUser(userId) {
    editEntity(userId, 'user');
}

async function editStudent(studentId) {
    editEntity(studentId, 'student');
}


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
async function deleteUser(userId, userName) {
    try {
        console.log(`Попытка удаления пользователя по ID: ${userId}`);

        const response = await fetch(`/api/users/deleted/${userId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Ошибка на сервере: ${response.status}`);
        }

        const data = await response.json();
        console.log('Сервер вернул:', data);

        renderUsers();

        // Показываем уведомление
        showNotification(`Аккаунт пользователя ${userName} был удалён.`);
    } catch (error) {
        console.error('Ошибка удаления пользователя:', error);
    }
}

async function activateUser(userId, userName) {
    try {
        console.log(`Попытка активации пользователя ID: ${userId}`);

        const response = await fetch(`/api/users/activate/${userId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Ошибка на сервере: ${response.status}`);
        }

        const data = await response.json();
        console.log('Сервер вернул:', data);

        renderUsers();

        // Показываем уведомление
        showNotification(`Аккаунт пользователя ${userName} был активирован.`);
    } catch (error) {
        console.error('Ошибка активации пользователя:', error);
    }
}


async function rejectUser(userId) {
    try {
        const response = await fetch(`/api/users/deleted/${userId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Ошибка на сервере: ${response.status}`);
        }

        renderUsers();

        // Показываем уведомление
        showNotification(`Заявка пользователя ${userName} была отклонена и удалёна из БД.`);
    } catch (error) {
        console.error('Ошибка удаления пользователя:', error);
    }
}

async function deleteStudent(studentId, studentName) {
    try {
        console.log(`Попытка удаления студента ID: ${studentId}`);

        const response = await fetch(`/api/users/deleted/${studentId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Ошибка на сервере: ${response.status}`);
        }

        const data = await response.json();
        console.log('Сервер вернул:', data);

        renderUsers();

        // Показываем уведомление
        showNotification(`Аккаунт студента ${studentName} был удалён.`);
    } catch (error) {
        console.error('Ошибка удаления студента:', error);
    }
}


async function activateStudent(studentId, studentName) {
    try {
        console.log(`Попытка активации студента ID: ${studentId}`);

        const response = await fetch(`/api/users/activate/${studentId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Ошибка на сервере: ${response.status}`);
        }

        const data = await response.json();
        console.log('Сервер вернул:', data);

        renderUsers();

        // Показываем уведомление
        showNotification(`Аккаунт студента ${studentName} был активирован`);
    } catch (error) {
        console.error('Ошибка активации студента:', error);
    }
}


async function rejectStudent(studentId) {
    try {
        const response = await fetch(`/api/users/deleted/${studentId}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
        });

        if (!response.ok) {
            throw new Error(`Ошибка на сервере: ${response.status}`);
        }

        renderUsers();

        // Показываем уведомление
        showNotification(`Заявка студента ${studentName} была отклонена и удалёна из БД.`);
    } catch (error) {
        console.error('Ошибка удаления студента:', error);
    }
}
