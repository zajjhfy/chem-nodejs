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
                status: user.status,
            };
        }

        return null; // Если пользователь не найден
    } finally {
        await connection.end();
    }
}


// Получение списка пользователей с деталями
const getUsers = async () => {
    const connection = await connectToDatabase();
    try {
        const [users] = await connection.execute(`
            SELECT u.id, u.email, u.name, u.status, u.role
            FROM Users u
        `);

        for (let user of users) {
            // Получаем информацию о группе, в которой состоит пользователь
            const [groups] = await connection.execute(`
                SELECT g.name AS group_name
                FROM SchoolGroups g
                LEFT JOIN Students s ON g.id = s.group_id
                WHERE s.user_id = ?
            `, [user.id]);

            // Добавляем группы к пользователю
            user.groups = groups.length > 0 ? groups.map(group => group.group_name) : ['Не привязан'];

            // Получаем уроки, связанные с группой пользователя
            const [lessons] = await connection.execute(`
                SELECT l.name AS lesson_name, l.date AS lesson_date
                FROM Lessons l
                JOIN SchoolGroups g ON l.group_id = g.id
                WHERE g.teacher_id = ? OR g.id IN (SELECT group_id FROM Students WHERE user_id = ?)
            `, [user.id, user.id]);

            // Добавляем уроки к пользователю
            user.lessons = lessons;

            // Получаем задания и прогресс ученика по ним
            if (user.role === 'student') {
                const [assignments] = await connection.execute(`
                    SELECT a.description AS assignment_description, p.status AS progress_status, p.grade AS grade
                    FROM Assignments a
                    JOIN Progress p ON a.id = p.assignment_id
                    WHERE p.student_id = ?
                `, [user.id]);

                // Добавляем задания и прогресс к пользователю
                user.assignments = assignments;
            }
        }

        return users;
    } finally {
        await connection.end();
    }
};






module.exports = { connectToDatabase, authenticateUser, getUsers };
