const WebSocket = require("ws");
const readline = require("readline");

const username = process.argv[2];

if (!username) {
    console.log("Usage: node test-client.js <username>");
    process.exit(1);
}

const client = new WebSocket("ws://localhost:3000");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

client.on("open", () => {
    console.log("Connected to server.");

    client.send(JSON.stringify({
        type: "join",
        username: username
    }));

    console.log("Type a message and press Enter to send.");
});

client.on("message", (data) => {
    const message = JSON.parse(data.toString());

    switch (message.type) {
        case "welcome":
            console.log("[SERVER]", message.message);
            break;

        case "joined":
            console.log("[SERVER]", message.message);
            break;

        case "system":
            console.log("[SYSTEM]", message.message);
            break;

        case "user-list":
            console.log("[ONLINE]", message.users.join(", "));
            break;

        case "chat":
            console.log(
                `[${new Date(message.timestamp).toLocaleTimeString()}] ${message.username}: ${message.text}`
            );
            break;

        case "error":
            console.log("[ERROR]", message.message);
            break;

        default:
            console.log("Received:", message);
    }
});

rl.on("line", (input) => {
    if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
            type: "chat",
            text: input
        }));
    }
});

client.on("close", () => {
    console.log("Disconnected from server.");
    rl.close();
});

client.on("error", (error) => {
    console.log("Connection error:", error.message);
});