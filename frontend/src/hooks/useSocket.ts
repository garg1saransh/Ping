import { useEffect, useRef, useState } from "react";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { userState } from "../store/atoms/User";
import {
  ChatDetails,
  ChatMessage,
  conversationsState,
  messagestate,
  onlineUsersState,
  typingState,
} from "../store/atoms/Chat";
import { getToken } from "../utils/api";

const BASE = import.meta.env.VITE_BACKEND_URL || "";

const refreshConversations = async (setConversations: (v: any) => void) => {
  try {
    const token = getToken();
    const res = await fetch(`${BASE}/api/chat/conversations`, {
      credentials: "include",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    const data = await res.json();
    if (data.Status) setConversations(data.conversations || []);
  } catch (e) {
    console.log(e);
  }
};

export const useSocket = (url: string) => {
  const user = useRecoilValue(userState);
  const activeChat = useRecoilValue(ChatDetails);
  const setMsg = useSetRecoilState(messagestate);
  const setConversations = useSetRecoilState(conversationsState);
  const setChatDetails = useSetRecoilState(ChatDetails);
  const setOnline = useSetRecoilState(onlineUsersState);
  const setTyping = useSetRecoilState(typingState);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const activeRef = useRef(activeChat);

  useEffect(() => {
    activeRef.current = activeChat;
  }, [activeChat]);

  useEffect(() => {
    if (!user.id) return;
    const ws = new WebSocket(url);
    setSocket(ws);

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: "user", id: user.id }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "presence" && Array.isArray(data.online)) {
        setOnline(data.online);
        return;
      }

      if (data.type === "typing") {
        setTyping((prev) => ({ ...prev, [data.fromid]: !!data.isTyping }));
        if (data.isTyping) {
          window.setTimeout(() => {
            setTyping((prev) => ({ ...prev, [data.fromid]: false }));
          }, 3000);
        }
        return;
      }

      if (data.type === "read") {
        setMsg((prev) =>
          prev.map((m) =>
            m.ChatId === data.ChatId && m.fromUser === user.id
              ? { ...m, seen: true }
              : m
          )
        );
        return;
      }

      if (data.type === "reaction" || data.type === "delete" || data.type === "message_update") {
        if (data.message) {
          setMsg((prev) =>
            prev.map((m) => (m.id === data.message.id ? { ...m, ...data.message } : m))
          );
        }
        return;
      }

      if (data.type === "message" || data.ChatId) {
        const incoming: ChatMessage = {
          id: data.id,
          message: data.message,
          createdAt: data.createdAt || new Date().toISOString(),
          fromUser: data.fromUser,
          toUser: data.toUser,
          ChatId: data.ChatId,
          seen: !!data.seen,
          deleted: data.deleted,
          deletedForAll: data.deletedForAll,
          replyToId: data.replyToId,
          mediaUrl: data.mediaUrl,
          mediaType: data.mediaType,
          starred: data.starred,
          reactions: data.reactions || [],
        };

        setMsg((prev) => {
          if (incoming.id && prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });

        const viewingThis =
          !!activeRef.current &&
          (activeRef.current.ChatId === incoming.ChatId ||
            activeRef.current.id === incoming.fromUser ||
            activeRef.current.id === incoming.toUser);

        setConversations((prev) => {
          const existingIdx = prev.findIndex((c) => c.chatId === incoming.ChatId);
          if (existingIdx === -1) {
            void refreshConversations(setConversations);
            return prev;
          }
          const existing = prev[existingIdx];
          const updated = {
            ...existing,
            chatId: incoming.ChatId,
            updatedAt: incoming.createdAt,
            lastMessage: incoming,
            unreadCount:
              incoming.fromUser !== user.id && !viewingThis
                ? existing.unreadCount + 1
                : viewingThis
                  ? 0
                  : existing.unreadCount,
          };
          return [updated, ...prev.filter((_, i) => i !== existingIdx)];
        });

        setChatDetails((current) => {
          if (!current) return current;
          if (
            (current.ChatId === incoming.ChatId ||
              current.id === incoming.fromUser ||
              current.id === incoming.toUser) &&
            !current.ChatId
          ) {
            return { ...current, ChatId: incoming.ChatId };
          }
          return current;
        });

        if (Notification.permission === "granted" && incoming.fromUser !== user.id && !viewingThis) {
          new Notification("Ping", {
            body: incoming.mediaType ? `Sent a ${incoming.mediaType}` : incoming.message,
          });
        }
      }
    };

    return () => {
      ws.close();
      setSocket(null);
    };
  }, [url, user.id, setMsg, setConversations, setChatDetails, setOnline, setTyping]);

  return { socket };
};
