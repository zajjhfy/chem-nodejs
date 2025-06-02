/**
 * @file admin_menu_script.js
 * @module adminMenuScript
 * @description Скрипт для страницы админской панели: управление данными пользователей и их групп.
 * @author Иван Коновалов
 * @version 1.0.0
 */

/**
 * Загружает данные (пользователей или группы) с сервера
 * @param {string} chosenCategory - Выбранная категория ('Users' или 'Groups')
 * @returns {Promise<void>} - Возвращаем данные из сервера, исходя из выбранной категории
 */
async function fetchData(chosenCategory) {
    try {
        let endpoint;
        switch (chosenCategory) {
            case 'Users':
                endpoint = '/users';
                break;
            case 'Groups':
                endpoint = '/groups';
                break;
            case 'Options':
                endpoint = '/users';
                break;
        }

        const response = await fetch(endpoint);
        const data = await response.json();

        if (chosenCategory === 'Users') {
            const users = data.users; // Парсим JSON в массив объектов
            renderUsers(users); // Вызываем функцию вывода пользователей
        } else if (chosenCategory === 'Groups') {
            const groups = data.groups; // Парсим JSON в массив объектов
            renderGroups(groups); // Вызываем функцию вывода групп
        } else if (chosenCategory === 'Options') {
            const users = data.users;
            getOptions(users);
        }
    } catch (error) {
        console.error('Ошибка при загрузке данных:', error);
    }
}

/**
 * Отображает таблицу пользователей
 * @param {Array<Object>} data - Массив пользователей
 */
function renderUsers(data) {
    const container = document.getElementById('data-container');
    container.innerHTML = '';

    const tableRows = data
        .filter(user => user.role !== 'admin') // Исключаем админов
        .map(user => {
            const groups = user.groups?.length ? user.groups.join(', ') : '—';
            const role = user.role === 'teacher' ? 'Преподаватель' : 'Студент';
            const isActive = user.status === 'Активен' || user.status_id === 2;
        
            return `
                <tr>
                    <td>${user.id}</td>
                    <td>${user.name}</td>
                    <td>${role}</td>
                    <td>${user.email}</td>
                    <td>${user.status}</td>
                    <td>${groups}</td>
                    <td style="display: flex; gap: 5px; justify-content: center;">
                        ${!isActive ? `
                            <button data-user-id="${user.id}" class="activateUser-btn" data-tooltip="Активировать пользователя">
                                <img src="./src/activate-icon.png" alt="Активировать">
                            </button>` : ''
                        }
                        <button data-user-id="${user.id}" class="deleteUser-btn" data-tooltip="Удалить пользователя">
                            <img src="./src/delete-icon.png" alt="Удалить">
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
        

    const usersHTML = `
    <div class="group">
        <div class="group-table">
            <h3>Пользователи</h3>
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Имя</th>
                        <th>Роль</th>
                        <th>Email</th>
                        <th>Статус</th>
                        <th>Группы</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRows}
                </tbody>
            </table>
        </div>
    </div>
    `;

    container.innerHTML = usersHTML;

    // Обработчик кнопки удаления пользователя
    document.querySelectorAll('.deleteUser-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.getAttribute('data-user-id');
            if (confirm('Вы уверены, что хотите удалить этого пользователя?')) {
                deleteUser(userId);
            }
        });
    });

    document.querySelectorAll('.activateUser-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.getAttribute('data-user-id');
            if (confirm('Вы уверены, что хотите активировать этого пользователя?')) {
                activateUser(userId);
            }
        });
    });
}

async function activateUser(userId) {
    try {
        const response = await fetch('/api/users/activate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId })
        });

        const result = await response.json();

        if (response.ok) {
            alert(result.message);
            fetchData('Users'); // Обновим список
        } else {
            alert('Ошибка активации: ' + (result.error || 'Неизвестная ошибка'));
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка при активации пользователя.');
    }
}


/**
 * Удаляет пользователя
 * @param {number} userId - ID пользователя
 * @returns {Promise<void>}
 */
async function deleteUser(userId) {
    try {
        const response = await fetch(`/users/${userId}`, {
            method: 'DELETE',
        });

        const result = await response.json();

        if (response.ok) {
            alert('Пользователь успешно удалён: ' + result.message);
            fetchData('Users');
        } else {
            alert('Ошибка удаления пользователя: ' + (result.error || 'Неизвестная ошибка'));
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка при отправке запроса на сервер.');
    }
}

/**
 * Отрисовка списока учебных групп
 * @param {Array<Object>} data - Массив учебных групп
 */
function renderGroups(data) {
    const container = document.getElementById('data-container');
    container.innerHTML = '';

    let groupsHTML = '';

    data.forEach(group => {
        const students = group.students || [];
        const studentsRows = students.map(student => `
            <tr>
                <td>${student.id}</td>
                <td>${student.name}</td>
                <td>${student.email}</td>
                <td style="display: flex; text-align: center; justify-content: center;">
                    <button data-student-id="${student.id}" class="deleteUser-btn" data-tooltip="Удалить студента из группы"><img src="./src/delete-icon.png"></button>
                </td>
            </tr>
        `).join('');

        groupsHTML += `
            <div class="group">
                <div class="info">
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #616161;">
                        <label style="font-size: 28px;"><strong>${group.group_name}</strong></label>
                        <button data-group-id="${group.id}" class="deleteGroup-btn" data-tooltip="Удалить группу"><img src="./src/delete-icon.png"></button>
                    </div>
                    <p><strong>ID:</strong> ${group.id}</p>
                </div>
                <div class="extra-info">
                    <div class="group-table">
                        <h3>Преподаватель</h3>
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Преподаватель</th>
                                    <th>Email</th>
                                    <th>Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>${group.teacher.id}</td>
                                    <td>${group.teacher.name}</td>
                                    <td>${group.teacher.email}</td>
                                    <td style="display: flex; text-align: center; justify-content: center;">
                                        <button data-teacher-id="${group.teacher.id}" class="editButton" data-tooltip="Изменить преподавателя"><img src="./src/edit-icon.png"></button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="group-table">
                        <h3>Студенты</h3>
                        <table>
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Студент</th>
                                    <th>Email</th>
                                    <th>Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${studentsRows}
                            </tbody>
                        </table>
                        <button class="addStudent">Добавить студента</button>
                    </div>
                </div>
            </div>
        `;
    });

    container.innerHTML = groupsHTML;

    // Редактирование преподавателя
    document.querySelectorAll('.editButton').forEach(btn => {
        btn.addEventListener('click', function () {
            const teacherId = this.getAttribute('data-teacher-id');
            const groupId = this.closest('.group').querySelector('.deleteGroup-btn').getAttribute('data-group-id');
            const dialog = document.getElementById('editGroup');
            const select = dialog.querySelector('#teacherSelect');
            const groupIdInput = dialog.querySelector('#groupIdInput');

            groupIdInput.value = groupId;
            select.innerHTML = '';

            teachers.forEach(teacher => {
                const option = document.createElement('option');
                option.value = teacher.id;
                option.textContent = teacher.name;
                if (teacher.id == teacherId) option.selected = true;
                select.appendChild(option);
            });

            dialog.showModal();
        });
    });

    // Удаление студента
    document.querySelectorAll('.deleteUser-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const studentId = this.getAttribute('data-student-id');
            const groupId = this.closest('.group').querySelector('.deleteGroup-btn').getAttribute('data-group-id');
            if (confirm('Вы уверены, что хотите удалить этого студента из группы?')) {
                deleteStudentFromGroup(studentId, groupId);
            }
        });
    });

    // Добавление студента
    document.querySelectorAll('.addStudent').forEach(btn => {
        btn.addEventListener('click', function () {
            const groupId = this.closest('.group').querySelector('.deleteGroup-btn').getAttribute('data-group-id');
            const dialog = document.getElementById('addStudentDialog');
            const select = dialog.querySelector('#studentSelect');
            const groupIdInput = dialog.querySelector('#addGroupIdInput');

            groupIdInput.value = groupId;
            select.innerHTML = '';

            students.forEach(student => {
                const option = document.createElement('option');
                option.value = student.id;
                option.textContent = student.name;
                select.appendChild(option);
            });

            dialog.showModal();
        });
    });

    // Удаление группы
    document.querySelectorAll('.deleteGroup-btn').forEach(btn => {
        btn.addEventListener('click', function () {
            const groupId = this.getAttribute('data-group-id');
            if (confirm('Вы уверены, что хотите удалить эту группу?')) {
                deleteGroup(groupId);
            }
        });
    });
}


let students = [];
let teachers = [];

async function getOptions(data) {
    students = [];
    teachers = [];

    data.forEach(user => {
        if (user.role === 'teacher') {
            teachers.push({
                id: user.id,
                name: user.name
            });
        } else if (user.role === 'student') {
            const userGroups = user.groups?.filter(g => g !== null) || [];

            if (userGroups.length === 0) {
                students.push({
                    id: user.id,
                    name: user.name
                });
            }
        }
    });

    teachers = [...new Map(teachers.map(item => [item.id, item])).values()];
    students = [...new Map(students.map(item => [item.id, item])).values()];
}


/**
 * Создание новой учебной группы
 * @param {string} group_name - Название группы
 * @returns {Promise<void>}
 */
async function addGroup(group_name) {
    try {
        const response = await fetch('/groups', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ group_name })
        });

        const result = await response.json();

        if (response.ok) {
            alert('Новая группа была успешно создана: ' + result.message);
            fetchData('Groups');
        } else {
            alert('Ошибка создания группы: ' + (result.error || 'Неизвестная ошибка'));
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка при отправке запроса на сервер.');
    }
}

/**
 * Удаляет группу
 * @param {number} groupId - ID группы
 * @returns {Promise<void>}
 */
async function deleteGroup(groupId) {
    try {
        const response = await fetch(`/groups/${groupId}`, {
            method: 'DELETE',
        });

        const result = await response.json();

        if (response.ok) {
            alert('Группа успешно удалена: ' + result.message);
            fetchData('Groups');
        } else {
            alert('Ошибка удаления группы: ' + (result.error || 'Неизвестная ошибка'));
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка при отправке запроса на сервер.');
    }
}

async function addStudentToGroup(studentId, groupId) {
    const response = await fetch('/api/groups/addStudent', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ studentId, groupId })
    });

    if (!response.ok) {
        throw new Error('Ошибка при добавлении студента в группу');
    }
    fetchData('Options');
}


async function deleteStudentFromGroup(studentId) {
    try {
        const response = await fetch(`/student/${studentId}`, {
            method: 'DELETE',
        });

        const result = await response.json();

        if (response.ok) {
            alert('Студент успешно удалён из группы: ' + result.message);
            fetchData('Groups');
            fetchData('Options');
        } else {
            alert('Ошибка удаления студента из группы: ' + (result.error || 'Неизвестная ошибка'));
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Произошла ошибка при отправке запроса на сервер.');
    }
}

async function changeTeacherForGroup(teacherId, groupId) {
    try {
        const response = await fetch('/api/update-teacher-group', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                teacherId: teacherId,
                groupId: groupId
            })
        });

        console.log(groupId);

        if (!response.ok) {
            throw new Error('Ошибка при обновлении преподавателя');
        }

        const result = await response.json();
        fetchData('Groups');
        console.log('Преподаватель успешно обновлен:', result);
        return result;
    } catch (error) {
        console.error('Ошибка:', error);
        throw error;
    }
}

/**
 * Обрабатывает выход пользователя
 * @param {HTMLElement} logoutBtn - Кнопка выхода
 * @returns {Promise<void>}
 */
async function logOut(logoutBtn) {
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();

            try {
                const response = await fetch('/logout', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });

                const result = await response.json();

                if (response.ok) {
                    // Перенаправляем на страницу входа после успешного выхода
                    window.location.href = result.redirectUrl || '/index.html';
                } else {
                    alert('Ошибка при выходе: ' + (result.error || 'Неизвестная ошибка'));
                }
            } catch (error) {
                console.error('Ошибка:', error);
                alert('Произошла ошибка при отправке запроса на сервер.');
            }
        });
    }
}

/**
 * Обработчик загрузки DOM
 */
document.addEventListener('DOMContentLoaded', () => {
    const users = document.getElementById('Users');
    const groups = document.getElementById('Groups');
    const addGroupForm = document.getElementById('addGroup-form');
    const logoutBtn = document.getElementById('logout');

    logOut(logoutBtn);

    fetchData('Options');

    users.addEventListener('click', () => fetchData('Users'));
    groups.addEventListener('click', () => fetchData('Groups'));

    addGroupForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const groupNameInput = document.getElementById('GroupName');
        const groupName = groupNameInput.value;

        if (!groupName) { alert('Пожалуйста, введите название группы.'); return; }

        await addGroup(groupName);

        document.getElementById('addGroup').close();

        groupNameInput.value = '';
    });
    document.getElementById('editGroup-form').addEventListener('submit', async function (e) {
        e.preventDefault();

        const groupId = document.getElementById('groupIdInput').value;
        const teacherId = document.getElementById('teacherSelect').value;

        if (!groupId || !teacherId) {
            alert('Пожалуйста, выберите преподавателя');
            return;
        }

        try {
            await changeTeacherForGroup(teacherId, groupId);
            alert('Преподаватель группы успешно изменен!');
            document.getElementById('editGroup').close();
            fetchData('Groups');
        } catch (error) {
            alert('Ошибка при изменении преподавателя: ' + error.message);
        }
    });
    document.getElementById('addStudentForm').addEventListener('submit', async function (e) {
        e.preventDefault();

        const studentId = document.getElementById('studentSelect').value;
        const groupId = document.getElementById('addGroupIdInput').value;

        console.log('Добавляем студента:', studentId, 'в группу:', groupId);

        try {
            await addStudentToGroup(studentId, groupId);
            document.getElementById('addStudentDialog').close();
            fetchData('Groups');
        } catch (error) {
            alert('Ошибка при добавлении студента: ' + error.message);
        }
    });
    document.getElementById('cancelAddStudent').addEventListener('click', () => {
        document.getElementById('addStudentDialog').close();
    });
});
