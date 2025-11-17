import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import styled from "styled-components";
import { allUsersRoute, host } from "../utils/APIRoutes";
import ChatContainer from "../components/ChatContainer";
import Contacts from "../components/Contacts";
import Welcome from "../components/Welcome";
import IncomingCall from "../components/IncomingCall";

export default function Chat() {
  const navigate = useNavigate();
  const socket = useRef();

  const [contacts, setContacts] = useState([]);
  const [currentChat, setCurrentChat] = useState(undefined);
  const [currentUser, setCurrentUser] = useState(undefined);
  const [incomingCall, setIncomingCall] = useState(null);

  /** 🔹 Check login */
  useEffect(() => {
    const loadUser = async () => {
      const user = localStorage.getItem(process.env.REACT_APP_LOCALHOST_KEY);
      if (!user) return navigate("/login");
      setCurrentUser(JSON.parse(user));
    };
    loadUser();
  }, [navigate]);

  /** 🔹 Setup socket */
  useEffect(() => {
    if (currentUser) {
      socket.current = io(host);
      socket.current.emit("add-user", currentUser._id);
    }
  }, [currentUser]);

  /** 🔹 Fetch contacts */
  useEffect(() => {
    const fetchContacts = async () => {
      if (!currentUser) return;

      if (!currentUser.isAvatarImageSet) {
        navigate("/setAvatar");
        return;
      }

      const { data } = await axios.get(`${allUsersRoute}/${currentUser._id}`);
      setContacts(data);
    };
    fetchContacts();
  }, [currentUser, navigate]);

  /** 🔔 Incoming call listeners — FIXED */
  useEffect(() => {
  if (!socket.current) return;

  const handleIncomingCall = (data) => {
    console.log("📞 INCOMING CALL:", data.from);
    setIncomingCall(data.from);
  };

  const handleRejected = () => {
    alert("❌ Call rejected");
    setIncomingCall(null);
  };

  const handleAccepted = () => {
    alert("✔ Call accepted");
    setIncomingCall(null);
  };

  // Remove previous listeners (prevents duplicates)
  socket.current.off("incoming-call");
  socket.current.off("call-rejected");
  socket.current.off("call-accepted");

  // Add fresh listeners
  socket.current.on("incoming-call", handleIncomingCall);
  socket.current.on("call-rejected", handleRejected);
  socket.current.on("call-accepted", handleAccepted);

}, [currentUser]); // <── THIS IS THE IMPORTANT FIX


  /** 📞 Accept Call */
  const acceptCall = () => {
    socket.current.emit("call-accepted", {
      to: incomingCall._id ?? incomingCall,
    });
    setIncomingCall(null);
  };

  /** ❌ Reject Call */
  const rejectCall = () => {
    socket.current.emit("call-rejected", {
      to: incomingCall._id ?? incomingCall,
    });
    setIncomingCall(null);
  };

  const handleChatChange = (chat) => setCurrentChat(chat);

  return (
    <>
      {/* 📌 Incoming call popup */}
      {incomingCall && (
        <IncomingCall
          caller={incomingCall}
          onAccept={acceptCall}
          onReject={rejectCall}
        />
      )}

      <Container>
        <div className="inner">
          <Contacts contacts={contacts} changeChat={handleChatChange} />
          {currentChat ? (
            <ChatContainer currentChat={currentChat} socket={socket} />
          ) : (
            <Welcome />
          )}
        </div>
      </Container>
    </>
  );
}

const Container = styled.div`
  height: 100vh;
  width: 100vw;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: #131324;

  .inner {
    height: 85vh;
    width: 85vw;
    background-color: #00000076;
    display: grid;
    grid-template-columns: 25% 75%;
  }
`;
