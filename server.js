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

        if (user.length > 0) {
            res.json({ message: 'Вход успешен', userData: user[0] });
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
