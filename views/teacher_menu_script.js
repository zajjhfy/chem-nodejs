const toggleChatButton = document.getElementById('chat-button');
const chat_slider = document.getElementById('chat');

async function updateChatMessages() {
    try {
        const response = await fetch('/api/chat');
        if (!response.ok) throw new Error('Ошибка загрузки чата');
        
        const chatData = await response.json();
        const messagesContainer = document.getElementById('messages');
        messagesContainer.innerHTML = '';

        if (chatData.currentChat && Array.isArray(chatData.currentChat.messages)) {
            if (chatData.currentChat.messages.length === 0) {
                messagesContainer.textContent = 'Сообщений пока нет.';
                return;
            }

            chatData.currentChat.messages.forEach(msg => {
                const messageDiv = document.createElement('div');
                messageDiv.className = msg.senderId === chatData.currentChat.participants.sender.id ? 
                    'chat-message my-message' : 'chat-message other-message';
                
                const senderName = msg.senderId === chatData.currentChat.participants.sender.id ? 
                    'Вы' : msg.senderName || 'Учитель';
                
                messageDiv.innerHTML = `
                    <div class="message-header">
                        <strong>${senderName}</strong>
                        <span class="message-time">${new Date(msg.sentAt).toLocaleTimeString()}</span>
                    </div>
                    <div class="message-text">${msg.text}</div>
                `;
                messagesContainer.appendChild(messageDiv);
            });

            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        } else {
            messagesContainer.textContent = 'Ошибка загрузки сообщений';
        }
    } catch (error) {
        console.error('Ошибка загрузки сообщений:', error);
        document.getElementById('messages').textContent = 'Ошибка загрузки чата';
    }
}

function toggleChat() {
    chat_slider.classList.toggle('open');
    updateChatMessages();
}

function init() {
    toggleChatButton.addEventListener('click', toggleChat);


    document.getElementById('chat-form').addEventListener('submit', async function(e) {
        e.preventDefault();
    
        const messageInput = document.getElementById('message-text');
        const messageText = messageInput.value.trim();
    
        if (messageText === '') return;
    
        try {
            const response = await fetch('/api/chat/message', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message: messageText }),
                credentials: 'include'
            });
    
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Ошибка отправки');
            }
    
            messageInput.value = '';
            await updateChatMessages();
        } catch (error) {
            console.error('Ошибка отправки сообщения:', error);
            alert(error.message || 'Не удалось отправить сообщение');
        }
    }); 
}

document.addEventListener('DOMContentLoaded', function() {
    init();
});