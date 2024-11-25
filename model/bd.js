const mysql = require('mysql2/promise');
const { Client } = require('ssh2');

const sshConfig = {
    host: '188.253.16.204',
    port: 22,
    username: 'root',
    password: 'K1ahtiXQT2Oo6cW499',
};

const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'saodjkasdasjkdasj',
    database: 'hype_project',
};

// Подключение к базе данных через SSH
function connectToDatabase() {
    return new Promise((resolve, reject) => {
        const conn = new Client();

        conn.on('ready', () => {
            conn.forwardOut('127.0.0.1', 3306, dbConfig.host, 3306, async (err, stream) => {
                if (err) return reject(err);
                try {
                    const dbConnection = await mysql.createConnection({
                        ...dbConfig,
                        stream: stream,
                    });
                    resolve(dbConnection);
                } catch (error) {
                    reject(error);
                }
            });
        }).connect(sshConfig);
    });
}

// Аутентификация пользователя
async function authenticateUser(login, password) {
    const connection = await connectToDatabase();
    try {
        if (!login || !password) {
            return null; // Если логин или пароль не переданы, возвращаем null
        }

        const [rows] = await connection.execute(
            'SELECT * FROM Users WHERE email = ? AND password = ?',
            [login, password]
        );

        if (rows.length > 0) {
            const user = rows[0];
            return {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
            };
        }

        return null; // Если пользователь не найден
    } finally {
        await connection.end();
    }
}


// Получение списка пользователей с группами и студентами
const getUsers = async () => {
    const connection = await connectToDatabase();
    try {
        const [users] = await connection.execute(`
            SELECT u.id, u.email, u.name, us.name AS status, u.role
            FROM Users u
            LEFT JOIN UserStatuses us ON u.status_id = us.id
        `);

        // Для каждого учителя получаем группы и студентов
        for (let user of users) {
            if (user.role === 'teacher') {
                // Получаем группы преподавателя из TeacherGroups
                const [groups] = await connection.execute(`
                    SELECT g.id, g.name
                    FROM \`Groups\` g
                    JOIN TeacherGroups tg ON g.id = tg.group_id
                    WHERE tg.teacher_id = ?`, 
                    [user.id]
                );

                // Для каждой группы получаем студентов
                for (let group of groups) {
                    const [students] = await connection.execute(`
                        SELECT u.id, u.name, u.email, us.name AS status
                        FROM Users u
                        JOIN Students s ON u.id = s.user_id
                        LEFT JOIN UserStatuses us ON u.status_id = us.id
                        WHERE s.group_id = ?`, 
                        [group.id]
                    );

                    group.students = students; // Добавляем студентов в группу
                }

                user.groups = groups; // Добавляем группы к информации о учителе
            }
        }

        return users;
    } finally {
        await connection.end();
    }
};


//Получаем группу преподавателя
const getTeacherGroups = async (teacherId) => {
    const connection = await connectToDatabase();
    try {
        // Получаем группы преподавателя
        const [groups] = await connection.execute(`
            SELECT g.id, g.name 
            FROM \`Groups\` g
            JOIN TeacherGroups tg ON g.id = tg.group_id
            WHERE tg.teacher_id = ?`, 
            [teacherId]
        );

        // Получаем студентов и их прогресс для каждой группы
        for (let group of groups) {
            const [students] = await connection.execute(`
                SELECT 
                    u.id, u.name, u.email, us.name AS status
                FROM Users u
                JOIN Students s ON u.id = s.user_id
                LEFT JOIN UserStatuses us ON u.status_id = us.id
                WHERE s.group_id = ?`, 
                [group.id]
            );

            // Получаем прогресс студентов
            for (let student of students) {
                const [progress] = await connection.execute(`
                    SELECT 
                        p.id AS progress_id,
                        a.description AS assignment,
                        l.name AS lesson,
                        p.status,
                        p.grade
                    FROM Progress p
                    JOIN Assignments a ON p.assignment_id = a.id
                    JOIN Lessons l ON a.lesson_id = l.id
                    WHERE p.student_id = ?`, 
                    [student.id]
                );

                student.progress = progress;
            }

            group.students = students;
        }

        return groups;
    } finally {
        await connection.end();
    }
};


// Подтверждение активации страницы пользователей
const activateUser = async (userId) => {
    const connection = await connectToDatabase();
    try {
        const [update] = await connection.execute(`UPDATE Users SET status_id = 2 WHERE id = ?`, [userId]);
        return update;
    } finally {
        await connection.end();
    }
};

// Удаление страницы пользователей
const deleteUserFromDB = async (userId) => {
    const connection = await connectToDatabase();
    try {
        const [result] = await connection.execute(`DELETE FROM Users WHERE id = ?;`, [userId]);
        return result;
    } finally {
        await connection.end();
    }
};


// Получаем данные пользователя для дальнейшего редактирования и список всех доступных групп
async function getUserDataWithGroups(userId) {
    try {
        const connection = await connectToDatabase();

        // Запрос для получения данных пользователя с ролями и группами
        const userQuery = `
            SELECT u.id, u.name, u.email, u.role
            FROM Users u
            WHERE u.id = ?;
        `;

        const [userResult] = await connection.execute(userQuery, [userId]);

        if (userResult.length === 0) {
            throw new Error('Пользователь не найден');
        }

        const user = userResult[0];

        let userGroups = [];
        if (user.role === 'teacher') {
            // Если пользователь — преподаватель, получаем его группы через TeacherGroups
            const teacherGroupsQuery = `
                SELECT g.id AS group_id, g.name AS group_name
                FROM \`Groups\` g
                JOIN TeacherGroups tg ON g.id = tg.group_id
                WHERE tg.teacher_id = ?;
            `;
            const [teacherGroups] = await connection.execute(teacherGroupsQuery, [user.id]);
            userGroups = teacherGroups;
        } else if (user.role === 'student') {
            // Если пользователь — студент, получаем его группу через Students
            const studentGroupQuery = `
                SELECT g.id AS group_id, g.name AS group_name
                FROM \`Groups\` g
                JOIN Students s ON g.id = s.group_id
                WHERE s.user_id = ?;
            `;
            const [studentGroup] = await connection.execute(studentGroupQuery, [user.id]);
            userGroups = studentGroup;
        }

        // Запрос для получения всех доступных групп (нужно для выбора на UI)
        const groupsQuery = `
            SELECT id, name FROM \`Groups\`;
        `;
        const [allGroups] = await connection.execute(groupsQuery);

        return {
            user,          // Данные пользователя
            userGroups,    // Группы, к которым принадлежит пользователь
            groups: allGroups // Список всех групп
        };
    } catch (error) {
        console.error('Ошибка получения данных пользователя с группами:', error);
        throw error;
    }
}


// Обновляем информацию о пользователе
const updateUser = async (id, { name, email, groupId, password }) => {
    const connection = await connectToDatabase();
    try {
        console.log('Обновление данных пользователя:', { name, email, groupId, password });

        // Обновляем данные пользователя
        const queryUser = password
            ? `UPDATE Users SET name = ?, email = ?, password = ? WHERE id = ?`
            : `UPDATE Users SET name = ?, email = ? WHERE id = ?`;

        const paramsUser = password
            ? [name, email, password, id]
            : [name, email, id];

        await connection.execute(queryUser, paramsUser);

        return { message: 'Данные пользователя обновлены успешно' };
    } finally {
        await connection.end();
    }
};


async function updateStudentGroup(studentId, groupId) {
    console.log(`Обновление группы для студента ${studentId} на группу ${groupId}`);
    const query = `UPDATE Students SET group_id = ? WHERE user_id = ?`;
    const connection = await connectToDatabase();
    await connection.execute(query, [groupId, studentId]);
}



async function addTeacherToGroup(teacherId, groupId) {
    const query = `
        INSERT INTO TeacherGroups (teacher_id, group_id)
        VALUES (?, ?);
    `;
    const connection = await connectToDatabase();
    await connection.execute(query, [teacherId, groupId]);
}


async function deleteTeacherGroups(teacherId) {
    const query = `
        DELETE FROM TeacherGroups
        WHERE teacher_id = ?;
    `;
    const connection = await connectToDatabase();
    await connection.execute(query, [teacherId]);
}


module.exports = { 
    connectToDatabase, 
    authenticateUser, 
    getUsers, 
    getTeacherGroups,
    activateUser,
    deleteUserFromDB,
    getUserDataWithGroups,
    updateUser,
    deleteTeacherGroups,
    addTeacherToGroup,
    updateStudentGroup
};
