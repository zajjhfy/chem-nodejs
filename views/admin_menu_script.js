/**
 * @file admin_menu_script.js
 * @module adminMenuScript
 * @description Скрипт для страницы админской панели: управление данными пользователей и их групп.
 * @author Артём Зубарев
 * @version 1.0.0
 */

/**
 * Загружает данные (пользователей или группы) с сервера
 * @param {string} chosenCategory - Выбранная категория ('Users' или 'Groups')
 * @returns {Promise<void>} - Возвращаем данные из сервера, исходя из выбранной категории
 */
async function fetchData(chosenCategory) {
    try {
        const endpoint = chosenCategory === 'Users' ? '/users' : '/groups';
        const response = await fetch(endpoint); // Ожидаем ответа
        const data = await response.json();   // Парсим ответ как JSON

        if (chosenCategory === 'Users') {
            const users = data.users; // Парсим JSON в массив объектов
            renderUsers(users); // Вызываем функцию вывода пользователей
        } else if (chosenCategory === 'Groups') {
            const groups = data.groups; // Парсим JSON в массив объектов
            renderGroups(groups); // Вызываем функцию вывода групп
        }
    } catch (error) {
        console.error('Ошибка при загрузке данных:', error);
    }
}

/**
 * Отображает список пользователей
 * @param {Array<Object>} data - Массив пользователей
 */
function renderUsers(data) {
    const container = document.getElementById('data-container');
    container.innerHTML = ''; // Очищаем контейнер

    let usersHTML = '';
    data.forEach(user => {
        if (user.role === 'admin') return; // Пропускаем администраторов

        let groupsHtml = user.groups?.length ? `<p><strong>Группы:</strong> ${user.groups.join(', ')}</p>` : '';
        let role = '';
        if (user.role === 'teacher') { role = 'Преподаватель'; } else if (user.role === 'student') { role = 'Студент'; }
        usersHTML += `
            <div class="user">
                <div class="info">
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: solid #000000;">
                        <label style="font-size: 28px;"><strong>${user.name}</strong></label>
                        <button data-user-id="${user.id}" class="delete-btn"></button>
                    </div>
                    <p style="font-size:20px;"><strong>${role}</strong></p>
                    <button class="toggle-btn">Развернуть</button>
                </div>
                <div class="extra-info">
                <li style="font-size:18px; border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                    <p><strong>ID пользователя:</strong> ${user.id}</p>
                    <p><strong>Статус:</strong> ${user.status}</p>
                    <p><strong>Email:</strong> ${user.email}</p>
                    ${groupsHtml}
                </li>
                </div>
            </div>
        `;
    });

    container.innerHTML = usersHTML;

    // Добавляем обработчики событий для кнопок
    const toggleBtns = document.querySelectorAll('.toggle-btn');
    toggleBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const extraInfo = this.closest('.user').querySelector('.extra-info');
            const isVisible = extraInfo.style.maxHeight !== '0px' && extraInfo.style.maxHeight !== '';
            if (isVisible) {
                extraInfo.style.maxHeight = '0';
                this.textContent = 'Развернуть';
            } else {
                extraInfo.style.maxHeight = extraInfo.scrollHeight + 'px';
                this.textContent = 'Скрыть';
            }
        });
    });

    const deleteBtns = document.querySelectorAll('.delete-btn');
    deleteBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const userId = this.getAttribute('data-user-id');
            if (confirm('Вы уверены, что хотите удалить эту группу?')) {
                deleteUser(userId);
            }
        });
    });
}

/**
 * Удаляет пользователя
 * @param {number} userId - ID пользователя
 * @returns {Promise<void>}
 */
async function deleteUser(userId) {
    try {
        const response = await fetch(`/deleteUser/${userId}`, {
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

let students = [];
let teachers = [];

/**
 * Отрисовка списока учебных групп
 * @param {Array<Object>} data - Массив учебных групп
 */
function renderGroups(data) {
    const container = document.getElementById('data-container');
    container.innerHTML = ''; 

    let groupsHTML = '';

    teachers = data.map(group => ({
        id: group.teacher.id,
        name: group.teacher.name
    }));
    teachers = teachers.filter(
        (teacher, index, self) => index === self.findIndex(t => t.id === teacher.id)
    );

    console.log(teachers);

    data.forEach(group => {
        group.students.forEach(student => {
            if (student.id !== null) { 
                students.push({
                    id: student.id,
                    name: student.name
                });
            }
        });

        let studentsHTML = group.students.map(student => `
            <div class="student">
                <li style="font-size:18px; border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                    <p><strong>ID Студента:</strong> ${student.id}</p>
                    <p><strong>Имя:</strong> ${student.name}</p>
                    <p><strong>Email:</strong> ${student.email}</p>
                </li>
            </div>
        `).join('');

        groupsHTML += `
            <div class="group">
                <div class="info">
                    <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: solid #000000;">
                        <label style="font-size: 28px;"><strong>${group.group_name}</strong></label>
                        <button data-group-id="${group.id}" class="delete-btn"></button>
                    </div>
                    <p><strong>ID:</strong> ${group.id}</p>
                    <button class="toggle-btn">Развернуть</button>
                </div>
                <div class="extra-info">
                    <div class="teacher">
                        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: solid #000000; margin-top: 5px;">
                            <label style="font-size: 22px;"><strong>Преподаватель</strong></label>
                            <button>Изменить</button>
                        </div>
                        <li style="font-size:18px; border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                            <p><strong>ID Преподователя:</strong> ${group.teacher.id}</p>
                            <p><strong>Имя:</strong> ${group.teacher.name}</p>
                            <p><strong>Email:</strong> ${group.teacher.email}</p>
                        </li>
                    </div>
                    <div class="students">
                        <h2 style="border-bottom: solid #000000;"><strong>Студенты:</strong></h2>
                        ${studentsHTML}
                    </div>
                </div>
            </div>
        `;
    });

    // Удаляем дубликаты студентов
    students = [
        ...new Map(students.map(student => [student.id, student])).values()
    ];

    console.log("Студенты:", students);

    container.innerHTML = groupsHTML;

    // Обработчики событий для кнопок
    const toggleBtns = document.querySelectorAll('.toggle-btn');
    toggleBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const extraInfo = this.closest('.group').querySelector('.extra-info');
            const isVisible = extraInfo.style.maxHeight !== '0px' && extraInfo.style.maxHeight !== '';
            if (isVisible) {
                extraInfo.style.maxHeight = '0';
                this.textContent = 'Развернуть';
            } else {
                extraInfo.style.maxHeight = extraInfo.scrollHeight + 'px';
                this.textContent = 'Скрыть';
            }
        });
    });

    const deleteBtns = document.querySelectorAll('.delete-btn');
    deleteBtns.forEach(btn => {
        btn.addEventListener('click', function () {
            const groupId = this.getAttribute('data-group-id');
            if (confirm('Вы уверены, что хотите удалить эту группу?')) {
                deleteGroup(groupId);
            }
        });
    });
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

    users.addEventListener('click', () => fetchData('Users'));
    groups.addEventListener('click', () => fetchData('Groups'));
    // Обработчик отправки формы
    addGroupForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const groupNameInput = document.getElementById('GroupName');
        const groupName = groupNameInput.value;

        if (!groupName) { alert('Пожалуйста, введите название группы.'); return; }

        await addGroup(groupName);

        document.getElementById('addGroup').close();

        groupNameInput.value = '';
    });
});
