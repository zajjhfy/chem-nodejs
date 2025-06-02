const mysql = require('mysql2/promise');
const { Client } = require('ssh2');
/**
 * @file bd.js
 * @class DataBase
 * @description Класс для работы с базой данных через SSH-туннель
 * @author Артём Зубарев
 * @version 1.0.0
 */
class DataBase {
    /**
     * Создает экземпляр DataBase
     * @param {Object} dbConfig - Конфигурация базы данных
     * @param {Object} sshConfig - Конфигурация SSH-соединения
     */
    constructor(dbConfig, sshConfig) {
        this.dbConfig = dbConfig;
        this.sshConfig = sshConfig;
    }

    /**
     * Устанавливает соединение с базой данных через SSH
     * @returns {Promise<mysql2.Connection>} Подключение к MySQL
     */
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

    /**
     * Выполняет callback с подключением к БД, автоматически закрывая его после
     * @param {Function} callback - Функция для выполнения с подключением
     * @returns {Promise<*>} Результат callback
     */
    async withConnection(callback) {
        const connection = await this.connectToDatabase();
        try {
            return await callback(connection);
        } finally {
            await connection.end();
        }
    }

    /**
     * Аутентифицирует пользователя
     * @param {string} login - Почта пользователя
     * @param {string} password - Пароль пользователя
     * @returns {Promise<Object|null>} Данные пользователя или null
     */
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

    /**
     * Регистрирует пользователя
     * @param {string} email - Почта пользователя
     * @param {string} password - Пароль пользователя
     * @param {string} name - Логин пользователя
     * @param {string} role - Роль пользователя
     * @returns {Promise<Object|null>} Данные пользователя или null
     */
    async registerUser(email, password, name, role){
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(
                `INSERT INTO Users (email, password, name, role, status_id) 
                 VALUES (?, ?, ?, ?, 1)`,
                [email, password, name, role]
            );
            return result;
        })
    }

    async markLessonComplete(studentId, lessonId, grade) {
        return this.withConnection(async (connection) => {
            const checkExecute = `
                SELECT 1 FROM StudentLessonResults 
                WHERE student_id = ? AND lesson_id = ?
            `;
            const [rows] = await connection.query(checkExecute, [studentId, lessonId]);
    
            if (rows.length > 0) {
                const updateExecute = `
                    UPDATE StudentLessonResults
                    SET grade = ?
                    WHERE student_id = ? AND lesson_id = ?
                `;
                const result = await connection.query(updateExecute, [grade, studentId, lessonId]);
                return result.rows[0];
            } else {
                const insertExecute = `
                    INSERT INTO StudentLessonResults 
                    (student_id, lesson_id, grade)
                    VALUES (?, ?, ?)
                `;
                const result = await connection.query(insertExecute, [studentId, lessonId, grade]);
                return result.rows[0];
            }
        });
    }

    /**
     * Метод получения всех пользователей ИС
     * @returns {Promise<Object|null>} Массив со всеми пользователями и их данными или null
     */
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

    /**
     * Метод получения всех учебных групп ИС
     * @returns {Promise<Object|null>} Массив со всеми учебными группами их преподавателем и студентами или null
     */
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

    async changeTeacherForGroup(teacherId, groupId) {
        const groupExists = await this.withConnection(async (connection) => {
            const [rows] = await connection.execute(
                `SELECT id FROM \`Groups\` WHERE id = ?`, 
                [groupId]
            );
            return rows.length > 0;
        });
    
        if (!groupExists) {
            throw new Error(`Группа с ID ${groupId} не существует`);
        }
    
        const existingRecord = await this.withConnection(async (connection) => {
            const [rows] = await connection.execute(
                `SELECT * FROM TeacherGroups WHERE group_id = ?`, 
                [groupId]
            );
            return rows.length > 0 ? rows[0] : null;
        });
    
        if (!existingRecord) {
            return this.withConnection(async (connection) => {
                const [result] = await connection.execute(`
                    INSERT INTO TeacherGroups (teacher_id, group_id)
                    VALUES (?, ?)
                `, [teacherId, groupId]);
                return result;
            });
        } else {
            return this.withConnection(async (connection) => {
                const [result] = await connection.execute(
                    `UPDATE TeacherGroups 
                     SET teacher_id = ? 
                     WHERE group_id = ?`, 
                    [teacherId, groupId]
                );
                return result;
            });
        }
    }

    async addStudent(studentId, groupId){
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(`
                INSERT INTO Students (user_id, group_id)
                VALUES (?, ?)
            `, [studentId, groupId]);
            return result;
        });
    }

    async deleteStudentFromGroup(studentId){
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(`
                DELETE FROM Students WHERE user_id = ?
                `, [studentId]);
            return result;
        });
    }

    async getChapter(){
        return this.withConnection(async (connection) =>{
            const [result] = await connection.execute(`SELECT * FROM Chapters ORDER BY order_number`);
            return result;
        })
        
    }

    async getLessonsAndGrade(studentId, chapter) {
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(`
                SELECT 
                    l.id, l.name, l.order_number, 
                    lt.name as type,
                    l.description,
                    IFNULL(sr.grade, 'Не зачёт') AS student_grade, 
                    sr.completed_at
                FROM Lessons l
                JOIN LessonTypes lt ON l.type_id = lt.id
                LEFT JOIN StudentLessonResults sr ON 
                    l.id = sr.lesson_id AND sr.student_id = ?
                WHERE l.chapter_id = ?
                ORDER BY l.order_number
            `, [studentId, chapter]);
    
            return result;
        });
    }

    async getLessons(chapter) {
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(`
                SELECT 
                    l.id, l.name, l.order_number, 
                    lt.name as type
                FROM Lessons l
                JOIN LessonTypes lt ON l.type_id = lt.id
                WHERE l.chapter_id = ?
                ORDER BY l.order_number
            `, [chapter]);
    
            return result;
        });
    }

    async getResultsOfStudents(teacherId) {
        return this.withConnection(async (connection) => {
            const [rows] = await connection.execute(`
                SELECT 
                    l.id AS lesson_id,
                    l.name AS lesson_name,
                    g.id AS group_id,
                    g.name AS group_name,
                    u.id AS student_id,
                    u.name AS student_name,
                    IFNULL(slr.grade, 'Нет оценки') AS grade,
                    slr.completed_at AS grade_date
                FROM 
                    Lessons l
                CROSS JOIN 
                    \`Groups\` g
                JOIN 
                    TeacherGroups tg ON g.id = tg.group_id AND tg.teacher_id = ?
                LEFT JOIN 
                    Students s ON g.id = s.group_id
                LEFT JOIN 
                    Users u ON s.user_id = u.id
                LEFT JOIN 
                    StudentLessonResults slr ON s.id = slr.student_id AND slr.lesson_id = l.id
                ORDER BY 
                    l.id, g.name, u.name;
            `, [teacherId]);
    
            const result = {};
            
            rows.forEach(row => {
                const lessonId = row.lesson_id;
                const groupId = row.group_id;
                
                if (!result[lessonId]) {
                    result[lessonId] = {
                        lesson_id: lessonId,
                        lesson_name: row.lesson_name,
                        groups: {}
                    };
                }
                
                if (!result[lessonId].groups[groupId]) {
                    result[lessonId].groups[groupId] = {
                        group_id: groupId,
                        group_name: row.group_name,
                        students: []
                    };
                }
                
                if (row.student_id) {
                    result[lessonId].groups[groupId].students.push({
                        student_id: row.student_id,
                        name: row.student_name,
                        grade: row.grade,
                        grade_date: row.grade_date
                    });
                }
            });
    
            return Object.values(result).map(lesson => ({
                ...lesson,
                groups: Object.values(lesson.groups)
            }));
        });
    }

    async getAccountInfo(userId){
        return this.withConnection(async (connection) =>{
            const [result] = await connection.execute(`SELECT * FROM Users WHERE id = ?;`, [userId]);
            return result;
        })
    }

    async getStudentChat(studentUserId) {
        return this.withConnection(async (conn) => {
            const [result] = await conn.execute(`
                SELECT c.id, c.teacher_id, u.name as teacher_name
                FROM Chats c
                JOIN Users u ON c.teacher_id = u.id
                WHERE c.student_id = (SELECT id FROM Students WHERE user_id = ?)
                LIMIT 1
            `, [studentUserId]);
            return result[0] || null;
        });
    }

    async getTeacherChats(teacherId) {
        return this.withConnection(async (conn) => {
            const [result] = await conn.execute(`
                SELECT 
                    c.id, 
                    c.student_id, 
                    s.user_id as student_user_id,
                    u.name as student_name,
                    s.id as student_db_id,
                    g.id as group_id,
                    g.name as group_name
                FROM Chats c
                JOIN Students s ON c.student_id = s.id
                JOIN Users u ON s.user_id = u.id
                LEFT JOIN \`Groups\` g ON s.group_id = g.id
                WHERE c.teacher_id = ?
                ORDER BY g.name, u.name
            `, [teacherId]);
            return result;
        });
    }

    async getLessonUserInfoForVR(studentId) {
        return this.withConnection(async (connection) => {
            const [rows] = await connection.execute(`
                SELECT 
                    l.id AS lesson_id,
                    l.name AS lesson_name,
                    COALESCE(
                        (SELECT grade FROM studentlessonresults 
                         WHERE student_id = ? AND lesson_id = l.id),
                        'Нет оценки'
                    ) AS student_grade
                FROM 
                    lessons l
                ORDER BY 
                    l.id;
            `, [studentId]);
            return rows;
        });
    }

    async getChatData(chatId) {
        return this.withConnection(async (conn) => {
            const [result] = await conn.execute(`
                SELECT 
                    c.id,
                    c.teacher_id,
                    c.student_id,
                    s.id as student_db_id,
                    s.user_id as student_user_id
                FROM Chats c
                LEFT JOIN Students s ON c.student_id = s.id
                WHERE c.id = ?
                LIMIT 1
            `, [chatId]);
            return result[0] || null;
        });
    }

    async getMessages(chatId){
        return this.withConnection(async (connection) =>{
            const [result] = await connection.execute(`
                SELECT m.*, u.name AS sender_name, u.role AS sender_role
                    FROM Messages m
                    JOIN Users u ON m.sender_id = u.id
                WHERE m.chat_id = ?
                ORDER BY m.sent_at ASC;`, [chatId]);
            return result;
        })
    }

    async saveMessage(chatId, senderId, message) {
        return this.withConnection(async (connection) => {
            const [result] = await connection.execute(`
                INSERT INTO Messages (chat_id, sender_id, message)
                VALUES (?, ?, ?)
            `, [chatId, senderId, message]);

            await connection.execute(`
                UPDATE Chats 
                SET last_message_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `, [chatId]);

            return result;
        });
    }
}

module.exports = DataBase;