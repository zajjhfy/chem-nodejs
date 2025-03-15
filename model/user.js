class User {

    constructor(id, name, email, role, status, groups = []) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.role = role;
        this.status = status;
        this.groups = groups;
    }


    toHTML() {
        const groupsHtml = this.groups.length
            ? `<p><strong>Группы:</strong> ${this.groups.join(', ')}</p>`
            : '';
    
        return `
            <div class="user">
                <div class="info">
                    <h1 style="border-bottom: solid #000000;"><strong>${this.name}</strong></h1>
                    <button class="toggle-btn">Развернуть</button>
                    <p style="size:14px;"><strong>${this.role}</strong></p>
                </div>
                <div class="extra-info">
                    <li style="border-left: solid #000000; padding-left: 7px; list-style-type: none;">
                        <p><strong>ID пользователя:</strong> ${this.id}</p>
                        <p><strong>Статус:</strong> ${this.status}</p>
                        <p><strong>Email:</strong> ${this.email}</p>
                        ${groupsHtml}
                    </li>
                </div>
            </div>
        `;
    }

    static fromJSON(jsonData) {
        return new User(
            jsonData.id,
            jsonData.name,
            jsonData.email,
            jsonData.role,
            jsonData.status,
            jsonData.groups
        );
    }
}

module.exports = User;

