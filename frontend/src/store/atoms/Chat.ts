import { atom } from "recoil";

export type Reaction = { userId: string; emoji: string };

export type ChatMessage = {
  id: string;
  message: string;
  createdAt: string | Date;
  fromUser: string;
  toUser?: string | null;
  ChatId: string;
  seen?: boolean;
  deleted?: boolean;
  deletedForAll?: boolean;
  replyToId?: string | null;
  mediaUrl?: string | null;
  mediaType?: string | null;
  starred?: boolean;
  reactions?: Reaction[];
};

export type Conversation = {
  chatId: string;
  isGroup?: boolean;
  updatedAt: string | Date;
  peer: {
    id: string;
    name: string;
    username: string;
    profile: string;
    about?: string;
    lastSeen?: string | Date | null;
  };
  lastMessage: ChatMessage | null;
  unreadCount: number;
  pinned?: boolean;
  muted?: boolean;
  archived?: boolean;
};

export type ActiveChat = {
  id: string;
  name: string;
  username: string;
  profile: string;
  ChatId?: string;
  isGroup?: boolean;
  about?: string;
  lastSeen?: string | Date | null;
  memberIds?: string[];
} | null;

export const messagestate = atom<ChatMessage[]>({
  key: "message",
  default: [],
});

export const conversationsState = atom<Conversation[]>({
  key: "conversations",
  default: [],
});

export const ChatDetails = atom<ActiveChat>({
  key: "chatdetails",
  default: null,
});

export const onlineUsersState = atom<string[]>({
  key: "onlineUsers",
  default: [],
});

export const typingState = atom<Record<string, boolean>>({
  key: "typingState",
  default: {},
});

export const replyToState = atom<ChatMessage | null>({
  key: "replyTo",
  default: null,
});

export const sidebarTabState = atom<"chats" | "status" | "archived">({
  key: "sidebarTab",
  default: "chats",
});

export const chatstate = conversationsState;
