
const http = require("http");
const WebSocket = require("ws");
const fs = require("fs");
const path = require("path");

// Store connected users
const clients = new Map();

// Files available to the browser
const publicFiles = {
    "/": "index.html",
    "/index.html": "index.html",
    "/style.css": "style.css",
    "/client.js": "client.js"
};

// MIME types
const contentTypes = {
    "index.html": "text/html",
    "style.css": "text/css",
    "client.js": "text/javascript"
};

// Create HTTP server
const server = http.createServer((req, res) => {
    const pathname = new URL(
        req.url,
        "http://localhost"
    ).pathname;

    const fileName = publicFiles[pathname];

    if (!fileName) {
        res.writeHead(404, {
            "Content-Type": "text/plain"
        });

        res.end("Page not found");
        return;
    }

    const filePath = path.join(
        __dirname,
        "public",
        fileName
    );

    fs.readFile(filePath, (error, content) => {
        if (error) {
            console.error("File error:", error.message);

            res.writeHead(500, {
                "Content-Type": "text/plain"
            });

            res.end("Internal server error");
            return;
        }

        res.writeHead(200, {
            "Content-Type": contentTypes[fileName]
        });

        res.end(content);
    });
});

// Create WebSocket server
const wss = new WebSocket.Server({
    server,
    maxPayload: 1024 * 1024
});

// Send data to one client
function sendMessage(socket, data) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(data));
    }
}

// Send data to all connected clients
function broadcast(data) {
    for (const socket of clients.keys()) {
        sendMessage(socket, data);
    }
}

// Update online users
function broadcastUserList() {
    broadcast({
        type: "user-list",
        users: Array.from(clients.values())
    });
}

// Handle new WebSocket connections
wss.on("connection", (socket) => {
    console.log("A client has connected.");

    // Welcome message
    sendMessage(socket, {
        type: "welcome",
        message: "Connected to the chat server. Please choose a username."
    });

    // Handle incoming messages
    socket.on("message", (data) => {
        let message;

        // Validate JSON
        try {
            message = JSON.parse(data.toString());
        } catch {
            sendMessage(socket, {
                type: "error",
                message: "Invalid JSON message."
            });
            return;
        }

        // Validate message structure
        if (
            !message ||
            typeof message !== "object" ||
            Array.isArray(message)
        ) {
            sendMessage(socket, {
                type: "error",
                message: "Invalid message format."
            });
            return;
        }

        // Handle username registration
        if (message.type === "join") {
            const username =
                typeof message.username === "string"
                    ? message.username.trim()
                    : "";

            if (username.length < 2 || username.length > 20) {
                sendMessage(socket, {
                    type: "error",
                    message: "Username must be between 2 and 20 characters."
                });
                return;
            }

            if (clients.has(socket)) {
                sendMessage(socket, {
                    type: "error",
                    message: "You are already registered."
                });
                return;
            }

            // Prevent duplicate usernames
            const usernameExists = Array.from(clients.values())
                .some(name =>
                    name.toLowerCase() === username.toLowerCase()
                );

            if (usernameExists) {
                sendMessage(socket, {
                    type: "error",
                    message: "Username is already taken. Try another."
                });
                return;
            }

            // Register user
            clients.set(socket, username);

            console.log(`${username} joined the chat.`);

            sendMessage(socket, {
                type: "joined",
                username,
                message: `Welcome, ${username}!`
            });

            broadcast({
                type: "system",
                message: `${username} has joined the chat.`
            });

            broadcastUserList();
            return;
        }

        // Require registration before chatting
        if (!clients.has(socket)) {
            sendMessage(socket, {
                type: "error",
                message: "Please register with a username first."
            });
            return;
        }

        // Handle chat messages
        if (message.type === "chat") {
            const text =
                typeof message.text === "string"
                    ? message.text.trim()
                    : "";

            if (!text) {
                sendMessage(socket, {
                    type: "error",
                    message: "Message cannot be empty."
                });
                return;
            }

            if (text.length > 500) {
                sendMessage(socket, {
                    type: "error",
                    message: "Message cannot exceed 500 characters."
                });
                return;
            }

            const username = clients.get(socket);

            // Broadcast chat message
            broadcast({
                type: "chat",
                username,
                text,
                timestamp: new Date().toISOString()
            });

            console.log(`${username}: ${text}`);
            return;
        }

        // Handle unsupported message types
        sendMessage(socket, {
            type: "error",
            message: "Unknown message type."
        });
    });

    // Handle disconnection
    socket.on("close", () => {
        const username = clients.get(socket);

        if (username) {
            clients.delete(socket);

            console.log(`${username} left the chat.`);

            broadcast({
                type: "system",
                message: `${username} has left the chat.`
            });

            broadcastUserList();
        } else {
            console.log("An unregistered client disconnected.");
        }
    });

    // Handle connection errors
    socket.on("error", (error) => {
        console.error("WebSocket error:", error.message);
    });
});

// Start the application
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log(`Chat server running on port ${PORT}`);
});
