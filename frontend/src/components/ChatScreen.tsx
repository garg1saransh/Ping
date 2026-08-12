import { useEffect, useMemo, useRef, useState } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import {
  ChatDetails,
  ChatMessage,
  conversationsState,
  messagestate,
  onlineUsersState,
  replyToState,
  typingState,
} from "../store/atoms/Chat";
import { userState } from "../store/atoms/User";
import { apiFetch, getToken } from "../utils/api";
import {
  FiArrowLeft,
  FiCheck,
  FiCheckCircle,
  FiImage,
  FiMic,
  FiMoreVertical,
  FiPaperclip,
  FiSearch,
  FiSend,
  FiSmile,
  FiX,
} from "react-icons/fi";
import {
  formatDayLabel,
  formatLastSeen,
  formatMessageTime,
  sameCalendarDay,
} from "../utils/time";

const EMOJIS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "🔥", "🎉"];

type Props = {
  Socket: WebSocket | null;
  onBack?: () => void;
};

const ChatScreen = ({ Socket, onBack }: Props) => {
  const [chatdetails, setChatDetails] = useRecoilState(ChatDetails);
  const [messages, setMessages] = useRecoilState(messagestate);
  const user = useRecoilValue(userState);
  const online = useRecoilValue(onlineUsersState);
  const typing = useRecoilValue(typingState);
  const [replyTo, setReplyTo] = useRecoilState(replyToState);
  const setConversations = useSetRecoilState(conversationsState);
  const [inputmsg, setinputmsg] = useState("");
  const [menuMsg, setMenuMsg] = useState<ChatMessage | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [recording, setRecording] = useState(false);
  const [uploading, setUploading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const typingTimeout = useRef<number | null>(null);

  const chatMessages = useMemo(() => {
    if (!chatdetails) return [];
    return messages
      .filter((item) => {
        if (item.deleted && item.fromUser === user.id) return false;
        if (chatdetails.ChatId) return item.ChatId === chatdetails.ChatId;
        return (
          (item.fromUser === user.id && item.toUser === chatdetails.id) ||
          (item.fromUser === chatdetails.id && item.toUser === user.id)
        );
      })
      .filter((item) =>
        chatSearch
          ? item.message.toLowerCase().includes(chatSearch.toLowerCase())
          : true
      )
      .sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
  }, [messages, chatdetails, user.id, chatSearch]);

  const messageMap = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    messages.forEach((m) => map.set(m.id, m));
    return map;
  }, [messages]);

  useEffect(() => {
    setinputmsg("");
    setReplyTo(null);
    setMenuMsg(null);
  }, [chatdetails?.id, setReplyTo]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length, typing[chatdetails?.id || ""]]);

  useEffect(() => {
    const markRead = async () => {
      if (!chatdetails?.ChatId || !Socket) return;
      await apiFetch("/api/chat/markread", {
        method: "POST",
        body: JSON.stringify({ chatId: chatdetails.ChatId }),
      });
      setConversations((prev) =>
        prev.map((c) =>
          c.chatId === chatdetails.ChatId ? { ...c, unreadCount: 0 } : c
        )
      );
      if (Socket.readyState === WebSocket.OPEN) {
        Socket.send(
          JSON.stringify({
            type: "read",
            Chatid: chatdetails.ChatId,
            fromid: user.id,
            toid: chatdetails.isGroup ? undefined : chatdetails.id,
            memberIds: chatdetails.memberIds || [],
          })
        );
      }
    };
    markRead();
  }, [
    chatdetails?.ChatId,
    chatMessages.length,
    Socket,
    user.id,
    setConversations,
    chatdetails?.id,
    chatdetails?.isGroup,
    chatdetails?.memberIds,
  ]);

  const emitTyping = (isTyping: boolean) => {
    if (!Socket || !chatdetails || Socket.readyState !== WebSocket.OPEN) return;
    Socket.send(
      JSON.stringify({
        type: "typing",
        fromid: user.id,
        toid: chatdetails.isGroup ? undefined : chatdetails.id,
        memberIds: chatdetails.memberIds || [],
        Chatid: chatdetails.ChatId || "",
        isTyping,
      })
    );
  };

  const sendPayload = (extra: Record<string, unknown> = {}) => {
    if (!chatdetails || !Socket || Socket.readyState !== WebSocket.OPEN) return;
    Socket.send(
      JSON.stringify({
        token: getToken(),
        type: "message",
        Chatid: chatdetails.ChatId || "",
        fromid: user.id,
        toid: chatdetails.isGroup ? undefined : chatdetails.id,
        memberIds: chatdetails.memberIds || [],
        replyToId: replyTo?.id,
        ...extra,
      })
    );
    setReplyTo(null);
    setShowEmoji(false);
  };

  const handleSendMessage = () => {
    const text = inputmsg.trim();
    if (!text) return;
    emitTyping(false);
    sendPayload({ message: text });
    setinputmsg("");
  };

  const uploadAndSend = async (file: File, caption = "") => {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
        body: form,
      });
      const data = await res.json();
      if (!data.Status) return alert(data.error || "Upload failed");
      sendPayload({
        message: caption,
        mediaUrl: data.mediaUrl,
        mediaType: data.mediaType,
      });
    } finally {
      setUploading(false);
    }
  };

  const toggleReaction = async (messageId: string, emoji: string) => {
    const res = await apiFetch("/api/chat/react", {
      method: "POST",
      body: JSON.stringify({ messageId, emoji }),
    });
    const data = await res.json();
    if (data.Status) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, ...data.message } : m))
      );
      Socket?.send(
        JSON.stringify({
          type: "reaction",
          message: data.message,
          ChatId: data.message.ChatId,
          toid: chatdetails?.id,
          memberIds: chatdetails?.memberIds || [],
        })
      );
    }
    setMenuMsg(null);
  };

  const deleteMessage = async (forEveryone: boolean) => {
    if (!menuMsg) return;
    const res = await apiFetch("/api/chat/delete", {
      method: "POST",
      body: JSON.stringify({ messageId: menuMsg.id, forEveryone }),
    });
    const data = await res.json();
    if (data.Status) {
      setMessages((prev) =>
        prev.map((m) => (m.id === menuMsg.id ? { ...m, ...data.message } : m))
      );
      Socket?.send(
        JSON.stringify({
          type: "delete",
          message: data.message,
          ChatId: data.message.ChatId,
          toid: chatdetails?.id,
          memberIds: chatdetails?.memberIds || [],
        })
      );
    }
    setMenuMsg(null);
  };

  const starMessage = async () => {
    if (!menuMsg) return;
    const res = await apiFetch("/api/chat/star", {
      method: "POST",
      body: JSON.stringify({ messageId: menuMsg.id, starred: !menuMsg.starred }),
    });
    const data = await res.json();
    if (data.Status) {
      setMessages((prev) =>
        prev.map((m) => (m.id === menuMsg.id ? { ...m, ...data.message } : m))
      );
    }
    setMenuMsg(null);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => chunks.current.push(e.data);
      rec.onstop = async () => {
        const blob = new Blob(chunks.current, { type: "audio/webm" });
        const file = new File([blob], `voice-${Date.now()}.webm`, {
          type: "audio/webm",
        });
        await uploadAndSend(file);
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorder.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      alert("Microphone permission needed for voice notes");
    }
  };

  const stopRecording = () => {
    mediaRecorder.current?.stop();
    setRecording(false);
  };

  if (!chatdetails) {
    return (
      <div className="hidden md:flex flex-1 chat-wallpaper items-center justify-center border-l border-[var(--wa-border)]">
        <div className="text-center max-w-md px-6 anim-fade-up">
          <div className="mx-auto mb-6 h-40 w-40 rounded-full glass-panel flex items-center justify-center text-5xl text-[var(--wa-green)] anim-float wa-glow-ring">
            ✆
          </div>
          <h2 className="text-3xl font-light mb-3 anim-fade-up anim-delay-1">Ping Web</h2>
          <p className="text-[var(--wa-muted)] text-sm anim-fade-up anim-delay-2">
            Send messages, photos, voice notes, react, reply, and create groups
            on Ping.
          </p>
        </div>
      </div>
    );
  }

  const isOnline = online.includes(chatdetails.id);
  const isTyping = !!typing[chatdetails.id];

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full border-l border-[var(--wa-border)] relative anim-fade-in">
      <header className="h-[60px] px-3 md:px-4 bg-[var(--wa-panel-2)]/90 backdrop-blur-md flex items-center justify-between shrink-0 border-b border-[var(--wa-border)]/60">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              className="md:hidden text-[var(--wa-muted)] p-1"
              onClick={() => {
                setChatDetails(null);
                onBack();
              }}
            >
              <FiArrowLeft size={22} />
            </button>
          )}
          <div className="relative">
            <img src={chatdetails.profile} alt="" className="h-10 w-10 rounded-full object-cover ring-2 ring-[var(--wa-green)]/30" />
            {!chatdetails.isGroup && isOnline && (
              <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[var(--wa-green)] border-2 border-[var(--wa-panel-2)] online-dot" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="font-medium truncate">{chatdetails.name}</h2>
            <p className="text-xs text-[var(--wa-muted)] truncate">
              {isTyping
                ? "typing…"
                : chatdetails.isGroup
                  ? "Group"
                  : isOnline
                    ? "online"
                    : formatLastSeen(chatdetails.lastSeen)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[var(--wa-muted)]">
          <button onClick={() => setShowSearch((v) => !v)}>
            <FiSearch size={18} />
          </button>
          <FiMoreVertical size={18} />
        </div>
      </header>

      {showSearch && (
        <div className="px-3 py-2 bg-[var(--wa-panel)] border-b border-[var(--wa-border)]">
          <input
            className="wa-input w-full rounded-lg px-3 py-2 text-sm"
            placeholder="Search in chat"
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
          />
        </div>
      )}

      <div className="flex-1 overflow-y-auto no-scrollbar chat-wallpaper px-3 md:px-10 py-3">
        {chatMessages.map((item, index) => {
          const mine = item.fromUser === user.id;
          const prev = chatMessages[index - 1];
          const showDay = !prev || !sameCalendarDay(prev.createdAt, item.createdAt);
          const replied = item.replyToId ? messageMap.get(item.replyToId) : null;
          return (
            <div key={item.id || `${item.message}-${index}`}>
              {showDay && (
                <div className="flex justify-center my-3">
                  <span className="text-[11px] bg-[var(--wa-panel-2)] text-[var(--wa-muted)] px-3 py-1 rounded-md">
                    {formatDayLabel(item.createdAt)}
                  </span>
                </div>
              )}
              <div
                className={`flex mb-1 ${mine ? "justify-end msg-out" : "justify-start msg-in"}`}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setMenuMsg(item);
                }}
                onDoubleClick={() => setMenuMsg(item)}
              >
                <div
                  className={`relative max-w-[85%] md:max-w-[65%] px-2.5 pt-1.5 pb-1 rounded-lg ${
                    mine
                      ? "bg-[var(--wa-green-dark)] rounded-tr-none bubble-mine"
                      : "bg-[var(--wa-panel-2)] rounded-tl-none bubble-theirs"
                  }`}
                >
                  {replied && (
                    <div className="mb-1 px-2 py-1 rounded bg-black/20 border-l-2 border-[var(--wa-green)] text-xs text-white/80">
                      {replied.message || replied.mediaType || "Message"}
                    </div>
                  )}
                  {item.mediaType === "image" && item.mediaUrl && (
                    <img
                      src={item.mediaUrl}
                      alt=""
                      className="rounded-md max-h-64 mb-1 object-cover"
                    />
                  )}
                  {item.mediaType === "audio" && item.mediaUrl && (
                    <audio controls src={item.mediaUrl} className="max-w-full my-1" />
                  )}
                  {item.mediaType === "video" && item.mediaUrl && (
                    <video controls src={item.mediaUrl} className="rounded-md max-h-64 mb-1" />
                  )}
                  {item.mediaType === "file" && item.mediaUrl && (
                    <a
                      href={item.mediaUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sky-300 underline text-sm"
                    >
                      Download file
                    </a>
                  )}
                  {item.message && (
                    <p
                      className={`text-[14.5px] whitespace-pre-wrap break-words pr-14 ${
                        item.deletedForAll ? "italic text-white/60" : ""
                      }`}
                    >
                      {item.message}
                    </p>
                  )}
                  {!!item.reactions?.length && (
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {Object.entries(
                        item.reactions.reduce(
                          (acc: Record<string, number>, r) => {
                            acc[r.emoji] = (acc[r.emoji] || 0) + 1;
                            return acc;
                          },
                          {}
                        )
                      ).map(([emoji, count]) => (
                        <button
                          key={emoji}
                          className="text-xs bg-black/30 rounded-full px-1.5"
                          onClick={() => toggleReaction(item.id, emoji)}
                        >
                          {emoji} {count}
                        </button>
                      ))}
                    </div>
                  )}
                  <span className="absolute bottom-1 right-2 flex items-center gap-1 text-[10px] text-white/60">
                    {item.starred && <span>⭐</span>}
                    {formatMessageTime(item.createdAt)}
                    {mine &&
                      (item.seen ? (
                        <FiCheckCircle className="text-sky-300" size={12} />
                      ) : (
                        <FiCheck size={12} />
                      ))}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        {isTyping && (
          <div className="flex justify-start mb-2 msg-in">
            <div className="bg-[var(--wa-panel-2)] rounded-lg px-3 py-2.5 bubble-theirs">
              <div className="typing-dots">
                <span />
                <span />
                <span />
              </div>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {menuMsg && (
        <div className="absolute inset-0 z-20 modal-backdrop bg-black/50 flex items-end md:items-center justify-center" onClick={() => setMenuMsg(null)}>
          <div
            className="glass-panel modal-sheet rounded-xl p-3 w-[90%] max-w-sm mb-20 md:mb-0"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex gap-2 mb-3 justify-center flex-wrap">
              {EMOJIS.map((e) => (
                <button key={e} className="text-2xl" onClick={() => toggleReaction(menuMsg.id, e)}>
                  {e}
                </button>
              ))}
            </div>
            <button className="w-full text-left px-3 py-2 hover:bg-[#2d1b4e] rounded" onClick={() => { setReplyTo(menuMsg); setMenuMsg(null); }}>
              Reply
            </button>
            <button className="w-full text-left px-3 py-2 hover:bg-[#2d1b4e] rounded" onClick={starMessage}>
              {menuMsg.starred ? "Unstar" : "Star"}
            </button>
            {menuMsg.fromUser === user.id && (
              <>
                <button className="w-full text-left px-3 py-2 hover:bg-[#2d1b4e] rounded" onClick={() => deleteMessage(false)}>
                  Delete for me
                </button>
                <button className="w-full text-left px-3 py-2 hover:bg-[#2d1b4e] rounded text-red-400" onClick={() => deleteMessage(true)}>
                  Delete for everyone
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {replyTo && (
        <div className="px-4 py-2 bg-[var(--wa-panel)] border-t border-[var(--wa-border)] flex items-center justify-between">
          <div className="border-l-2 border-[var(--wa-green)] pl-3 text-sm text-[var(--wa-muted)] truncate">
            Replying to: {replyTo.message || replyTo.mediaType}
          </div>
          <button onClick={() => setReplyTo(null)}>
            <FiX />
          </button>
        </div>
      )}

      <div className="px-3 py-2 bg-[var(--wa-panel)] flex items-center gap-2 shrink-0">
        <div className="relative">
          <button className="text-[var(--wa-muted)] p-2" onClick={() => setShowEmoji((v) => !v)}>
            <FiSmile size={22} />
          </button>
          {showEmoji && (
            <div className="absolute bottom-12 left-0 bg-[var(--wa-panel-2)] p-2 rounded-xl grid grid-cols-4 gap-2 shadow-xl z-10">
              {EMOJIS.map((e) => (
                <button key={e} className="text-xl" onClick={() => setinputmsg((v) => v + e)}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
        <button className="text-[var(--wa-muted)] p-2" onClick={() => fileRef.current?.click()}>
          <FiPaperclip size={20} />
        </button>
        <button className="text-[var(--wa-muted)] p-2" onClick={() => fileRef.current?.click()}>
          <FiImage size={20} />
        </button>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) uploadAndSend(f);
            e.target.value = "";
          }}
        />
        <input
          type="text"
          value={inputmsg}
          placeholder={uploading ? "Uploading…" : "Type a message"}
          className="wa-input flex-1 rounded-lg px-4 py-2.5 text-[15px]"
          disabled={uploading}
          onChange={(e) => {
            setinputmsg(e.target.value);
            emitTyping(true);
            if (typingTimeout.current) window.clearTimeout(typingTimeout.current);
            typingTimeout.current = window.setTimeout(() => emitTyping(false), 1200);
          }}
          onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
        />
        {inputmsg.trim() ? (
          <button
            onClick={handleSendMessage}
            className="wa-accent-btn rounded-full p-2.5"
          >
            <FiSend size={18} />
          </button>
        ) : (
          <button
            onClick={recording ? stopRecording : startRecording}
            className={`rounded-full p-2.5 ${recording ? "bg-red-500 text-white" : "wa-accent-btn"}`}
          >
            <FiMic size={18} />
          </button>
        )}
      </div>
    </div>
  );
};

export default ChatScreen;
