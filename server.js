/**
 * @file server.js
 * @module Server
 * @description Основной серверный модуль для образовательной VR-платформы.
 * @author Артём Зубарев
 * @version 1.0.0
 * @requires express
 * @requires body-parser
 * @requires express-session
 * @requires compression
 * @requires ./model/bd
 * @requires ./model/user
 * @requires ./model/group
 * @requires ./config.json
 * @requires ./model/chat
 * @requires fs
 * @requires path
 * @requires jsonwebtoken
 * @requires dotenv
*/
const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const compression = require('compression');
const DataBase = require('./model/bd');
const User = require('./model/user');
const Group = require('./model/group');
const config = require('./config.json');
const Chat = require('./model/chat')
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
/**
 * Активные коды для авторизации в VR-режиме.
 * @type {Map<string, {userId: number, expiresAt: number}>}
 */
const activeVrCodes = new Map();
/**
 * Путь к файлу с контентом уроков.
 * @constant {string}
 */
const LESSONS_CONTENT_PATH = path.join(__dirname, 'lessons.json');
require('dotenv').config();

const NOTES_FILE_PATH = path.join(__dirname, 'notes.json');
let notesData = {};

try {
    notesData = JSON.parse(fs.readFileSync(NOTES_FILE_PATH, 'utf-8'));
} catch (err) {
    console.error('Ошибка загрузки notes.json:', err);
}

/**
 * Экземпляр Express-приложения.
 * @type {express.Application}
 */
const app = express();
/**
 * Порт сервера (из переменных окружения или 3000 по умолчанию).
 * @constant {number}
 */
const PORT = process.env.PORT || 3000;

const db = new DataBase(config.dbConfig, config.sshConfig);

// Настройка middleware
app.use(bodyParser.json());
app.use(express.static('views'));
app.use(compression());

// Настройка сессий
app.use(session({
    secret: process.env.SESSION_SECRET || 'default-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 3 * 60 * 60 * 1000,
        secure: false,
        httpOnly: true
    }
}));

/**
 * Middleware для проверки активного статуса пользователя
 * @function requireActiveAuth
 * @description Проверяет авторизацию и активный статус пользователя (status_id = 2)
 * @param {express.Request} req - Объект запроса
 * @param {express.Response} res - Объект ответа
 * @param {express.NextFunction} next - Функция перехода к следующему middleware
 */
async function requireActiveAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ 
            error: 'Требуется авторизация' 
        });
    }

    try {
        const result = await db.getAccountInfo(req.session.user.id);
        
        if (!result || result.length === 0) {
            return res.status(401).json({ 
                error: 'Пользователь не найден' 
            });
        }

        const userStatus = result[0].status_id;

        if (userStatus !== 2) {
            return res.status(403).json({ 
                error: 'Аккаунт не активирован или заблокирован',
                status: userStatus
            });
        }

        next();
    } catch (error) {
        console.error('Ошибка проверки статуса пользователя:', error);
        return res.status(500).json({ 
            error: 'Ошибка сервера при проверке статуса пользователя' 
        });
    }
}

/**
 * Middleware для проверки роли пользователя.
 * @function
 * @param {string} role - Требуемая роль пользователя
 * @returns {Function} Middleware функцию
 */
function requireRole(role) {
    return (req, res, next) => {
        if (req.session.user && req.session.user.role === role) {
            return next();
        }
        res.status(403).json({ error: 'Доступ запрещен' });
    };
}

/**
 * Проверяет JWT-токен из заголовка Authorization.
 * @function
 * @param {express.Request} req - Объект запроса
 * @param {express.Response} res - Объект ответа
 * @param {express.NextFunction} next - Функция перехода к следующему middleware
 */
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401); // Нет токена

    jwt.verify(token, 'VR_SECRET_KEY', (err, user) => {
        if (err) return res.sendStatus(403); // Недействительный токен
        req.user = user;
        next();
    });
}

function extractUserId(req, res, next) {
    const token = req.headers.authorization?.split(' ')[1]; 
    
    if (!token) {
        return res.status(401).json({ error: 'Требуется JWT-токен' });
    }

    try {
        const decoded = jwt.verify(token, 'VR_SECRET_KEY');
        req.userId = decoded.userId; 
        next();
    } catch (err) {
        return res.status(403).json({ error: 'Недействительный токен' });
    }
}

function saveNotesToFile() {
    fs.writeFileSync(NOTES_FILE_PATH, JSON.stringify(notesData, null, 2));
}

/**
 * Обработчик ошибок сервера.
 * @function
 * @param {express.Response} res - Объект ответа
 * @param {Error} error - Объект ошибки
 * @param {string} [message='Ошибка сервера'] - Сообщение об ошибке
 */
function handleError(res, error, message = 'Ошибка сервера') {
    console.error(error);
    res.status(500).json({ error: message });
}

// Маршруты
app.get('/', (req, res) => {
    res.redirect('/index.html');
});

/**
 * Маршрут для входа пользователя.
 * @name POST /login
 * @function
 * @param {string} login - Логин пользователя
 * @param {string} password - Пароль пользователя
 * @returns {Object} Результат аутентификации
 */
app.post('/login', async (req, res) => {
    const { login, password } = req.body;

    try {
        const userData = await db.authenticateUser(login, password);
        if (!userData) {
            return res.status(401).json({ error: 'Неверный логин или пароль' });
        }

        const user = User.fromJSON(userData);
        req.session.user = user;

        let redirectUrl = '/index.html';
        switch (user.role) {
            case 'admin': redirectUrl = '/admin_menu.html'; break;
            case 'teacher': redirectUrl = '/teacher_menu.html'; break;
            case 'student':
                redirectUrl = '/student_kurs.html';
                const vrCode = Math.floor(100000 + Math.random() * 900000).toString();
                activeVrCodes.set(vrCode, {
                    userId: user.id,
                    expiresAt: Date.now() + 5 * 60 * 1000 // 5 минут
                });
                req.session.vrCode = vrCode;
                req.session.vrCodeExpires = Date.now() + 5 * 60 * 1000;
                console.log('Новый код:', vrCode);
                break;
        }

        res.json({ message: 'Вход успешен', redirectUrl });
    } catch (error) {
        handleError(res, error, 'Ошибка при аутентификации');
    }
});

/**
 * Маршрут для регистрации пользователя.
 * @name POST /register
 * @function
 * @param {string} email - Почта пользователя
 * @param {string} password - Пароль пользователя
 * @param {string} name - Логин пользователя
 * @param {string} role - Роль пользователя
 * @returns {Object} Результат аутентификации
 */
app.post('/register', async (req, res) => {
    const { email, password, name, role } = req.body;

    try {
        const userData = await db.registerUser(email, password, name, role);
        
        if (!userData) {
            return res.status(401).json({ error: 'Не удалось зарегистрировать пользователя' });
        }

        const user = User.fromJSON(userData);
        req.session.user = user;

        let redirectUrl = '/login.html';

        res.json({ message: 'Вход успешен', redirectUrl });
    } catch (error) {
        handleError(res, error, 'Ошибка при регистрации');
    }
});

/**
 * Генерирует 6-значный код для авторизации в VR-режиме.
 * @name GET /api/get-verify-code
 * @function
 * @returns {Object} - Данные кода:
 *   - {string|null} code - Код (если активен).
 *   - {number} expiresIn - Время жизни (мс).
 */
app.post('/api/verify-code', async (req, res) => {
    const { code } = req.body;

    const codeData = activeVrCodes.get(code);
    const sessionValid = req.session.vrCode === code &&
        Date.now() < req.session.vrCodeExpires;

    if ((!codeData || codeData.expiresAt < Date.now()) && !sessionValid) {
        return res.status(400).json({ error: 'Неверный или просроченный код' });
    }

    const token = jwt.sign(
        { userId: codeData?.userId || req.session.user.id },
        'VR_SECRET_KEY',
        { expiresIn: '7d' }
    );

    activeVrCodes.delete(code);
    delete req.session.vrCode;
    delete req.session.vrCodeExpires;

    res.json({ token });
});

app.post('/api/get-username-by-token', extractUserId, async (req, res) => {
    const userId = req.userId

    try{
        const user = await db.getAccountInfo(userId);
        if (!user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        const userName = user[0].name;
        res.json({ userName });
        
    } 
    catch(err) {
        handleError(res, err, 'Ошибка при получении данных пользователя');
    }

});


/**
 * @name GET /api/get-verify-code
 * @function 
 * @description Получить 6-значный код подтверждения для VR-шлема для текущего пользователя.
 * Возвращает код и время его действия (expiresIn).
 * @route GET /api/get-verify-code
 * @returns {Object} JSON объект с полями:
 *  - code {string|null} - 6-значный код или null, если кода нет
 *  - expiresIn {number} - время в миллисекундах до истечения кода или 0
 */
app.get('/api/get-verify-code', (req, res) => {
    let userCode = null;
    activeVrCodes.forEach((value, code) => {
        if (value.userId === req.session.user.id) {
            userCode = { code, expiresAt: value.expiresAt };
        }
    });

    res.json({
        code: userCode?.code || null,
        expiresIn: userCode ? userCode.expiresAt - Date.now() : 0
    });
});

/**
 * @name POST /api/lesson/complete
 * @function 
 * @description Отметить урок как завершённый с оценкой для аутентифицированного пользователя.
 * @route POST /api/lesson/complete
 * @param {Object} req.body - Тело запроса с данными урока
 * @param {number} req.body.lessonId - ID урока
 * @param {number} req.body.score - Оценка за урок
 * @returns {Object} JSON объект с сообщением об успехе или ошибке
 */
app.post('/api/lesson/complete', extractUserId, async (req, res) => {
    const { lessonId, score } = req.body;

    if (!lessonId || !score) {
        return res.status(400).json({ error: 'Не указаны lessonId или score' });
    }

    try {
        await db.markLessonComplete(req.userId, lessonId, score); 
        res.json({ message: req.userId });
    } catch (err) {
        console.error('Ошибка при завершении урока:', err);
        res.status(500).json({ error: 'Ошибка сервера при отметке урока' });
    }
});

app.post('/api/lesson/get-info', extractUserId, async (req, res) => {
    try {
        const lessonData = await db.getLessonUserInfoForVR(req.userId); 
        res.json({ lessonData });
    } catch (err) {
        handleError(res, err, 'Ошибка при получении данных об уроках');
    }
});

/**
 * @name POST /logout
 * @function 
 * @description Выход из системы с уничтожением сессии.
 * @route POST /logout
 * @returns {Object} JSON объект с сообщением и URL для перенаправления
 */
app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return handleError(res, err, 'Ошибка при выходе');
        }
        res.clearCookie('connect.sid');
        res.json({ message: 'Выход выполнен', redirectUrl: '/index.html' });
    });
});

/**
 * @name GET /admin_menu.html
 * @function 
 * @description Получить страницу админ-меню (доступно только после авторизации под админом).
 * @route GET /admin_menu.html
 */
app.get('/admin_menu.html', requireActiveAuth, requireRole('admin'), (req, res) => {
    res.sendFile(__dirname + '/views/admin_menu.html');
});

/**
 * @name GET /teacher_menu.html
 * @function 
 * @description Получить страницу меню преподавателя (доступно только после авторизации под преподавателем).
 * @route GET /teacher_menu.html
 */
app.get('/teacher_menu.html', requireActiveAuth, requireRole('teacher'), (req, res) => {
    res.sendFile(__dirname + '/views/teacher_menu.html');
});

/**
 * @name GET /student_main.html
 * @function 
 * @description Получить главную страницу студента (доступно только после авторизации под студентом).
 * @route GET /student_main.html
 */
app.get('/student_main.html', requireActiveAuth, requireRole('student'), (req, res) => {
    res.sendFile(__dirname + '/views/student_kurs.html');
});

// API Routes
/**
 * @name GET /groups
 * @function 
 * @description Получить список групп (только для администраторов).
 * @route GET /groups
 * @returns {Object} JSON объект с массивом групп
 */
app.get('/groups', requireActiveAuth, requireRole('admin'), async (req, res) => {
    try {
        const groupsData = await db.getDataGroups();
        const groups = groupsData.map(groupData => Group.fromJSON(groupData));
        res.json({ groups });
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке групп');
    }
});

/**
 * @function createGroup
 * @description Создать новую группу (только для администраторов).
 * @route POST /groups
 * @param {Object} req.body - Тело запроса с названием группы
 * @param {string} req.body.group_name - Название группы
 * @returns {Object} JSON с сообщением и ID созданной группы
 */
app.post('/groups', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { group_name } = req.body;

    if (!group_name) {
        return res.status(400).json({ error: 'Название группы обязательно' });
    }

    try {
        const result = await db.addGroup(group_name);
        res.json({
            message: `Группа "${group_name}" создана`,
            groupId: result.insertId
        });
    } catch (error) {
        handleError(res, error, 'Ошибка при создании группы');
    }
});

/**
 * @name DELETE /groups/:groupId
 * @function 
 * @description Удалить группу по ID (только для администраторов).
 * @route DELETE /groups/:groupId
 * @param {string} req.params.groupId - ID группы для удаления
 * @returns {Object} JSON с сообщением об удалении или ошибке
 */
app.delete('/groups/:groupId', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { groupId } = req.params;

    try {
        const result = await db.deleteGroup(groupId);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Группа не найдена' });
        }
        res.json({ message: `Группа с ID ${groupId} удалена` });
    } catch (error) {
        handleError(res, error, 'Ошибка при удалении группы');
    }
});

app.post('/api/update-teacher-group', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { teacherId, groupId } = req.body;

    try {
        const result = await db.changeTeacherForGroup(teacherId, groupId)
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Группа не найдена или преподаватель не изменен' });
        }
        
        res.json({ success: true });
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.post('/api/groups/addStudent', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { studentId, groupId } = req.body;

    try {
        await db.addStudent(studentId, groupId);
        res.json({
            message: `Студент с ID - "${studentId}" привязан к группе`
        });
    } catch (error) {
        handleError(res, error, 'Ошибка при привязке студента к группе.');
    }
});

app.delete('/student/:studentId', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { studentId } = req.params;

    try {
        const result = await db.deleteStudentFromGroup(studentId);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Студент не найден' });
        }
        res.json({ message: `Студент с ID ${studentId} удалён из группы` });
    } catch (error) {
        handleError(res, error, 'Ошибка при удалении студента');
    }
});

/**
 * @name GET /users
 * @function 
 * @description Получить список пользователей (только для администраторов).
 * @route GET /users
 * @returns {Object} JSON объект с массивом пользователей
 */
app.get('/users', requireActiveAuth, requireRole('admin'), async (req, res) => {
    try {
        const usersData = await db.getDataUsers();
        const users = usersData.map(userData => User.fromJSON(userData));
        res.json({ users });
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке пользователей');
    }
});

/**
 * @name POST /api/users/activate
 * @function 
 * @description Активирует пользователя (меняет status_id на 2)
 * @route POST /api/users/activate
 * @param {number} req.body.userId - ID пользователя
 * @returns {Object} JSON сообщение об успешной активации
 */
app.post('/api/users/activate', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { userId } = req.body;

    if (!userId) {
        return res.status(400).json({ error: 'Не передан ID пользователя' });
    }

    try {
        const result = await db.activateUser(userId);
        res.json({ message: `Пользователь с ID ${userId} активирован` });
    } catch (error) {
        handleError(res, error, 'Ошибка при активации пользователя');
    }
});

/**
 * @name DELETE /users/:userId
 * @function 
 * @description Удалить пользователя по ID (только для администраторов).
 * @route DELETE /users/:userId
 * @param {string} req.params.userId - ID пользователя для удаления
 * @returns {Object} JSON с сообщением об удалении или ошибке
 */
app.delete('/users/:userId', requireActiveAuth, requireRole('admin'), async (req, res) => {
    const { userId } = req.params;

    try {
        const result = await db.deleteUser(userId);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }
        res.json({ message: `Пользователь с ID ${userId} удален` });
    } catch (error) {
        handleError(res, error, 'Ошибка при удалении пользователя');
    }
});

/**
 * @name GET /api/account-info
 * @function 
 * @description Получить информацию аккаунта текущего пользователя.
 * @route GET /api/account-info
 * @returns {Object} JSON с данными аккаунта пользователя
 */
app.get('/api/account-info', async (req, res) => {
    try {
        const studentId = req.session.user.id;

        const result = await db.getAccountInfo(studentId);
        res.json(result);
    } catch {
        console.error('Ошибка при получении данных пользователя:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

/**
 * @name GET /api/course-content
 * @function 
 * @description Получить содержимое курса в зависимости от роли пользователя (студент или преподаватель).
 * Студенты получают уроки с их оценками, преподаватели — список уроков.
 * @route GET /api/course-content
 * @returns {Array} JSON массив с главами и уроками
 */
app.get('/api/course-content', requireActiveAuth, async (req, res) => {
    try {
        const role = req.session.user.role;
        if (role === 'student') {
            const studentId = req.session.user.id;

            const chapters = await db.getChapter();

            const result = await Promise.all(chapters.map(async chapter => {
                const lessons = await db.getLessonsAndGrade(studentId, chapter.id);

                return {
                    ...chapter,
                    lessons: lessons.map(lesson => ({
                        ...lesson,
                        grade: lesson.student_grade
                    }))
                };
            }));
            res.json(result);
        } else if (role === 'teacher') {
            const chapters = await db.getChapter();

            const result = await Promise.all(chapters.map(async chapter => {
                const lessons = await db.getLessons(chapter.id);

                return {
                    ...chapter,
                    lessons
                };
            }));
            res.json(result);
        }

    } catch (error) {
        console.error('Ошибка при загрузке курса:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

let lessonsContent = {};
try {
    lessonsContent = JSON.parse(fs.readFileSync(LESSONS_CONTENT_PATH, 'utf8'));
    console.log('Контент уроков успешно загружен');
} catch (error) {
    console.error('Ошибка загрузки lessons.json:', error);
    process.exit(1);
}

/**
 * Возвращает контент урока по ID.
 * @name GET /api/lessons/:lessonId/content
 * @function
 * @param {string} lessonId - ID урока.
 * @param {string} [type=lecture] - Тип контента (lecture/practice).
 * @returns {Object} - Контент урока:
 *   - {boolean} success - Статус выполнения.
 *   - {Object} content - Данные урока.
 * @throws {404} - Контент не найден.
 * @throws {500} - Ошибка сервера.
 */
app.get('/api/lessons/:lessonId/content', requireActiveAuth, async (req, res) => {
    try {
        const { lessonId } = req.params;
        const lessonType = req.query.type || 'lecture'; // Добавляем параметр type

        let content = null;

        // Проверяем наличие контента в соответствующем разделе
        if (lessonsContent[lessonType] && lessonsContent[lessonType][lessonId]) {
            content = lessonsContent[lessonType][lessonId];
        }
        // Если не нашли, проверяем общую структуру
        else if (lessonsContent.lecture && lessonsContent.lecture[lessonId]) {
            content = lessonsContent.lecture[lessonId];
        }
        else if (lessonsContent.lecture?.practice && lessonsContent.lecture.practice[lessonId]) {
            content = lessonsContent.lecture.practice[lessonId];
        }
        else {
            for (const type in lessonsContent) {
                if (lessonsContent[type][lessonId]) {
                    content = lessonsContent[type][lessonId];
                    break;
                }
            }
        }

        if (!content) {
            return res.status(404).json({ error: 'Контент урока не найден' });
        }

        res.json({
            success: true,
            content: content
        });
    } catch (error) {
        console.error('Ошибка при загрузке контента урока:', error);
        res.status(500).json({
            error: 'Ошибка сервера',
            details: error.message
        });
    }
});

/**
 * @name GET /api/teacher/grades
 * @function 
 * @description Получить оценки студентов, связанных с преподавателем.
 * Доступно только для роли "teacher".
 * @route GET /api/teacher/grades
 * @returns {Array} Массив оценок студентов в формате JSON
 */
app.get('/api/teacher/grades', requireActiveAuth, requireRole('teacher'), async (req, res) => {
    try {
        const teacherId = req.session.user.id;
        const gradesData = await db.getResultsOfStudents(teacherId);
        res.json(gradesData);
    } catch (error) {
        handleError(res, error, 'Ошибка при получении оценок');
    }
});

/**
 * @name GET /api/chat
 * @function 
 * @description Получить текущий чат пользователя с инициализацией объекта Chat.
 * Доступно только для аутентифицированных пользователей.
 * @route GET /api/chat
 * @returns {Object} JSON объект с данными чата
 */
app.get('/api/chat', requireActiveAuth, async (req, res) => {
    try {
        const userId = req.session.user.id;

        const chat = new Chat(userId);
        await chat.init();

        res.json(await chat.toJSON());

    } catch (error) {
        console.error('Ошибка при работе с чатом:', error);
        res.status(500).json({
            error: 'Ошибка сервера',
            details: error.message
        });
    }
});

/**
 * @name POST /api/chat/active
 * @function 
 * @description Установить активный чат по ID для текущего пользователя.
 * Загружает выбранный чат.
 * Доступно только для аутентифицированных пользователей.
 * @route POST /api/chat/active
 * @param {Object} req.body
 * @param {string} req.body.chatId - ID чата для активации
 * @returns {Object} JSON объект с успешным результатом и данными чата
 */
app.post('/api/chat/active', requireActiveAuth, async (req, res) => {
    const { chatId } = req.body;
    const userId = req.session.user.id;

    try {
        const chat = new Chat(userId);
        await chat.init();
        await chat.loadChat(chatId);

        res.json({
            success: true,
            chat: await chat.toJSON()
        });
    } catch (error) {
        console.error('Ошибка при смене чата:', error);
        res.status(500).json({
            error: 'Ошибка сервера',
            details: error.message
        });
    }
});

/**
 * @name POST /api/chat/message
 * @function 
 * @description Отправить сообщение в активный чат пользователя.
 * Если активный чат не выбран, загружает первый доступный.
 * Доступно только для аутентифицированных пользователей.
 * @route POST /api/chat/message
 * @param {Object} req.body
 * @param {string} req.body.message - Текст сообщения
 * @returns {Object} JSON объект с успешным результатом и обновлёнными данными чата
 * @throws {400} Если сообщение пустое
 * @throws {404} Если нет доступных чатов
 */
app.post('/api/chat/message', requireActiveAuth, async (req, res) => {
    const { message } = req.body;
    const senderId = req.session.user.id;

    if (!message || typeof message !== 'string' || message.trim() === '') {
        return res.status(400).json({ error: 'Сообщение не может быть пустым' });
    }

    try {
        const chat = new Chat(senderId);
        await chat.init();

        if (!chat.activeChatId) {
            if (chat.availableChats.length === 0) {
                return res.status(404).json({ error: 'Нет доступных чатов' });
            }
            await chat.loadChat(chat.availableChats[0].chatId);
        }

        await chat.sendMessage(message.trim());

        res.json({
            success: true,
            chat: await chat.toJSON()
        });
    } catch (err) {
        console.error('Ошибка при отправке сообщения:', err);
        res.status(500).json({
            error: 'Не удалось отправить сообщение',
            details: err.message
        });
    }
});

app.get('/api/notes', requireActiveAuth, (req, res) => {
    const userId = req.session.user.id;
    res.json(notesData[userId] || []);
});

app.post('/api/notes', requireActiveAuth, (req, res) => {
    const userId = req.session.user.id;
    const { title, content } = req.body;

    const newNote = {
        id: `note_${Date.now()}`,
        title,
        content,
        timestamp: Date.now()
    };

    if (!notesData[userId]) notesData[userId] = [];
    notesData[userId].push(newNote);

    saveNotesToFile();
    res.status(201).json(newNote);
});

app.delete('/api/notes/:noteId', requireActiveAuth, (req, res) => {
    const userId = req.session.user.id;
    const { noteId } = req.params;

    if (!notesData[userId]) return res.status(404).json({ error: 'Заметки не найдены' });

    notesData[userId] = notesData[userId].filter(note => note.id !== noteId);
    saveNotesToFile();
    res.json({ success: true });
});

app.put('/api/notes/:noteId', requireActiveAuth, (req, res) => {
    const userId = req.session.user.id;
    const { noteId } = req.params;
    const { title, content } = req.body;

    const noteList = notesData[userId] || [];
    const note = noteList.find(n => n.id === noteId);
    if (!note) return res.status(404).json({ error: 'Заметка не найдена' });

    note.title = title;
    note.content = content;
    note.timestamp = Date.now();

    saveNotesToFile();
    res.json(note);
});


/**
 * @function startServer
 * @description Запускает сервер на указанном порту.
 */
const server = app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});

/**
 * @function onServerError
 * @description Обработчик ошибок сервера.
 * При занятом порте выводит рекомендации.
 * @param {Error} err - Ошибка сервера
 * @listens server#error
 */
server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Порт ${PORT} занят. Попробуйте:`);
        console.error('1. Закрыть другие экземпляры сервера');
        console.error(`2. Использовать другой порт: PORT=${PORT + 1} npm start`);
        console.error('3. Подождать 1-2 минуты');
    } else {
        console.error('Ошибка сервера:', err);
    }
    process.exit(1);
});

process.on('SIGINT', () => {
    console.log('\nСервер завершает работу...');
    server.close(() => process.exit());
});