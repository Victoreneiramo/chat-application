
const http = require("http");
const WebSocket = require("ws");
const fs = require("fs");
const path = require("path");

const clients = new Map();

// Files the server is allowed to serve
const publicFiles = {
    "/": "index.html",
    "/index.html": "index.html",
    "/style.css": "style.css",
    "/client.js": "client.js"
};

// HTTP server for the website
const server = http.createServer((req, res) => {
    const fileName = publicFiles[req.url];

    if (!fileName) {
        res.writeHead(404, {
            "Content-Type": "text/plain"
        });
        res.end("Page not found");
        return;
    }

    // FIXED: Removed the extra space after "public"
    const filePath = path.join(__dirname, "public", fileName);

    const contentTypes = {
        "index.html": "text/html",
        "style.css": "text/css",
        "client.js": "text/javascript"
    };

    fs.readFile(filePath, (error, content) => {
        if (error) {
            console.error("FILE ERROR:", error);

            // FIXED: Correct variable capitalization
            console.error("ATTEMPTED PATH:", filePath);

            res.writeHead(500, {
                "Content-Type": "text/plain"
            });

            res.end("Server error: " + error.message);
            return;
        }

        res.writeHead(200, {
            "Content-Type": contentTypes[fileName]
        });

        res.end(content);
    });
});

// WebSocket server
const wss = new WebSocket.Server({ server });

// Send a message to one client
function sendMessage(socket, data) {
    if (socket.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify(data));
    }
}

// Broadcast a message to all registered clients
function broadcast(data) {
    for (const socket of clients.keys()) {
        sendMessage(socket, data);
    }
}

// Broadcast the online users list
function broadcastUserList() {
    const usernames = Array.from(clients.values());

    broadcast({
        type: "user-list",
        users: usernames
    });
}

wss.on("connection", (socket) => {
    console.log("A client has connected.");

    sendMessage(socket, {
        type: "welcome",
        message: "Connected to the chat server. Please choose a username."
    });

    socket.on("message", (data) => {
        let message;

        // Parse JSON
        try {
            message = JSON.parse(data.toString());
        } catch (error) {
            sendMessage(socket, {
                type: "error",
                message: "Invalid JSON message."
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

            // Check duplicate username
            const usernameExists = Array.from(clients.values())
                .some(name => name.toLowerCase() === username.toLowerCase());

            if (usernameExists) {
                sendMessage(socket, {
                    type: "error",
                    message: "Username is already taken. Try another."
                });
                return;
            }

            // Prevent registering twice
            if (clients.has(socket)) {
                sendMessage(socket, {
                    type: "error",
                    message: "You are already registered."
                });
                return;
            }

            // Register user
            clients.set(socket, username);

            console.log(`${username} joined the chat.`);

            sendMessage(socket, {
                type: "joined",
                username: username,
                message: `Welcome, ${username}!`
            });

            broadcast({
                type: "system",
                message: `${username} has joined the chat.`
            });

            broadcastUserList();

            return;
        }

        // Ensure user is registered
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

            broadcast({
                type: "chat",
                username: username,
                text: text,
                timestamp: new Date().toISOString()
            });

            console.log(`${username}: ${text}`);

            return;
        }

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

    // Handle socket errors
    socket.on("error", (error) => {
        console.error("Socket error:", error.message);
    });
});

// Start server
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log(`Chat server is running on port ${PORT}`);
});
