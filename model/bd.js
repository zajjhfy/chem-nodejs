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
        return null;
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
            // Теперь получаем информацию о группе для каждого пользователя
            const [group] = await connection.execute(`
                SELECT g.name AS group_name
                FROM SchoolGroups g
                LEFT JOIN Students s ON g.id = s.group_id
                WHERE s.user_id = ?
            `, [user.id]);

            // Добавляем группу к каждому пользователю, если она есть
            user.group = group.length > 0 ? group[0].group_name : 'Не привязан'; 
        }

        return users;
    } finally {
        await connection.end();
    }
};





module.exports = { connectToDatabase, authenticateUser, getUsers };
