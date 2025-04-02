const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const compression = require('compression');
const DataBase = require('./model/bd');
const User = require('./model/user');
const Group = require('./model/group');
const config = require('./config.json');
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

// Обработчик ошибок
function handleError(res, error, message = 'Ошибка сервера') {
    console.error(error);
    res.status(500).json({ error: message });
}

// Маршруты
app.get('/', (req, res) => {
    res.redirect('/index.html');
});

app.get('/login.html', (req, res) => {
    if (req.session.user) {
        switch (req.session.user.role) {
            case 'admin': return res.redirect('/admin_menu.html');
            case 'teacher': return res.redirect('/teacher_menu.html');
            case 'student': return res.redirect('/student_kurs.html');
            default: return res.redirect('/index.html');
        }
    }
    res.sendFile(__dirname + '/views/login.html');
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
app.get('/groups', requireAuth, async (req, res) => {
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
                lessons
            };
        }))
        res.json(result);
    } catch (error) {
        console.error('Ошибка при загрузке курса:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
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
            case 'student': redirectUrl = '/student_kurs.html'; break;
        }
        
        res.json({ message: 'Вход успешен', redirectUrl });
    } catch (error) {
        handleError(res, error, 'Ошибка при аутентификации');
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