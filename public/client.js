
const loginScreen = document.getElementById("login-screen");
const chatScreen = document.getElementById("chat-screen");

const loginForm = document.getElementById("login-form");
const usernameInput = document.getElementById("username");
const loginError = document.getElementById("login-error");
const connectionStatus = document.getElementById("connection-status");
const joinButton = document.getElementById("join-button");

const messagesContainer = document.getElementById("messages-container");
const messageForm = document.getElementById("message-form");
const messageInput = document.getElementById("message-input");
const sendButton = document.getElementById("send-button");

const usersList = document.getElementById("users-list");
const userCount = document.getElementById("user-count");
const currentUsername = document.getElementById("current-username");
const currentAvatar = document.getElementById("current-avatar");
const chatStatus = document.getElementById("chat-status");
const characterCount = document.getElementById("character-count");

let socket;
let username = "";
let joined = false;

// Connect to the server
function connectToServer() {
    const protocol = window.location.protocol === "https:"
        ? "wss:"
        : "ws:";

    socket = new WebSocket(`${protocol}//${window.location.host}`);

    joinButton.disabled = true;

    socket.onopen = () => {
        connectionStatus.textContent = "Connected";
        joinButton.disabled = false;
    };

    socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        handleMessage(message);
    };

    socket.onclose = () => {
        connectionStatus.textContent = "Disconnected";
        chatStatus.textContent = "Disconnected";

        joinButton.disabled = true;
        sendButton.disabled = true;

        if (joined) {
            addSystemMessage("Connection to server was lost.");
        }
    };

    socket.onerror = () => {
        connectionStatus.textContent = "Connection error";
    };
}

// Handle server messages
function handleMessage(message) {
    switch (message.type) {

        case "welcome":
            connectionStatus.textContent = message.message;
            break;

        case "joined":
            joined = true;

            loginError.textContent = "";

            loginScreen.classList.add("hidden");
            chatScreen.classList.remove("hidden");

            currentUsername.textContent = message.username;

            currentAvatar.textContent =
                message.username.charAt(0).toUpperCase();

            currentAvatar.className =
                "current-user-avatar avatar-color-0";

            chatStatus.textContent = "Connected";

            addSystemMessage(message.message);

            messageInput.focus();
            break;

        case "user-list":
            updateUsersList(message.users);
            break;

        case "system":
            addSystemMessage(message.message);
            break;

        case "chat":
            displayChatMessage(message);
            break;

        case "error":
            loginError.textContent = message.message;

            // Allow the user to try another username
            if (!joined && socket.readyState === WebSocket.OPEN) {
                joinButton.disabled = false;
                usernameInput.focus();
            } else if (joined) {
                addSystemMessage(message.message);
            }
            break;
    }
}

// Join the chat
loginForm.addEventListener("submit", (event) => {
    event.preventDefault();

    username = usernameInput.value.trim();
    loginError.textContent = "";

    if (username.length < 2 || username.length > 20) {
        loginError.textContent =
            "Username must be between 2 and 20 characters.";

        return;
    }

    if (socket.readyState !== WebSocket.OPEN) {
        loginError.textContent =
            "Not connected to the server. Please wait.";

        return;
    }

    joinButton.disabled = true;

    socket.send(JSON.stringify({
        type: "join",
        username: username
    }));
});

// Update online users
function updateUsersList(users) {
    usersList.innerHTML = "";
    userCount.textContent = users.length;

    users.forEach((user, index) => {
        const li = document.createElement("li");

        const avatar = document.createElement("div");
        avatar.className = `user-avatar avatar-color-${index % 4}`;

        avatar.textContent = user.charAt(0).toUpperCase();

        const name = document.createElement("span");
        name.textContent = user;

        li.appendChild(avatar);
        li.appendChild(name);

        usersList.appendChild(li);
    });
}

// System messages
function addSystemMessage(text) {
    const element = document.createElement("div");

    element.className = "system-message";
    element.textContent = text;

    messagesContainer.appendChild(element);

    scrollToBottom();
}

// Display chat messages
function displayChatMessage(message) {
    const isOwnMessage = message.username === username;

    const wrapper = document.createElement("div");

    wrapper.className = isOwnMessage
        ? "message own"
        : "message other";

    const meta = document.createElement("div");
    meta.className = "message-meta";

    const sender = document.createElement("span");

    sender.textContent = isOwnMessage
        ? "You"
        : message.username;

    const time = document.createElement("span");

    time.textContent = new Date(message.timestamp)
        .toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit"
        });

    meta.appendChild(sender);
    meta.appendChild(time);

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";
    bubble.textContent = message.text;

    wrapper.appendChild(meta);
    wrapper.appendChild(bubble);

    messagesContainer.appendChild(wrapper);

    scrollToBottom();
}

// Send a message
messageForm.addEventListener("submit", (event) => {
    event.preventDefault();

    const text = messageInput.value.trim();

    if (!text) {
        return;
    }

    if (socket.readyState !== WebSocket.OPEN) {
        addSystemMessage("You are not connected to the server.");
        return;
    }

    socket.send(JSON.stringify({
        type: "chat",
        text: text
    }));

    messageInput.value = "";
    characterCount.textContent = "0 / 500";
    messageInput.focus();
});

// Character count
messageInput.addEventListener("input", () => {
    characterCount.textContent =
        `${messageInput.value.length} / 500`;
});

// Scroll to latest message
function scrollToBottom() {
    messagesContainer.scrollTop =
        messagesContainer.scrollHeight;
}

// Connect when page loads
connectToServer();
