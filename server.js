// server.js
const express = require('express');
const bodyParser = require('body-parser');
const { authenticateUser } = require('./model/bd');
const app = express();
const PORT = 3000;

app.use(bodyParser.json());
app.use(express.static('views'));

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
                redirectUrl = '/main.html';
            } else if (user.role === 'student') {
                redirectUrl = '/main.html';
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


app.listen(PORT, () => {
    console.log(`Сервер запущен на http://localhost:${PORT}`);
});
