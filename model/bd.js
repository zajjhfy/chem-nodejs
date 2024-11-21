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
                const [groups] = await connection.execute(`
                    SELECT g.id, g.name
                    FROM \`Groups\` g
                    WHERE g.teacher_id = ?
                `, [user.id]);

                // Для каждой группы получаем студентов, включая их email
                for (let group of groups) {
                    const [students] = await connection.execute(`
                        SELECT u.id, u.name, u.email, us.name AS status
                        FROM Users u
                        JOIN Students s ON u.id = s.user_id
                        LEFT JOIN UserStatuses us ON u.status_id = us.id
                        WHERE s.group_id = ?
                    `, [group.id]);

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


// Получение групп и прогресса по ID учителя
const getTeacherGroups = async (teacherId) => {
    const connection = await connectToDatabase();
    try {
        // Получаем группы преподавателя
        const [groups] = await connection.execute(
            `
            SELECT g.id, g.name 
            FROM \`Groups\` g
            WHERE g.teacher_id = ?
            `,
            [teacherId]
        );

        // Получаем студентов и их прогресс для каждой группы
        for (let group of groups) {
            const [students] = await connection.execute(
                `
                SELECT 
                    u.id, u.name, u.email, us.name AS status
                FROM Users u
                JOIN Students s ON u.id = s.user_id
                LEFT JOIN UserStatuses us ON u.status_id = us.id
                WHERE s.group_id = ?
                `,
                [group.id]
            );

            // Получаем прогресс по заданиям для каждого студента
            for (let student of students) {
                const [progress] = await connection.execute(
                    `
                    SELECT 
                        p.id AS progress_id,
                        a.description AS assignment,
                        l.name AS lesson,
                        p.status,
                        p.grade
                    FROM Progress p
                    JOIN Assignments a ON p.assignment_id = a.id
                    JOIN Lessons l ON a.lesson_id = l.id
                    WHERE p.student_id = ?
                    `,
                    [student.id]
                );
                student.progress = progress; // Добавляем прогресс студентов
            }

            group.students = students; // Добавляем студентов в группу
        }

        return groups;
    } finally {
        await connection.end();
    }
};


// Подтверждение активации страницы пользователей
const activateUser = async (userId) => {
    const connection = await connectToDatabase();
    try{

        const [update] = await connection.execute(`UPDATE Users SET status_id = 2 WHERE id = ?`, [userId])
        return update;

    } finally {
        await connection.end();
    }
};


module.exports = { 
    connectToDatabase, 
    authenticateUser, 
    getUsers, 
    getTeacherGroups,
    activateUser
};
