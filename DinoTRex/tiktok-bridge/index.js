const { WebcastPushConnection } = require('tiktok-live-connector');
const WebSocket = require('ws');

// 🔧 CONFIGURATION
const tiktokUsername = "peter.njoroge252"; // User update required
const WS_PORT = 8080;

// WebSocket server logic
const wss = new WebSocket.Server({ port: WS_PORT });

let androidClient = null;

console.log(`🚀 TikTok Bridge Starting on Port ${WS_PORT}...`);

wss.on('connection', ws => {
    console.log("📱 Android connected");
    androidClient = ws;

    // Heartbeat to keep connection alive
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('close', () => {
        androidClient = null;
        console.log("📱 Android disconnected");
    });

    ws.on('error', (err) => {
        console.error("⚠️ Android WebSocket Error:", err);
    });
});

// Ping interval to detect broken connections
const interval = setInterval(() => {
    wss.clients.forEach(ws => {
        if (ws.isAlive === false) return ws.terminate();
        ws.isAlive = false;
        ws.ping();
    });
}, 30000);

wss.on('close', () => clearInterval(interval));

function sendToAndroid(message) {
    if (androidClient && androidClient.readyState === WebSocket.OPEN) {
        try {
            androidClient.send(message);
            console.log(`📤 Sent to Android: ${message}`);
        } catch (e) {
            console.error(`❌ Send failed: ${e.message}`);
        }
    } else {
        console.log(`⚠️ Android not ready, dropped: ${message}`);
    }
}

// TikTok Live Connection
const tiktok = new WebcastPushConnection(tiktokUsername);

function connectTikTok() {
    tiktok.connect()
        .then(state => {
            console.log(`🎥 Connected to TikTok Live (Room ID: ${state.roomId})`);
        })
        .catch(err => {
            console.error("❌ TikTok connection failed. Retrying in 5s...", err);
            setTimeout(connectTikTok, 5000);
        });
}

connectTikTok();

// 🎁 GIFT HANDLER
tiktok.on('gift', data => {
    // Deduplicate: Only handle repeating gifts at the end (streak)
    // OR handle non-repeating gifts immediately.
    // data.giftType === 1 is Combo. repeatEnd is true when combo finishes.
    if (data.giftType === 1 && !data.repeatEnd) {
        // Option: Ignore intermediate combo steps to avoid spamming "restart" 50 times
        return;
    }

    const giftName = data.giftName.toLowerCase().trim();
    const user = data.nickname;

    console.log(`🎁 Gift received from ${user}: "${giftName}"`);

    // 🌹 ROSA -> RESTART
    if (giftName === "rosa") {
        console.log("✅ COMMAND: RESTART");
        sendToAndroid("restart");
    }
    // 🌹 ROSE -> WRONG ROSE (Punishment)
    else if (giftName === "rose") {
        console.log("❌ COMMAND: WRONG ROSE (Punishment)");
        sendToAndroid("wrong_rose");
    }
    // 🫰 FINGER HEART -> SPEED BOOST
    else if (giftName === "finger heart") {
        console.log("⚡ COMMAND: SPEED BOOST");
        sendToAndroid("speedboost");
    }
});

// 💬 CHAT HANDLER (Testing Backdoor)
tiktok.on('chat', data => {
    const msg = data.comment.toLowerCase().trim();
    if (msg === "!test restart") sendToAndroid("restart");
    if (msg === "!test wrong") sendToAndroid("wrong_rose");
    if (msg === "!test speed") sendToAndroid("speedboost");
});
