const mysql = require('mysql2/promise');
const { Client } = require('ssh2');

class DataBase {
    constructor(dbConfig, sshConfig) {
        this.dbConfig = dbConfig;
        this.sshConfig = sshConfig;
    }

    connectToDatabase() {
        return new Promise((resolve, reject) => {
            const conn = new Client();

            conn.on('ready', () => {
                conn.forwardOut('127.0.0.1', 3306, this.dbConfig.host, 3306, async (err, stream) => {
                    if (err) {
                        conn.end();
                        return reject(err);
                    }
                    try {
                        const dbConnection = await mysql.createConnection({
                            ...this.dbConfig,
                            stream: stream,
                        });
                        resolve(dbConnection);
                    } catch (error) {
                        conn.end();
                        reject(error);
                    }
                });
            }).on('error', (err) => {
                reject(err);
            }).connect(this.sshConfig);
        });
    }

    async withConnection(callback) {
        const connection = await this.connectToDatabase();
        try {
            return await callback(connection);
        } finally {
            await connection.end();
        }
    }

    async authenticateUser(login, password) {
        return this.withConnection(async (connection) => {
            if (!login || !password) {
                return null;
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

            return null;
        });
    }

    async getDataUsers() {
        return this.withConnection(async (connection) => {
            const [users] = await connection.execute(
                `SELECT 
                    u.id,
                    u.email,
                    u.name,
                    us.name AS status,
                    u.role,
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
        });
    }

    async getDataGroups() {
        return this.withConnection(async (connection) => {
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
                    g.id, g.name;`
            );

            return groups;
        });
    }

    async activateUser(userId) {
        return this.withConnection(async (connection) => {
            const [update] = await connection.execute(
                `UPDATE Users SET status_id = 2 WHERE id = ?`,
                [userId]
            );
            return update;
        });
    }

    async deleteUser(userId) {
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(
                `DELETE FROM Users WHERE id = ?;`,
                [userId]
            );
            return result;
        });
    }

    async updateUser(id, { name, email, groupId, password }) {
        return this.withConnection(async (connection) => {
            console.log('Обновление данных пользователя:', { name, email, groupId, password });

            const queryUser = password
                ? `UPDATE Users SET name = ?, email = ?, password = ? WHERE id = ?`
                : `UPDATE Users SET name = ?, email = ? WHERE id = ?`;

            const paramsUser = password
                ? [name, email, password, id]
                : [name, email, id];

            await connection.execute(queryUser, paramsUser);

            return { message: 'Данные пользователя обновлены успешно' };
        });
    }

    async addGroup(group_name){
        return this.withConnection(async(connection) => {
            const [result] = await connection.execute(`INSERT INTO \`Groups\` (name) VALUES (?)`,
            [group_name]    
            );
            return result;
        });
    }

    async deleteGroup(groupId) {
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(
                `DELETE FROM \`Groups\` WHERE id = ?`,
                [groupId]
            );
            return result;
        });
    }

    async getChapter(){
        return this.withConnection(async (connection) =>{
            const [result] = await connection.execute(`SELECT * FROM Chapters ORDER BY order_number`);
            return result;
        })
        
    }

    async getLessonsAndGrade(studentId, chapter){
        return this.withConnection(async (connection) =>{
            const [result] = await connection.execute(`
                SELECT 
                    l.id, l.name, l.order_number, 
                    lt.name as type, l.max_score,
                    sr.score as student_score,
                    sr.completed_at
                FROM Lessons l
                JOIN LessonTypes lt ON l.type_id = lt.id
                LEFT JOIN StudentLessonResults sr ON 
                    l.id = sr.lesson_id AND sr.student_id = ?
                WHERE l.chapter_id = ?
                ORDER BY l.order_number
            `,
            [studentId, chapter]
            );
            return result;
        })
    }

    async getAccountInfo(userId){
        return this.withConnection(async (connection) =>{
            const [result] = await connection.execute(`SELECT * FROM Users WHERE id = ?;`, [userId]);
            return result;
        })
    }
}

module.exports = DataBase;