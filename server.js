const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const compression = require('compression');
const { authenticateUser, getDataUsers, getDataGroups, activateUser, deleteUserFromDB, updateUser } = require('./model/bd');
require('dotenv').config(); // Ключ сессии

const app = express();
const PORT = 3000;

// Мидлвар для проверки сессии
function checkSession(req, res, next) {
    if (req.session.user) {
        return next(); // Если сессия есть, продолжаем
    } else {
        return res.redirect('/index.html'); // Перенаправляем на страницу входа
    }
}

// Мидлвар для проверки роли пользователя
function checkRole(requiredRole) {
    return (req, res, next) => {
        const user = req.session.user;
        if (user && user.role === requiredRole) {
            return next();
        }
        return res.status(403).json({ error: 'Доступ запрещён' });
    };
}

// Обработчик ошибок
function handleError(res, error, message) {
    console.error(error);
    res.status(500).json({ error: message || 'Ошибка сервера' });
}

app.use(bodyParser.json());
app.use(express.static('views')); // Папка для статических файлов
app.use(compression()); // Сжатие данных для улучшения производительности

// Настройка сессий
app.use(session({
    secret: process.env.SESSION_SECRET || 'default-secret-key', // Секретный ключ для подписи сессий
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 3 * 60 * 60 * 1000, // Время жизни сессии (3 часа 47 минут)
        secure: false,  // true для HTTPS
        httpOnly: true  // Защищает cookie от доступа через JavaScript
    }
}));

// Маршрут для аутентификации
app.post('/login', async (req, res) => {
    const { login, password } = req.body;
    try {
        const user = await authenticateUser(login, password);
        if (user) {
            req.session.user = user; // Сохраняем информацию о пользователе в сессии
            let redirectUrl = '';
            if (user.role === 'admin') {
                redirectUrl = '/admin_menu.html';
            } else if (user.role === 'teacher') {
                redirectUrl = '/teacher_menu.html';
            } else if (user.role === 'student') {
                redirectUrl = '/student_menu.html';
            }
            res.json({ message: 'Вход успешен', userData: user, redirectUrl });
        } else {
            res.status(401).json({ message: 'Неверный логин или пароль' });
        }
    } catch (error) {
        handleError(res, error, 'Ошибка при аутентификации');
    }
});

// Защищенные маршруты
app.get('/admin_menu.html', checkSession, (req, res) => res.sendFile(__dirname + '/views/admin_menu.html'));
app.get('/teacher_menu.html', checkSession, (req, res) => res.sendFile(__dirname + '/views/teacher_menu.html'));
app.get('/student_menu.html', checkSession, (req, res) => res.sendFile(__dirname + '/views/student_menu.html'));

// Маршрут для получения данных с БД
app.get('/data', checkSession, async (req, res) => {
    try {
        const users = await getDataUsers(); // Получаем json пользователей 
        const groups = await getDataGroups(); // и json групп
        res.status(200).json({       // Отправляем данные на клиент
            users: JSON.stringify(users),
            groups: JSON.stringify(groups),
        }); 
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке пользователей'); // Обработка ошибок
    }
    
});


app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});
