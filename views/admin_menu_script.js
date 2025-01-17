// Функция для загрузки данных с сервера
async function fetchData(chosenCategory) {
    try {
        const response = await fetch('/data'); // Ожидаем ответа
        const data = await response.json();   // Парсим ответ как JSON
        if(chosenCategory === 'Users'){
            const data_users = JSON.parse(data.users);
            renderUsers(data_users); // Вызываем функцию вывода пользователей
        } else if(chosenCategory === 'Groups'){
            const data_groups = JSON.parse(data.groups);
            renderGroups(data_groups); // Вызываем функцию вывода групп
        }
    } catch (error) {
        console.error('Ошибка при загрузке данных:', error);
    }
}


// Функция для рендера пользователей
function renderUsers(data) {
    const container = document.getElementById('data-container');
    container.innerHTML = ''; // Очищаем контейнер

    let usersHTML = '';
    data.forEach(user => {
        if (user.role === 'admin') return; // Пропускаем администраторов

        let groupsHtml = user.groups?.length ? `<p><strong>Группы:</strong> ${user.groups.join(', ')}</p>` : '';

        usersHTML += `
            <div class="user">
                <div class="info">
                    <h1 style="border-bottom: solid #000000;"><strong>${user.name}</strong></h1>
                    <p><strong>Статус:</strong> ${user.status}</p>
                </div>
                <div class="extra-info">
                    <p><strong>ID пользователя:</strong> ${user.id}</p>
                    <p><strong>Email:</strong> ${user.email}</p>
                    <p><strong>Роль:</strong> ${user.role}</p>
                    ${groupsHtml}
                </div>
            </div>
        `;
    });

    container.innerHTML = usersHTML;
}


// Функция для рендера групп
function renderGroups(data) {
    const container = document.getElementById('data-container');
    container.innerHTML = ''; // Очищаем контейнер

    let groupsHTML = '';
    data.forEach(group => {
        let studentsHTML = group.students.map(student => `
            <div class="student">
            <li style="border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                <p><strong>ID Студента:</strong> ${student.id}</p>
                <p><strong>Имя:</strong> ${student.name}</p>
                <p><strong>Email:</strong> ${student.email}</p>
            </li>
            </div>
            `).join('');

        groupsHTML += `
            <div class="group">
                <div class="info">
                    <h1 style="border-bottom: solid #000000;"><strong>${group.group_name}</strong></h1>
                </div>
                <div class="extra-info">
                    <div class="teacher">
                        <h2 style="border-bottom: solid #000000;"><strong>Преподаватель</strong></h2>
                        <li style="border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                            <p><strong>Имя:</strong> ${group.teacher.name}</p>
                            <p><strong>ID Преподователя:</strong> ${group.teacher.id}</p>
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

    container.innerHTML = groupsHTML;
}


// Инициализация
document.addEventListener('DOMContentLoaded', () => {
    const users = document.getElementById('Users');
    const groups = document.getElementById('Groups');

    users.addEventListener('click', () => fetchData('Users'));
    groups.addEventListener('click', () => fetchData('Groups'));
});
