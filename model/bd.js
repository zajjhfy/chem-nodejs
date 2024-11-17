// model/db.js
const mysql = require('mysql2/promise');
const { Client } = require('ssh2');

const sshConfig = {
    host: '188.253.16.204',
    port: 22,
    username: 'root',
    password: 'K1ahtiXQT2Oo6cW499'
};

const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'saodjkasdasjkdasj',
    database: 'hype_project'
};

function connectToDatabase() {
    return new Promise((resolve, reject) => {
        const conn = new Client();
        
        conn.on('ready', () => {
            conn.forwardOut('127.0.0.1', 3306, dbConfig.host, 3306, async (err, stream) => {
                if (err) {
                    conn.end();
                    return reject(err);
                }

                try {
                    const dbConnection = await mysql.createConnection({
                        ...dbConfig,
                        stream: stream
                    });
                    resolve(dbConnection);
                } catch (error) {
                    reject(error);
                }
            });
        }).connect(sshConfig);
    });
}

async function authenticateUser(login, password) {
    const connection = await connectToDatabase();
    try {
        const [rows] = await connection.execute(
            'SELECT * FROM Users WHERE email = ? AND password = ?',
            [login, password]
        );

        // Если пользователь найден, возвращаем его данные, включая роль
        if (rows.length > 0) {
            const user = rows[0]; // Получаем первого пользователя
            return {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role, // Роль пользователя
                status: user.status
            };
        } else {
            return null; // Если нет совпадений, возвращаем null
        }
    } finally {
        await connection.end();
    }
}


module.exports = { authenticateUser };
