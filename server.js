const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const { authenticateUser, getUsers, getTeacherGroups, activateUser, deleteUserFromDB, getUserDataWithGroups, updateUser, deleteTeacherGroups, addTeacherToGroup, updateStudentGroup } = require('./model/bd');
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

app.use(bodyParser.json());
app.use(express.static('views')); // Папка для статических файлов

// Настройка сессий
app.use(session({
    secret: process.env.SESSION_SECRET || 'default-secret-key', // Секретный ключ для подписи сессий
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 3 * 60 * 60 * 1000, // Время жизни сессии (3 часа 47 минут)
        secure: false,  // true Для HTTPS (Когда сайт на хостинг зальём)
        httpOnly: true  // Защищает cookie от доступа через JavaScript
        }
    })
);

// Маршрут для аутентификации
app.post('/login', async (req, res) => {
    const { login, password } = req.body;

    try {
        const user = await authenticateUser(login, password);

        if (user) {
            req.session.user = user; // Сохраняем информацию о пользователе в сессии
            let redirectUrl = '';

            // В зависимости от роли перенаправляем на разные страницы
            if (user.role === 'admin') {
                redirectUrl = '/admin_menu.html';
            } else if (user.role === 'teacher') {
                redirectUrl = '/teacher_menu.html';
            } else if (user.role === 'student') {
                redirectUrl = '/student_menu.html';
            }

            res.json({ message: 'Вход успешен', userData: user, redirectUrl: redirectUrl });
        } else {
            res.status(401).json({ message: 'Неверный логин или пароль' });
        }
    } catch (error) {
        console.error('Ошибка при аутентификации:', error);
        res.status(500).json({ error: 'Ошибка базы данных' });
    }
});

// Защищенные маршруты
app.get('/admin_menu.html', checkSession, (req, res) => {
    // Если сессия существует, отдаём страницу admin_menu
    res.sendFile(__dirname + '/views/admin_menu.html');
});

app.get('/teacher_menu.html', checkSession, (req, res) => {
    // Если сессия существует, отдаём страницу teacher_menu
    res.sendFile(__dirname + '/views/teacher_menu.html');
});

app.get('/student_menu.html', checkSession, (req, res) => {
    // Если сессия существует, отдаём страницу student_menu
    res.sendFile(__dirname + '/views/student_menu.html');
});

// Новый маршрут для получения списка пользователей
app.get('/users', checkSession, async (req, res) => {
    try {
        const users = await getUsers(); // Получаем пользователей с их группами
        res.json(users);
    } catch (error) {
        console.error('Ошибка при загрузке пользователей:', error);
        res.status(500).json({ error: 'Ошибка при загрузке пользователей' });
    }
});


app.get('/teacher/groups', checkSession, async (req, res) => {
    try {
        const user = req.session.user;

        if (user.role !== 'teacher') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }

        const groups = await getTeacherGroups(user.id);
        res.json(groups);
    } catch (error) {
        console.error('Ошибка при загрузке групп:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


app.post('/api/users/activate/:id', checkSession, async (req, res) => {
    try {
        const user = req.session.user;

        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }

        const update = await activateUser(req.params.id); // Используем req.params.id
        res.json(update);
    } catch (error) {
        console.error('Ошибка при обновлении статуса пользователя:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


app.post('/api/users/deleted/:id', checkSession, async (req, res) => {
    try {
        const user = req.session.user;

        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }

        const deleteUser = await deleteUserFromDB(req.params.id);
        res.json(deleteUser);
    } catch (error) {
        console.error('Ошибка при удалении пользователя:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


// Маршрут для получения данных пользователя с группами для редактирования
app.get('/api/users/:id/edit', checkSession, async (req, res) => {
    try {
        const user = req.session.user;

        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }

        const userId = req.params.id;

        // Получаем данные пользователя и группы с помощью функции из bd.js
        const { user: userData, groups } = await getUserDataWithGroups(userId);

        // Отправляем данные пользователя и список групп
        res.json({ user: userData, groups: groups });
    } catch (error) {
        console.error('Ошибка получения данных пользователя:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


// Обновление данных преподавателя
app.put('/api/teachers/:id/edit', checkSession, async (req, res) => {
    try {
        const user = req.session.user;

        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }

        const teacherId = req.params.id;
        const { name, email, groupIds, password, role } = req.body; // Получаем массив groupIds

        // Обновляем основную информацию преподавателя
        const updateResult = await updateUser(teacherId, { name, email, groupIds, password, role });

        // Обрабатываем группы для преподавателя
        if (Array.isArray(groupIds) && groupIds.length > 0) {
            // Удаляем старые связи
            await deleteTeacherGroups(teacherId);

            // Добавляем новые связи
            for (const groupId of groupIds) {
                await addTeacherToGroup(teacherId, groupId);
            }
        } else {
            return res.status(400).json({ error: 'Группы не выбраны или переданы неверно' });
        }

        res.json({ message: 'Данные преподавателя обновлены', result: updateResult });
    } catch (error) {
        console.error('Ошибка при обновлении данных преподавателя:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


// Обновление данных студента
app.put('/api/students/:id/edit', checkSession, async (req, res) => {
    try {
        const user = req.session.user;

        if (user.role !== 'admin') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }

        const studentId = req.params.id;
        const { name, email, groupId, password } = req.body;

        if (!groupId) {
            return res.status(400).json({ error: 'Группа не выбрана' });
        }

        // Обновляем основную информацию студента
        const updateResult = await updateUser(studentId, { name, email, groupId, password });

        // Обновляем группу студента
        await updateStudentGroup(studentId, groupId);

        res.json({ message: 'Данные студента обновлены', result: updateResult });
    } catch (error) {
        console.error('Ошибка при обновлении данных студента:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});


app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});