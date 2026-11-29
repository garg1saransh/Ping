import { useEffect, useState } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../hooks/useSocket";
import { userState } from "../store/atoms/User";
import {
  ChatDetails,
  conversationsState,
  messagestate,
} from "../store/atoms/Chat";
import SideMsgBar from "../components/SideMsgBar";
import ChatScreen from "../components/ChatScreen";
import { apiFetch, getToken } from "../utils/api";

const Chat = () => {
  const [user, setuser] = useRecoilState(userState);
  const setmsg = useSetRecoilState(messagestate);
  const setConversations = useSetRecoilState(conversationsState);
  const active = useRecoilValue(ChatDetails);
  const navigate = useNavigate();
  const wsUrl = import.meta.env.VITE_WEBSOCKET_SERVER_URL ||
    `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}`;
  const { socket } = useSocket(wsUrl);
  const [mobileShowChat, setMobileShowChat] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      navigate("/login");
      return;
    }
    const load = async () => {
      try {
        const [userRes, msgRes, convRes] = await Promise.all([
          apiFetch("/api/auth/getuser"),
          apiFetch("/api/chat/getmessages"),
          apiFetch("/api/chat/conversations"),
        ]);
        const userData = await userRes.json();
        if (!userData.Status) return navigate("/login");
        setuser(userData.user);
        const msgData = await msgRes.json();
        if (msgData.Status) setmsg(msgData.messages || []);
        const convData = await convRes.json();
        if (convData.Status) setConversations(convData.conversations || []);
      } catch {
        navigate("/login");
      }
    };
    load();
    const heartbeat = setInterval(() => {
      apiFetch("/api/auth/lastseen", { method: "POST", body: "{}" }).catch(() => {});
    }, 60000);
    return () => clearInterval(heartbeat);
  }, [navigate, setuser, setmsg, setConversations]);

  useEffect(() => {
    if (active) setMobileShowChat(true);
  }, [active]);

  if (!user.id) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4 bg-[var(--wa-bg)] text-[var(--wa-muted)] anim-fade-in">
        <div className="loading-orb" />
        <p className="text-sm tracking-wide">Opening Ping…</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[var(--wa-bg)] p-0 md:p-5 anim-fade-in">
      <div className="h-full max-w-[1600px] mx-auto md:rounded-2xl overflow-hidden border border-[var(--wa-border)] flex premium-shell bg-[var(--wa-panel)] relative">
        <div
          className={`${
            mobileShowChat ? "hidden md:flex" : "flex"
          } w-full md:w-auto anim-slide-left`}
        >
          <SideMsgBar onSelectChat={() => setMobileShowChat(true)} />
        </div>
        <div
          className={`${
            mobileShowChat ? "flex" : "hidden md:flex"
          } flex-1 min-w-0 anim-fade-in`}
        >
          <ChatScreen Socket={socket} onBack={() => setMobileShowChat(false)} />
        </div>
      </div>
    </div>
  );
};

export default Chat;
