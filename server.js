const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const compression = require('compression');
const DataBase  = require('./model/bd');
const User = require('./model/user');
const Group = require('./model/group');
const config = require('./config.json')
require('dotenv').config(); // Ключ сессии

const app = express();
const PORT = 3000;

const db = new DataBase(config.dbConfig, config.sshConfig);

function checkSession(req, res, next) {
    if (req.session.user) {
        return next(); 
    } else {
        return res.redirect('/index.html');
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
app.use(express.static('views')); 
app.use(compression()); 

// Защищенные маршруты
app.get('/admin_menu.html', checkSession, (req, res) => res.sendFile(__dirname + '/views/admin_menu.html'));
app.get('/teacher_menu.html', checkSession, (req, res) => res.sendFile(__dirname + '/views/teacher_menu.html'));
app.get('/student_menu.html', checkSession, (req, res) => res.sendFile(__dirname + '/views/student_menu.html'));

// Настройка сессий
app.use(session({
    secret: process.env.SESSION_SECRET || 'default-secret-key', // Секретный ключ для подписи сессий
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 3 * 60 * 60 * 1000, // Время жизни сессии (3 часа 47 минут)
        secure: false,  // true для HTTPS
        httpOnly: true  
    }
}));

app.post('/login', async (req, res) => {
    const { login, password } = req.body;
    try {
        const userData = await db.authenticateUser(login, password);
        if (userData) {
            const user = User.fromJSON(userData); 
            req.session.user = user; 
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

//-------------------------------------------------------------------------------

app.get('/groups', checkSession, async (req, res) => {
    try {
        const groupsData = await db.getDataGroups();
        const groups = groupsData.map(groupData => Group.fromJSON(groupData)); 
        res.status(200).json({ groups }); 
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке групп');
    }
});

app.post('/addGroup', async (req, res) => {
    const { group_name } = req.body; 

    if (!group_name) {
        return res.status(400).json({ error: 'Название группы обязательно' });
    }

    try {
        const group = await db.addGroup(group_name);

        res.status(200).json({
            message: `Группа "${group_name}" успешно создана`,
            groupId: group.insertId 
        });
    } catch (error) {
        console.error('Ошибка при создании группы:', error);
        res.status(500).json({ error: 'Ошибка при создании группы' });
    }
});

app.delete('/deleteGroup/:groupId', async (req, res) => {
    const { groupId } = req.params;
    try {
        const result = await db.deleteGroup(groupId);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Группа не найдена' });
        }

        res.status(200).json({
            message: `Группа с ID ${groupId} успешно удалена`
        });
    } catch (error) {
        console.error('Ошибка при удалении группы:', error);
        res.status(500).json({ error: 'Ошибка при удалении группы' });
    }
});

//--------------------------------------------------------------------------------

app.get('/users', checkSession, async (req, res) => {
    try {
        const usersData = await db.getDataUsers();
        const users = usersData.map(userData => User.fromJSON(userData));
        res.status(200).json({ users });
    } catch (error) {
        handleError(res, error, 'Ошибка при загрузке пользователей');
    }
});

app.delete('/deleteUser/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        const result = await db.deleteUser(userId);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        res.status(200).json({
            message: `Пользователь с ID ${userId} успешно удалён`
        });
    } catch (error) {
        console.error('Ошибка при удалении пользователя:', error);
        res.status(500).json({ error: 'Ошибка при удалении пользователя' });
    }
});


app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});



