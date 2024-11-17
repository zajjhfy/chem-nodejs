const express = require('express');
const bodyParser = require('body-parser');
const { authenticateUser, getUsers } = require('./model/bd'); // Подключаем getUsers из bd.js
const app = express();
const PORT = 3000;

app.use(bodyParser.json());
app.use(express.static('views')); // Папка для статических файлов

// Маршрут для аутентификации
app.post('/login', async (req, res) => {
    const { login, password } = req.body;

    try {
        const user = await authenticateUser(login, password);

        if (user) {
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

// Новый маршрут для получения списка пользователей
app.get('/users', async (req, res) => {
    try {
        const users = await getUsers(); // Получаем пользователей с их группами
        res.json(users);
    } catch (error) {
        console.error('Ошибка при загрузке пользователей:', error);
        res.status(500).json({ error: 'Ошибка при загрузке пользователей' });
    }
});

app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});
