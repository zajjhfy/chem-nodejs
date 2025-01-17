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


// Получение списка пользователей
const getDataUsers = async () => {
    const connection = await connectToDatabase();
    try {
        const [users] = await connection.execute(
            `SELECT 
                u.id,
                u.email,
                u.name,
                us.name AS status,
                u.role,
                u.created_at,
            JSON_ARRAYAGG(g.name) AS \`groups\`
            FROM 
                Users u
            LEFT JOIN 
                UserStatuses us ON u.status_id = us.id
            LEFT JOIN 
                Students s ON u.id = s.user_id
            LEFT JOIN 
                TeacherGroups tg ON u.id = tg.teacher_id
            LEFT JOIN 
                \`Groups\` g ON g.id = s.group_id OR g.id = tg.group_id
            GROUP BY 
                u.id
            LIMIT 0, 1000;`
        );

        return users;
        
    } catch (error) {
        console.error('Ошибка при запросе данных:', error);
        throw error;
    } finally {
        await connection.end();
    }
};


// Получение списка групп
const getDataGroups = async () => {
    const connection = await connectToDatabase();
    try {
        const [groups] = await connection.execute(
            `SELECT 
                g.id AS group_id,
                g.name AS group_name,
                JSON_OBJECT(
                    'id', MAX(t.id),
                    'name', MAX(t.name),
                    'email', MAX(t.email),
                    'status', MAX(us.name)
                ) AS teacher,
                JSON_ARRAYAGG(
                    JSON_OBJECT(
                        'id', s_u.id,
                        'name', s_u.name,
                        'email', s_u.email,
                        'status', sus.name
                    )
                ) AS students
            FROM 
                \`Groups\` g
            LEFT JOIN 
                TeacherGroups tg ON g.id = tg.group_id
            LEFT JOIN 
                Users t ON tg.teacher_id = t.id
            LEFT JOIN 
                UserStatuses us ON t.status_id = us.id
            LEFT JOIN 
                Students s ON g.id = s.group_id
            LEFT JOIN 
                Users s_u ON s.user_id = s_u.id
            LEFT JOIN 
                UserStatuses sus ON s_u.status_id = sus.id
            GROUP BY 
                g.id, g.name;`);
        return groups;
    } catch (error) {
        console.error('Ошибка при запросе данных:', error);
        throw error;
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


module.exports = { 
    connectToDatabase, 
    authenticateUser, 
    getDataUsers,
    getDataGroups, 
    activateUser,
    deleteUserFromDB,
    updateUser
};
