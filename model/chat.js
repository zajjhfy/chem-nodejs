const DataBase = require('./bd.js');
const config = require('./config.json');
/**
 * @file chat.js
 * @class Chat
 * @description Класс для работы с чатом между студентами и преподавателями
 * @author Артём Зубарев
 * @version 1.0.0
 */
class Chat {
    /**
     * Создает экземпляр Chat
     * @param {number} userId - ID пользователя
     */
    constructor(userId) {
        this._userId = userId; // ID пользователя
        this._userRole = null; // 'student' или 'teacher'
        this._activeChatId = null; // ID активного чата
        this._availableChats = []; // Все доступные чаты пользователя
        this._currentChat = { // Данные текущего чата
            messages: [],
            participants: {
                sender: {
                    id: userId,
                    role: null,
                    dbId: null
                },
                answerer: {
                    id: null,
                    role: null,
                    dbId: null
                }
            }
        };
        this.db = new DataBase(config.dbConfig, config.sshConfig);
    }

    // Геттеры
    get userId() { return this._userId; }
    get userRole() { return this._userRole; }
    get activeChatId() { return this._activeChatId; }
    get availableChats() { return this._availableChats; }
    get currentChat() { return this._currentChat; }

    /**
     * Инициализирует чат (загружает данные пользователя и доступные чаты)
     * @returns {Promise<void>}
     */
    async init() {
        await this._getUserRole();
        
        await this._loadAvailableChats();
        
        if (this._availableChats.length > 0) {
            await this.loadChat(this._availableChats[0].chatId);
        }
    }

    async _getUserRole() {
        const accountInfo = await this.db.getAccountInfo(this._userId);
        this._userRole = accountInfo[0].role.toLowerCase();
        this._currentChat.participants.sender.role = this._userRole;
    }

    async _loadAvailableChats() {
        if (this._userRole === 'student') {
            const chat = await this.db.getStudentChat(this._userId);
            if (chat) {
                this._availableChats = [{
                    chatId: chat.id,
                    participantId: chat.teacher_id,
                    participantName: chat.teacher_name
                }];
            }
        } else if (this._userRole === 'teacher') {
            const chats = await this.db.getTeacherChats(this._userId);
            this._availableChats = chats.map(chat => ({
                chatId: chat.id,
                participantId: chat.student_user_id, 
                participantName: chat.student_name,
                groupId: chat.group_id 
            }));
            
            this._groupedChats = chats.reduce((groups, chat) => {
                const groupId = chat.group_id || 'default';
                if (!groups[groupId]) {
                    groups[groupId] = {
                        groupId,
                        groupName: chat.group_name || 'Без группы',
                        chats: []
                    };
                }
                groups[groupId].chats.push(chat);
                return groups;
            }, {});
        }
    }

    /**
     * Загружает указанный чат
     * @param {number} chatId - ID чата
     * @returns {Promise<void>}
     */
    async loadChat(chatId) {
        const chatData = await this.db.getChatData(chatId);
        
        if (!chatData) return;
        
        this._activeChatId = chatId;
        
        // Определяем участников чата
        if (this._userRole === 'student') {
            this._currentChat.participants.answerer = {
                id: chatData.teacher_id,
                role: 'teacher',
                dbId: chatData.teacher_id
            };
        } else {
            this._currentChat.participants.answerer = {
                id: chatData.student_id,
                role: 'student',
                dbId: chatData.student_db_id
            };
        }
        
        // Загружаем сообщения
        this._currentChat.messages = await this.db.getMessages(chatId);
    }

    /**
     * Отправляет сообщение в текущий чат
     * @param {string} messageText - Текст сообщения
     * @returns {Promise<void>}
     */
    async sendMessage(messageText) {
        if (!this._activeChatId) {
            throw new Error('Чат не выбран');
        }
        
        await this.db.saveMessage(this._activeChatId, this._userId, messageText);
        
        // Обновляем сообщения
        this._currentChat.messages = await this.db.getMessages(this._activeChatId);
    }

    /**
     * Преобразует данные чата в JSON
     * @returns {Object} Данные чата
     */
    toJSON() {
        return {
            userRole: this._userRole,
            activeChatId: this._activeChatId,
            availableChats: this._availableChats,
            currentChat: {
                participants: this._currentChat.participants,
                messages: this._currentChat.messages.map(msg => ({
                    id: msg.id,
                    text: msg.message,
                    senderId: msg.sender_id,
                    sentAt: msg.sent_at,
                    senderName: msg.sender_name,
                    senderRole: msg.sender_role
                }))
            }
        };
    }
}

module.exports = Chat;