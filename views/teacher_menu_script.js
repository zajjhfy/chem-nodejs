document.addEventListener('DOMContentLoaded', async () => {
    const teacherGroupsContainer = document.getElementById('teacher-groups');

    try {
        // Отправляем запрос на сервер, чтобы получить группы преподавателя
        const response = await fetch('/teacher/groups');
        if (!response.ok) {
            throw new Error(`Ошибка сервера: ${response.status}`);
        }

        const groups = await response.json();

        if (groups.length === 0) {
            teacherGroupsContainer.innerHTML = '<p>У вас пока нет групп.</p>';
            return;
        }

        // Очищаем контейнер и начинаем рендеринг
        teacherGroupsContainer.innerHTML = '';
        groups.forEach(group => {
            const groupDiv = document.createElement('div');
            groupDiv.classList.add('group');

            // Рендерим студентов группы
            let studentsHtml = '';
            if (group.students && group.students.length > 0) {
                studentsHtml = `
                    <ul class="students">
                        ${group.students.map(student => {
                            const progressHtml = student.progress && student.progress.length > 0
                                ? `
                                    <ul class="progress">
                                        ${student.progress.map(task => `
                                            <li>
                                                <p><strong>Урок:</strong> ${task.lesson}</p>
                                                <p><strong>Задание:</strong> ${task.assignment}</p>
                                                <p><strong>Статус:</strong> ${task.status}</p>
                                                <p><strong>Оценка:</strong> ${task.grade || 'Нет'}</p>
                                            </li>
                                        `).join('')}
                                    </ul>
                                `
                                : '<p>Прогресс отсутствует.</p>';

                            return `
                                <li>
                                    <p><strong>Имя:</strong> ${student.name}</p>
                                    <p><strong>Email:</strong> ${student.email}</p>
                                    <p><strong>Статус:</strong> ${student.status}</p>
                                    <p><strong>Прогресс:</strong></p>
                                    ${progressHtml}
                                </li>
                            `;
                        }).join('')}
                    </ul>
                `;
            } else {
                studentsHtml = '<p>В этой группе нет студентов.</p>';
            }

            // Формируем HTML группы
            groupDiv.innerHTML = `
                <div class="group-header">
                    <h2>${group.name}</h2>
                </div>
                <div class="group-students">
                    <h3>Студенты:</h3>
                    ${studentsHtml}
                </div>
            `;

            teacherGroupsContainer.appendChild(groupDiv);
        });
    } catch (error) {
        console.error('Ошибка при загрузке данных:', error);
        teacherGroupsContainer.innerHTML = '<p>Не удалось загрузить данные.</p>';
    }
});
