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
const activeVrCodes = new Map();
const LESSONS_CONTENT_PATH = path.join(__dirname, 'lessons.json');
require('dotenv').config();

const app = express();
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

// Middleware для проверки аутентификации
function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({ error: 'Требуется авторизация' });
    }
    next();
}

// Middleware для проверки роли
function requireRole(role) {
    return (req, res, next) => {
        if (req.session.user && req.session.user.role === role) {
            return next();
        }
        res.status(403).json({ error: 'Доступ запрещен' });
    };
}

// JWT middleware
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

// Обработчик ошибок
function handleError(res, error, message = 'Ошибка сервера') {
    console.error(error);
    res.status(500).json({ error: message });
}

// Маршруты
app.get('/', (req, res) => {
    res.redirect('/index.html');
});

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

// Обновленный метод проверки кода
app.post('/api/verify-code', (req, res) => {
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


// Метод для попытки авторизации в VR-шлеме по 6-значному коду 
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

app.post('/api/lesson/complete', authenticateToken, async (req, res) => {
    const { lessonId, score } = req.body;
    const userId = req.user.userId;

    try {
        const studentData = await db.getStudentChat(userId);

        if (!studentData) {
            return res.status(404).json({ message: 'Студент не найден' });
        }

        const studentId = studentData.student_id; 

        await db.markLessonComplete(studentId, lessonId, score);
        res.json({ message: 'Урок успешно завершён' });
    } catch (err) {
        handleError(res, err, 'Ошибка при отметке прохождения урока');
    }
});



app.post('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) {
            return handleError(res, err, 'Ошибка при выходе');
        }
        res.clearCookie('connect.sid');
        res.json({ message: 'Выход выполнен', redirectUrl: '/index.html' });
    });
});

// Защищенные маршруты
app.get('/admin_menu.html', requireAuth, requireRole('admin'), (req, res) => {
    res.sendFile(__dirname + '/views/admin_menu.html');
});

app.get('/teacher_menu.html', requireAuth, requireRole('teacher'), (req, res) => {
    res.sendFile(__dirname + '/views/teacher_menu.html');
});

app.get('/student_main.html', requireAuth, requireRole('student'), (req, res) => {
    res.sendFile(__dirname + '/views/student_kurs.html');
});

// API Routes
// Группы
app.get('/groups', requireAuth, requireRole('admin'), async (req, res) => {
    try {
        const groupsData = await db.getDataGroups();
        const groups = groupsData.map(groupData => Group.fromJSON(groupData));
        res.json({ groups });
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке групп');
    }
});

app.post('/groups', requireAuth, requireRole('admin'), async (req, res) => {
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

app.delete('/groups/:groupId', requireAuth, requireRole('admin'), async (req, res) => {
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

// Пользователи
app.get('/users', requireAuth, requireRole('admin'), async (req, res) => {
    try {
        const usersData = await db.getDataUsers();
        const users = usersData.map(userData => User.fromJSON(userData));
        res.json({ users });
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке пользователей');
    }
});

app.delete('/users/:userId', requireAuth, requireRole('admin'), async (req, res) => {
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

app.get('/api/account-info', requireAuth, requireRole('student'), async (req, res) => {
    try{
        const studentId = req.session.user.id;

        const result = await db.getAccountInfo(studentId);
        res.json(result);
    }catch{
        console.error('Ошибка при получении данных пользователя:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


app.get('/api/course-content', requireAuth, requireRole('student'), async (req, res) => {
    try {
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

app.get('/api/lessons/:lessonId/content', requireAuth, requireRole('student'), async (req, res) => {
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

app.get('/api/chat', requireAuth, async (req, res) => {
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

app.post('/api/chat/message', requireAuth, async (req, res) => {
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


// Запуск сервера
const server = app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`Порт ${PORT} занят. Попробуйте:`);
        console.error('1. Закрыть другие экземпляры сервера');
        console.error(`2. Использовать другой порт: PORT=${PORT+1} npm start`);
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