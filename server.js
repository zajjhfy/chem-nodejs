const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const compression = require('compression');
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

// Новый маршрут для получения списка пользователей
app.get('/users', checkSession, async (req, res) => {
    try {
        const users = await getUsers(); // Получаем пользователей с их группами
        res.json(users);
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке пользователей');
    }
});

// Получение групп преподавателя
app.get('/teacher/groups', checkSession, async (req, res) => {
    try {
        const user = req.session.user;
        if (user.role !== 'teacher') {
            return res.status(403).json({ error: 'Доступ запрещён' });
        }
        const groups = await getTeacherGroups(user.id);
        res.json(groups);
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке групп');
    }
});

// Активация пользователя (только для администраторов)
app.post('/api/users/activate/:id', checkSession, checkRole('admin'), async (req, res) => {
    try {
        const update = await activateUser(req.params.id);
        res.json(update);
    } catch (error) {
        handleError(res, error, 'Ошибка при обновлении статуса пользователя');
    }
});

// Удаление пользователя (только для администраторов)
app.post('/api/users/deleted/:id', checkSession, checkRole('admin'), async (req, res) => {
    try {
        const deleteUser = await deleteUserFromDB(req.params.id);
        res.json(deleteUser);
    } catch (error) {
        handleError(res, error, 'Ошибка при удалении пользователя');
    }
});

// Получение данных пользователя с группами для редактирования (только для администраторов)
app.get('/api/users/:id/edit', checkSession, checkRole('admin'), async (req, res) => {
    try {
        const userId = req.params.id;
        const { user: userData, groups } = await getUserDataWithGroups(userId);
        res.json({ user: userData, groups: groups });
    } catch (error) {
        handleError(res, error, 'Ошибка при получении данных пользователя');
    }
});

// Обновление данных преподавателя (только для администраторов)
app.put('/api/teachers/:id/edit', checkSession, checkRole('admin'), async (req, res) => {
    try {
        const teacherId = req.params.id;
        const { name, email, groupIds, password, role } = req.body;

        if (Array.isArray(groupIds) && groupIds.length > 0) {
            // Удаляем старые группы и добавляем новые
            await deleteTeacherGroups(teacherId);
            const promises = groupIds.map(groupId => addTeacherToGroup(teacherId, groupId));
            await Promise.all(promises);

            const updateResult = await updateUser(teacherId, { name, email, groupIds, password, role });
            res.json({ message: 'Данные преподавателя обновлены', result: updateResult });
        } else {
            res.status(400).json({ error: 'Группы не выбраны или переданы неверно' });
        }
    } catch (error) {
        handleError(res, error, 'Ошибка при обновлении данных преподавателя');
    }
});

// Обновление данных студента (только для администраторов)
app.put('/api/students/:id/edit', checkSession, checkRole('admin'), async (req, res) => {
    try {
        const studentId = req.params.id;
        const { name, email, groupId, password } = req.body;

        if (!groupId) {
            return res.status(400).json({ error: 'Группа не выбрана' });
        }

        // Обновляем данные студента
        const updateResult = await updateUser(studentId, { name, email, groupId, password });
        await updateStudentGroup(studentId, groupId);
        res.json({ message: 'Данные студента обновлены', result: updateResult });
    } catch (error) {
        handleError(res, error, 'Ошибка при обновлении данных студента');
    }
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});
