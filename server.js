const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// Khởi tạo Database SQLite (Tự động tạo file chat.db)
const db = new sqlite3.Database('./chat.db', (err) => {
    if (err) console.error(err.message);
    console.log('Đã kết nối với Database SQLite.');
});

// Tạo bảng tin nhắn nếu chưa có
db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user TEXT,
    text TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// API Lấy toàn bộ tin nhắn (Chức năng: Tìm kiếm/Đọc)
app.get('/messages', (req, res) => {
    db.all("SELECT * FROM messages ORDER BY timestamp ASC", [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// API Xóa tin nhắn (Chức năng: Xóa)
app.delete('/messages/:id', (req, res) => {
    db.run("DELETE FROM messages WHERE id = ?", req.params.id, function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Đã xóa tin nhắn", changes: this.changes });
        io.emit('messageDeleted', req.params.id); // Báo cho Mobile app biết tin nhắn đã bị xóa
    });
});

// Xử lý Chat Realtime bằng Socket.io (Chức năng: Thêm)
io.on('connection', (socket) => {
    console.log('Một thiết bị vừa kết nối:', socket.id);

    socket.on('sendMessage', (data) => {
        const { user, text } = data;
        // Lưu vào Database
        db.run(`INSERT INTO messages (user, text) VALUES (?, ?)`, [user, text], function(err) {
            if (err) {
                return console.error(err.message);
            }
            const newMessage = { id: this.lastID, user, text };
            io.emit('receiveMessage', newMessage); // Phát tin nhắn tới tất cả mọi người
        });
    });

    socket.on('disconnect', () => console.log('Thiết bị đã ngắt kết nối'));
});

// Chạy Server
const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server đang chạy tại cổng ${PORT}`);
});