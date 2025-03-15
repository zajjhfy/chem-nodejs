class Group {

    constructor(id, group_name, teacher, students) {
        this.id = id;
        this.group_name = group_name;
        this.teacher = teacher; 
        this.students = students; 
    }

    static fromJSON(jsonData) {
        return new Group(
            jsonData.group_id,
            jsonData.group_name,
            jsonData.teacher, 
            jsonData.students 
        );
    }

    toHTML() {
        const teacherHTML = `
            <div class="teacher">
                <h2 style="border-bottom: solid #000000;"><strong>Преподаватель</strong></h2>
                <li style="border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                    <p><strong>ID Преподавателя:</strong> ${this.teacher.id}</p>
                    <p><strong>Имя:</strong> ${this.teacher.name}</p>
                    <p><strong>Email:</strong> ${this.teacher.email}</p>
                    <p><strong>Статус:</strong> ${this.teacher.status}</p>
                </li>
            </div>
        `;

        const studentsHTML = this.students.map(student => `
            <div class="student">
                <li style="border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                    <p><strong>ID Студента:</strong> ${student.id}</p>
                    <p><strong>Имя:</strong> ${student.name}</p>
                    <p><strong>Email:</strong> ${student.email}</p>
                    <p><strong>Статус:</strong> ${student.status}</p>
                </li>
            </div>
        `).join('');

        return `
            <div class="group">
                <div class="info">
                    <h1 style="border-bottom: solid #000000; margin-bottom: 5px;"><strong>${this.group_name}</strong></h1>
                    <button class="toggle-btn">Развернуть</button>
                </div>
                <div class="extra-info">
                    ${teacherHTML}
                    <div class="students">
                        <h2 style="border-bottom: solid #000000;"><strong>Студенты:</strong></h2>
                        ${studentsHTML}
                    </div>
                </div>
            </div>
        `;
    }
}
module.exports = Group;