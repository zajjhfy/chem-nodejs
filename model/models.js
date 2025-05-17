/**
 * Класс для работы с главами курса
 * @class Chapter
 * @author Артём Зубарев
 * @version 1.0.0
 */
class Chapter {
    /**
     * Создает экземпляр Chapter
     * @param {number} id - ID главы
     * @param {string} name - Название
     * @param {number} orderNumber - Порядковый номер
     * @param {string} type - Тип главы
     * @param {number|null} [studentScore=null] - Оценка студента
     * @param {string} [description=''] - Описание
     */
    constructor(id, name, orderNumber, type, maxScore, studentScore = null, description = '') {
        this.id = id;
        this.name = name;
        this.orderNumber = orderNumber;
        this.type = type;
        this.maxScore = maxScore;
        this.studentScore = studentScore;
        this.description = description;
    }

    /**
     * Добавляет урок в главу
     * @param {Lesson} lesson - Урок для добавления
     */
    addLesson(lesson) {
        this.lessons.push(lesson);
    }

    /**
     * Генерирует HTML представление главы
     * @param {number} studentId - ID студента
     * @returns {string} HTML строка
     */
    toHTML(studentId) {
        const lessonsHTML = this.lessons.map(lesson => lesson.toHTML(studentId)).join('');
        return `
            <div class="chapter">
                <h2>Глава ${this.orderNumber}: ${this.name}</h2>
                <div class="lessons">${lessonsHTML}</div>
            </div>
        `;
    }
}

/**
 * Класс для работы с уроками курса
 * @class Lesson
 * @author Артём Зубарев
 * @version 1.0.0
 */
class Lesson {
    /**
     * Создает экземпляр Lesson
     * @param {number} id - ID урока
     * @param {string} name - Название
     * @param {number} orderNumber - Порядковый номер
     * @param {string} type - Тип урока
     * @param {number|null} [studentScore=null] - Оценка студента
     */
    constructor(id, name, orderNumber, type, studentScore = null) {
        this.id = id;
        this.name = name;
        this.orderNumber = orderNumber;
        this.type = type;
        this.studentScore = studentScore;
    }
}

module.exports = { Chapter, Lesson };