import { useEffect, useMemo, useState } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import {
  ChatDetails,
  Conversation,
  conversationsState,
  onlineUsersState,
  sidebarTabState,
} from "../store/atoms/Chat";
import { userState } from "../store/atoms/User";
import {
  FiArchive,
  FiCheck,
  FiCheckCircle,
  FiMessageSquare,
  FiMoreVertical,
  FiPlus,
  FiSearch,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { formatChatTime } from "../utils/time";
import { apiFetch, clearToken } from "../utils/api";
import { useNavigate } from "react-router-dom";

type Props = { onSelectChat?: () => void };

const SideMsgBar = ({ onSelectChat }: Props) => {
  const conversations = useRecoilValue(conversationsState);
  const setConversations = useSetRecoilState(conversationsState);
  const user = useRecoilValue(userState);
  const setUser = useSetRecoilState(userState);
  const online = useRecoilValue(onlineUsersState);
  const [active, setActive] = useRecoilState(ChatDetails);
  const [tab, setTab] = useRecoilState(sidebarTabState);
  const [query, setQuery] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showGroup, setShowGroup] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [results, setResults] = useState<any[]>([]);
  const [statusFeed, setStatusFeed] = useState<any>({ mine: [], others: [] });
  const [statusText, setStatusText] = useState("");
  const [profileForm, setProfileForm] = useState({ name: "", about: "" });
  const navigate = useNavigate();

  useEffect(() => {
    if (!showNew && !showGroup) return;
    const t = setTimeout(async () => {
      const res = await apiFetch(
        `/api/auth/searchusers?q=${encodeURIComponent(searchQ)}`
      );
      const data = await res.json();
      if (data.Status) setResults(data.users || []);
    }, 200);
    return () => clearTimeout(t);
  }, [searchQ, showNew, showGroup]);

  useEffect(() => {
    if (tab !== "status") return;
    apiFetch("/api/status/feed")
      .then((r) => r.json())
      .then((d) => {
        if (d.Status) setStatusFeed(d);
      });
  }, [tab]);

  const filtered = useMemo(() => {
    const base =
      tab === "archived"
        ? conversations.filter((c) => c.archived)
        : conversations.filter((c) => !c.archived);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.peer.name.toLowerCase().includes(q) ||
        c.peer.username.toLowerCase().includes(q) ||
        c.lastMessage?.message?.toLowerCase().includes(q)
    );
  }, [conversations, query, tab]);

  const openConversation = (c: Conversation) => {
    setActive({
      id: c.peer.id,
      name: c.peer.name,
      username: c.peer.username,
      profile: c.peer.profile,
      ChatId: c.chatId,
      isGroup: c.isGroup,
      about: c.peer.about,
      lastSeen: c.peer.lastSeen,
    });
    onSelectChat?.();
  };

  const startChat = (person: any) => {
    const existing = conversations.find((c) => !c.isGroup && c.peer.id === person.id);
    setActive(
      existing
        ? {
            id: existing.peer.id,
            name: existing.peer.name,
            username: existing.peer.username,
            profile: existing.peer.profile,
            ChatId: existing.chatId,
            about: existing.peer.about,
            lastSeen: existing.peer.lastSeen,
          }
        : {
            id: person.id,
            name: person.name,
            username: person.username,
            profile: person.profile,
            about: person.about,
            lastSeen: person.lastSeen,
          }
    );
    setShowNew(false);
    setSearchQ("");
    onSelectChat?.();
  };

  const createGroup = async () => {
    if (!groupName.trim() || selectedMembers.length === 0) {
      alert("Enter group name and pick members");
      return;
    }
    const res = await apiFetch("/api/chat/creategroup", {
      method: "POST",
      body: JSON.stringify({ name: groupName, memberIds: selectedMembers }),
    });
    const data = await res.json();
    if (!data.Status) return alert(data.error || "Failed");
    const convRes = await apiFetch("/api/chat/conversations");
    const convData = await convRes.json();
    if (convData.Status) setConversations(convData.conversations || []);
    setActive({
      id: data.chat.id,
      name: data.chat.groupName,
      username: "group",
      profile: data.chat.groupIcon,
      ChatId: data.chat.id,
      isGroup: true,
      memberIds: [user.id, ...selectedMembers],
    });
    setShowGroup(false);
    setGroupName("");
    setSelectedMembers([]);
    onSelectChat?.();
  };

  const updateSettings = async (
    chatId: string,
    patch: { pinned?: boolean; muted?: boolean; archived?: boolean }
  ) => {
    await apiFetch("/api/chat/chat-settings", {
      method: "POST",
      body: JSON.stringify({ chatId, ...patch }),
    });
    setConversations((prev) =>
      prev.map((c) => (c.chatId === chatId ? { ...c, ...patch } : c))
    );
  };

  const postStatus = async () => {
    if (!statusText.trim()) return;
    await apiFetch("/api/status/create", {
      method: "POST",
      body: JSON.stringify({ text: statusText }),
    });
    setStatusText("");
    const d = await (await apiFetch("/api/status/feed")).json();
    if (d.Status) setStatusFeed(d);
  };

  const saveProfile = async () => {
    const res = await apiFetch("/api/auth/updateprofile", {
      method: "POST",
      body: JSON.stringify(profileForm),
    });
    const data = await res.json();
    if (data.Status) {
      setUser(data.user);
      setShowProfile(false);
    }
  };

  useEffect(() => {
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  return (
    <aside className="w-full md:w-[380px] max-w-full h-full bg-[var(--wa-panel)] flex flex-col border-r border-[var(--wa-border)] relative">
      <div className="h-[60px] px-4 bg-[var(--wa-panel-2)] flex items-center justify-between shrink-0">
        <button
          className="flex items-center gap-3"
          onClick={() => {
            setProfileForm({ name: user.name, about: user.about || "" });
            setShowProfile(true);
          }}
        >
          <img src={user.profile} alt="" className="h-10 w-10 rounded-full object-cover" />
          <div className="text-left">
            <p className="font-semibold text-sm">{user.name || "You"}</p>
            <p className="text-xs text-[var(--wa-muted)]">@{user.username}</p>
          </div>
        </button>
        <div className="flex items-center gap-3 text-[var(--wa-muted)] relative">
          <button title="Status" onClick={() => setTab("status")}>
            <span className="text-lg">◎</span>
          </button>
          <button title="New chat" onClick={() => setShowNew(true)}>
            <FiMessageSquare size={18} />
          </button>
          <button title="Menu" onClick={() => setShowMenu((v) => !v)}>
            <FiMoreVertical size={18} />
          </button>
          {showMenu && (
            <div className="absolute right-0 top-8 z-20 bg-[var(--wa-panel-2)] rounded-lg shadow-xl py-1 w-48 border border-[var(--wa-border)]">
              <button className="w-full text-left px-4 py-2 hover:bg-[#2d1b4e] text-sm" onClick={() => { setShowGroup(true); setShowMenu(false); }}>
                New group
              </button>
              <button className="w-full text-left px-4 py-2 hover:bg-[#2d1b4e] text-sm" onClick={() => { setTab("archived"); setShowMenu(false); }}>
                Archived
              </button>
              <button className="w-full text-left px-4 py-2 hover:bg-[#2d1b4e] text-sm" onClick={() => { setProfileForm({ name: user.name, about: user.about || "" }); setShowProfile(true); setShowMenu(false); }}>
                Profile
              </button>
              <button className="w-full text-left px-4 py-2 hover:bg-[#2d1b4e] text-sm text-red-400" onClick={() => { clearToken(); navigate("/login"); }}>
                Log out
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex border-b border-[var(--wa-border)] text-sm">
        {(["chats", "status", "archived"] as const).map((t) => (
          <button
            key={t}
            className={`tab-indicator flex-1 py-2.5 capitalize ${
              tab === t ? "active text-[var(--wa-green)]" : "text-[var(--wa-muted)]"
            }`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab !== "status" && (
        <div className="px-3 py-2">
          <div className="flex items-center gap-3 bg-[var(--wa-panel-2)] rounded-lg px-3 py-2">
            <FiSearch className="text-[var(--wa-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search or start a new chat"
              className="wa-input w-full text-sm"
            />
          </div>
        </div>
      )}

      {tab === "status" && (
        <div className="flex-1 overflow-y-auto no-scrollbar p-3 space-y-3">
          <div className="bg-[var(--wa-panel-2)] rounded-xl p-3">
            <p className="text-sm font-medium mb-2">My status</p>
            <div className="flex gap-2">
              <input
                className="wa-input flex-1 rounded-lg px-3 py-2 text-sm"
                placeholder="What's on your mind?"
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
              />
              <button className="bg-[var(--wa-green)] text-[var(--wa-on-accent)] px-3 rounded-lg font-semibold" onClick={postStatus}>
                <FiPlus />
              </button>
            </div>
            {statusFeed.mine?.map((s: any) => (
              <div key={s.id} className="mt-2 text-sm text-[var(--wa-muted)] border-l-2 border-[var(--wa-green)] pl-2">
                {s.text || "Media status"}
              </div>
            ))}
          </div>
          <p className="text-xs text-[var(--wa-muted)] uppercase tracking-wide">Recent updates</p>
          {statusFeed.others?.length === 0 && (
            <p className="text-sm text-[var(--wa-muted)]">No status updates yet</p>
          )}
          {statusFeed.others?.map((o: any) => (
            <button
              key={o.userId}
              className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-[var(--wa-panel-2)] text-left"
              onClick={async () => {
                for (const s of o.statuses) {
                  await apiFetch("/api/status/view", {
                    method: "POST",
                    body: JSON.stringify({ statusId: s.id }),
                  });
                }
                alert(`${o.user.name}: ${o.statuses.map((s: any) => s.text).join(" | ")}`);
              }}
            >
              <div className={`p-0.5 rounded-full ${o.viewedAll ? "bg-gray-500" : "bg-[var(--wa-green)]"}`}>
                <img src={o.user.profile} className="h-11 w-11 rounded-full object-cover border-2 border-[var(--wa-panel)]" alt="" />
              </div>
              <div>
                <p className="text-sm font-medium">{o.user.name}</p>
                <p className="text-xs text-[var(--wa-muted)]">{o.statuses.length} update(s)</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {tab !== "status" && (
        <div className="flex-1 overflow-y-auto no-scrollbar">
          {filtered.length === 0 && (
            <div className="px-6 py-10 text-center text-[var(--wa-muted)]">
              <FiArchive className="mx-auto mb-3" size={28} />
              <p className="text-sm">{tab === "archived" ? "No archived chats" : "No chats yet"}</p>
              {tab === "chats" && (
                <button className="mt-3 text-[var(--wa-green)] text-sm font-medium" onClick={() => setShowNew(true)}>
                  Start a new chat
                </button>
              )}
            </div>
          )}
          {filtered.map((c) => {
            const selected = active?.ChatId === c.chatId || active?.id === c.peer.id;
            const mine = c.lastMessage?.fromUser === user.id;
            return (
              <div
                key={c.chatId}
                className={`chat-row flex items-stretch ${selected ? "active" : "hover:bg-[#241540]"}`}
                style={{ animationDelay: `${Math.min(filtered.indexOf(c), 8) * 0.04}s` }}
              >
                <button
                  onClick={() => openConversation(c)}
                  className="flex-1 flex items-center gap-3 px-3 py-3 border-b border-[var(--wa-border)]/50 text-left anim-fade-up"
                >
                  <div className="relative shrink-0">
                    <img src={c.peer.profile} className="h-12 w-12 rounded-full object-cover ring-1 ring-[var(--wa-green)]/20" alt="" />
                    {!c.isGroup && online.includes(c.peer.id) && (
                      <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-[var(--wa-green)] border-2 border-[var(--wa-panel)] online-dot" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium truncate">
                        {c.pinned ? "📌 " : ""}
                        {c.peer.name}
                      </p>
                      <span className="text-[11px] text-[var(--wa-muted)] shrink-0">
                        {formatChatTime(c.lastMessage?.createdAt || c.updatedAt)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-[13px] text-[var(--wa-muted)] truncate flex items-center gap-1">
                        {c.muted && <span>🔇</span>}
                        {mine &&
                          (c.lastMessage?.seen ? (
                            <FiCheckCircle className="text-sky-400 shrink-0" size={14} />
                          ) : (
                            <FiCheck className="shrink-0" size={14} />
                          ))}
                        {c.lastMessage?.mediaType
                          ? `📎 ${c.lastMessage.mediaType}`
                          : c.lastMessage?.message || "No messages yet"}
                      </p>
                      {c.unreadCount > 0 && (
                        <span className="unread-badge shrink-0 min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--wa-green)] text-[11px] font-semibold text-[var(--wa-on-accent)] flex items-center justify-center shadow-[0_0_12px_rgba(232,121,249,0.55)]">
                          {c.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
                <div className="flex flex-col justify-center pr-2 gap-1">
                  <button
                    title="Pin"
                    className="text-xs text-[var(--wa-muted)]"
                    onClick={() => updateSettings(c.chatId, { pinned: !c.pinned })}
                  >
                    📌
                  </button>
                  <button
                    title="Mute"
                    className="text-xs text-[var(--wa-muted)]"
                    onClick={() => updateSettings(c.chatId, { muted: !c.muted })}
                  >
                    🔇
                  </button>
                  <button
                    title="Archive"
                    className="text-xs text-[var(--wa-muted)]"
                    onClick={() => updateSettings(c.chatId, { archived: !c.archived })}
                  >
                    📦
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(showNew || showGroup) && (
        <div className="absolute inset-0 z-30 modal-backdrop bg-black/55 flex items-end md:items-center justify-center" onClick={() => { setShowNew(false); setShowGroup(false); }}>
          <div className="glass-panel modal-sheet w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold">{showGroup ? "New group" : "New chat"}</h3>
              <button onClick={() => { setShowNew(false); setShowGroup(false); }}><FiX /></button>
            </div>
            {showGroup && (
              <input
                className="wa-input w-full rounded-lg px-3 py-2 mb-3 text-sm"
                placeholder="Group name"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            )}
            <div className="flex items-center gap-2 mb-2">
              <FiSearch className="text-[var(--wa-muted)]" />
              <input
                autoFocus
                className="wa-input w-full text-sm"
                placeholder="Search users"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
            </div>
            <div className="max-h-64 overflow-y-auto">
              {results.map((person) => {
                const selected = selectedMembers.includes(person.id);
                return (
                  <button
                    key={person.id}
                    className="w-full flex items-center gap-3 px-2 py-2 hover:bg-[#2d1b4e] rounded text-left"
                    onClick={() => {
                      if (showGroup) {
                        setSelectedMembers((prev) =>
                          selected ? prev.filter((id) => id !== person.id) : [...prev, person.id]
                        );
                      } else {
                        startChat(person);
                      }
                    }}
                  >
                    <img src={person.profile} className="h-10 w-10 rounded-full object-cover" alt="" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{person.name}</p>
                      <p className="text-xs text-[var(--wa-muted)]">@{person.username}</p>
                    </div>
                    {showGroup && selected && <FiUsers className="text-[var(--wa-green)]" />}
                  </button>
                );
              })}
            </div>
            {showGroup && (
              <button className="mt-3 w-full wa-accent-btn font-semibold py-2 rounded-lg" onClick={createGroup}>
                Create group ({selectedMembers.length})
              </button>
            )}
          </div>
        </div>
      )}

      {showProfile && (
        <div className="absolute inset-0 z-30 modal-backdrop bg-black/55 flex items-center justify-center" onClick={() => setShowProfile(false)}>
          <div className="glass-panel modal-sheet w-[90%] max-w-md rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold mb-4">Profile</h3>
            <img src={user.profile} className="h-20 w-20 rounded-full object-cover mx-auto mb-4 wa-glow-ring" alt="" />
            <label className="text-xs text-[var(--wa-muted)]">Name</label>
            <input className="wa-input w-full rounded-lg px-3 py-2 mb-3" value={profileForm.name} onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))} />
            <label className="text-xs text-[var(--wa-muted)]">About</label>
            <input className="wa-input w-full rounded-lg px-3 py-2 mb-4" value={profileForm.about} onChange={(e) => setProfileForm((p) => ({ ...p, about: e.target.value }))} />
            <button className="w-full wa-accent-btn font-semibold py-2 rounded-lg" onClick={saveProfile}>
              Save
            </button>
          </div>
        </div>
      )}
    </aside>
  );
};

export default SideMsgBar;
