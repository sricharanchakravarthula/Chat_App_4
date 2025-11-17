const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");
const multer = require("multer");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const messageRoutes = require("./routes/messages");
const { Server } = require("socket.io"); // ✔ correct socket import

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// 🔥 Serve uploaded files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// 🔥 Multer local storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "./uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage });

// ⏳ Upload API for files
app.post("/api/messages/upload", upload.single("file"), (req, res) => {
  const fileUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;
  return res.json({
    fileUrl,
    fileType: req.file.mimetype,
  });
});

// MongoDB Connection
mongoose
  .connect(process.env.MONGO_URL, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("DB Connection Successful"))
  .catch((err) => console.error("MongoDB Connection Error:", err.message));

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

// Start server
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`🚀 Server started on port ${PORT}`);
});

/* ----------------------------------
          SOCKET.IO SERVER
---------------------------------- */
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:3000", "https://chatting-app-frontend-tan.vercel.app"],
    credentials: true,
  },
});

global.onlineUsers = new Map();

io.on("connection", (socket) => {
  console.log("⚡ New socket connection:", socket.id);

  socket.on("add-user", (userId) => {
    onlineUsers.set(userId, socket.id);
  });

  /* 📩 TEXT MESSAGE */
  socket.on("send-msg", (data) => {
    const sendUserSocket = onlineUsers.get(data.to);
    if (sendUserSocket) {
      socket.to(sendUserSocket).emit("msg-recieve", data.msg);
    }
  });

  /* 📁 FILE MESSAGE */
  socket.on("send-file", (data) => {
    const sendUserSocket = onlineUsers.get(data.to);
    if (sendUserSocket) {
      socket.to(sendUserSocket).emit("file-recieve", {
        fileUrl: data.fileUrl,
        fileType: data.fileType,
      });
    }
  });

  /* 📞 AUDIO CALL */
  /* 📞 AUDIO CALL */
socket.on("call-user", (data) => {
  const receiverId = typeof data.to === "string" ? data.to : data.to._id;
  const sendUserSocket = onlineUsers.get(receiverId);

  console.log("📞 Calling →", receiverId, "socket:", sendUserSocket);

  if (sendUserSocket) {
    socket.to(sendUserSocket).emit("incoming-call", { from: data.from });
  }
});


/* ✔ RECEIVER → CALLER (accepted) */
socket.on("call-accepted", (data) => {
  const callerId = typeof data.to === "string" ? data.to : data.to._id;
  const callerSocket = onlineUsers.get(callerId);
  if (callerSocket) socket.to(callerSocket).emit("call-accepted");
});

socket.on("call-rejected", (data) => {
  const callerId = typeof data.to === "string" ? data.to : data.to._id;
  const callerSocket = onlineUsers.get(callerId);
  if (callerSocket) socket.to(callerSocket).emit("call-rejected");
});


  socket.on("disconnect", () => {
    console.log("🔌 Socket disconnected:", socket.id);
  });
});
