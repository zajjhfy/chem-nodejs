class Chapter {
    constructor(id, name, orderNumber, type, maxScore, studentScore = null, description = '') {
        this.id = id;
        this.name = name;
        this.orderNumber = orderNumber;
        this.type = type;
        this.maxScore = maxScore;
        this.studentScore = studentScore;
        this.description = description;
    }

    addLesson(lesson) {
        this.lessons.push(lesson);
    }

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

class Lesson {
    constructor(id, name, orderNumber, type, maxScore, studentScore = null) {
        this.id = id;
        this.name = name;
        this.orderNumber = orderNumber;
        this.type = type;
        this.maxScore = maxScore;
        this.studentScore = studentScore;
    }

    toHTML() {
        const scoreDisplay = this.maxScore ? 
            (this.studentScore !== null ? 
                `<span class="score">Оценка: ${this.studentScore}/${this.maxScore}</span>` : 
                `<span class="no-score">Нет оценки</span>`) : 
            '';
        
        return `
            <div class="lesson ${this.type}">
                <h3>Урок ${this.orderNumber}: ${this.name}</h3>
                <p>Тип: ${this.type}</p>
                ${scoreDisplay}
            </div>
        `;
    }
}

module.exports = { Chapter, Lesson };