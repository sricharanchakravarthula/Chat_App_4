import React, { useState, useEffect, useRef } from "react";
import styled from "styled-components";
import ChatInput from "./ChatInput";
import Logout from "./Logout";
import { IoMdCall } from "react-icons/io";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
import {
  sendMessageRoute,
  recieveMessageRoute,
  sendFileRoute,
  deleteForMeRoute,
  deleteForEveryoneRoute,
} from "../utils/APIRoutes";

export default function ChatContainer({ currentChat, socket }) {
  const [messages, setMessages] = useState([]);
  const scrollRef = useRef();
  const [arrivalMessage, setArrivalMessage] = useState(null);
  const [menuMessageId, setMenuMessageId] = useState(null);

  useEffect(() => {
    const fetchMessages = async () => {
      const data = JSON.parse(localStorage.getItem(process.env.REACT_APP_LOCALHOST_KEY));
      const response = await axios.post(recieveMessageRoute, {
        from: data._id,
        to: currentChat._id,
      });
      setMessages(response.data);
    };
    fetchMessages();
  }, [currentChat]);

  /* 🚀 Call Button  (IMPORTANT FIX DONE HERE) */
  const startCall = () => {
    const data = JSON.parse(localStorage.getItem(process.env.REACT_APP_LOCALHOST_KEY));
    socket.current.emit("call-user", {
      from: data,
      to: currentChat._id,   // 🔥 FIXED → send only userId, not whole object
    });
    alert("Calling...");
  };

  /* 🚀 Send Text */
  const handleSendMsg = async (msg) => {
    const data = JSON.parse(localStorage.getItem(process.env.REACT_APP_LOCALHOST_KEY));

    const res = await axios.post(sendMessageRoute, {
      from: data._id,
      to: currentChat._id,
      message: msg,
      type: "text",
    });

    socket.current.emit("send-msg", {
      to: currentChat._id,
      from: data._id,
      msg,
    });

    setMessages((prev) => [
      ...prev,
      {
        _id: res.data.id,
        fromSelf: true,
        message: msg,
        type: "text",
        isDeleted: false,
      },
    ]);
  };

  /* 📎 Send File */
  const handleSendFile = async (file) => {
    const data = JSON.parse(localStorage.getItem(process.env.REACT_APP_LOCALHOST_KEY));

    const formData = new FormData();
    formData.append("from", data._id);
    formData.append("to", currentChat._id);
    formData.append("file", file);

    const response = await axios.post(sendFileRoute, formData);

    socket.current.emit("send-file", {
      to: currentChat._id,
      from: data._id,
      fileUrl: response.data.fileUrl,
      fileType: response.data.fileType,
    });

    setMessages((prev) => [
      ...prev,
      {
        _id: response.data.id,
        fromSelf: true,
        fileUrl: response.data.fileUrl,
        fileType: response.data.fileType,
        type: "file",
        isDeleted: false,
      },
    ]);
  };

  /* 🔔 Socket Listener */
  useEffect(() => {
    if (!socket.current) return;

    socket.current.on("msg-recieve", (msg) => {
      setArrivalMessage({
        fromSelf: false,
        message: msg,
        type: "text",
        isDeleted: false,
      });
    });

    socket.current.on("file-recieve", (data) => {
      setArrivalMessage({
        fromSelf: false,
        fileUrl: data.fileUrl,
        fileType: data.fileType,
        type: "file",
        isDeleted: false,
      });
    });
  }, [socket]);

  useEffect(() => {
    arrivalMessage && setMessages((prev) => [...prev, arrivalMessage]);
  }, [arrivalMessage]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  /* 🗑 Delete message events */
  const openMenu = (id) => setMenuMessageId(id);
  const closeMenu = () => setMenuMessageId(null);

  const deleteForMe = async (id) => {
    const data = JSON.parse(localStorage.getItem(process.env.REACT_APP_LOCALHOST_KEY));
    await axios.post(deleteForMeRoute, { messageId: id, userId: data._id });
    setMessages((prev) => prev.filter((msg) => msg._id !== id));
    closeMenu();
  };

  const deleteForEveryone = async (id) => {
    await axios.post(deleteForEveryoneRoute, { messageId: id });

    setMessages((prev) =>
      prev.map((msg) =>
        msg._id === id
          ? { ...msg, message: "This message was deleted", fileUrl: null, fileType: null, type: "text", isDeleted: true }
          : msg
      )
    );
    closeMenu();
  };

  return (
    <Container>
      <div className="chat-header">
        <div className="user-details">
          <div className="avatar">
            <img src={`data:image/svg+xml;base64,${currentChat.avatarImage}`} alt="" />
          </div>
          <div className="username">
            <h3>{currentChat.username}</h3>
          </div>
        </div>

        {/* CALL + LOGOUT */}
        <div className="actions">
          <div className="call-btn">
            <IoMdCall onClick={startCall} />
          </div>
          <Logout />
        </div>
      </div>

      <div className="chat-messages">
        {messages.map((message) => (
          <div ref={scrollRef} key={uuidv4()}>
            <div
              className={`message ${message.fromSelf ? "sended" : "recieved"}`}
              onContextMenu={(e) => {
                e.preventDefault();
                openMenu(message._id);
              }}
            >
              <div className="content">
                {message.isDeleted ? (
                  <p style={{ opacity: 0.55, fontStyle: "italic" }}>This message was deleted</p>
                ) : (
                  message.type === "text" && <p>{message.message}</p>
                )}

                {!message.isDeleted && message.type === "file" && (
                  <>
                    {message.fileType?.startsWith("image") && <img src={message.fileUrl} alt="file" />}
                    {message.fileType?.startsWith("video") && <video src={message.fileUrl} controls />}
                    {!message.fileType?.startsWith("image") &&
                      !message.fileType?.startsWith("video") && (
                        <a href={message.fileUrl} target="_blank" rel="noopener noreferrer">
                          📎 Download File
                        </a>
                      )}
                  </>
                )}
              </div>

              {menuMessageId === message._id && (
                <div className="menu">
                  <p onClick={() => deleteForMe(message._id)}>Delete for Me</p>
                  {message.fromSelf && !message.isDeleted && (
                    <p onClick={() => deleteForEveryone(message._id)}>Delete for Everyone</p>
                  )}
                  <p onClick={closeMenu}>Cancel</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <ChatInput handleSendMsg={handleSendMsg} handleSendFile={handleSendFile} />
    </Container>
  );
}

const Container = styled.div`
  display: grid;
  grid-template-rows: 10% 80% 10%;
  overflow: hidden;

  .chat-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 2rem;
    .avatar img {
      height: 3rem;
      border-radius: 50%;
    }
  }

  .actions {
    display: flex;
    align-items: center;
    gap: 1.2rem;
  }

  .call-btn svg {
    font-size: 1.9rem;
    color: #4caf50;
    cursor: pointer;
  }
  .call-btn svg:hover {
    color: #38e066;
  }

  .chat-messages {
    padding: 1rem 2rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    overflow-y: auto;
  }

  .message {
    position: relative;
    display: flex;
  }

  .sended .content {
    background-color: #4f04ff21;
    padding: 1rem;
    border-radius: 1rem;
    max-width: 55%;
  }

  .recieved .content {
    background-color: #9900ff20;
    padding: 1rem;
    border-radius: 1rem;
    max-width: 55%;
  }

  img,
  video {
    max-width: 220px;
    border-radius: 12px;
    margin-top: 0.4rem;
  }

  .menu {
    position: absolute;
    top: -10px;
    right: -160px;
    background: #2b2b4b;
    color: white;
    padding: 0.45rem;
    border-radius: 8px;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    font-size: 0.9rem;
    cursor: pointer;
    z-index: 20;
  }

  .menu p:hover {
    color: #ff5252;
  }
`;
