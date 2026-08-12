import express from "express";
const router = express.Router();
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
import authentication from "../middlewares/authentication";
import jwt from "jsonwebtoken";
require("dotenv").config();

const parseReactions = (raw: string) => {
  try {
    return JSON.parse(raw || "[]");
  } catch {
    return [];
  }
};

const formatMessage = (m: any) => ({
  ...m,
  reactions: parseReactions(m.reactions),
  message: m.deletedForAll ? "This message was deleted" : m.message,
  mediaUrl: m.deletedForAll ? null : m.mediaUrl,
});

router.post("/sendmessage", async (req, res) => {
  const { token, toid, message, replyToId, mediaUrl, mediaType, chatId } =
    req.body;
  let fromid: string;
  if (!token) {
    return res.status(401).json({ Status: false, error: "No Token Provided" });
  }
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "secret");
    fromid = (user as any).id;
  } catch (error) {
    return res.status(401).json({ Status: false, error: "Unauthorized" });
  }

  if (!message?.trim() && !mediaUrl) {
    return res.status(400).json({ Status: false, error: "Empty message" });
  }

  try {
    let chat =
      (chatId &&
        (await prisma.chat.findUnique({ where: { id: chatId } }))) ||
      null;

    if (!chat && toid) {
      chat = await prisma.chat.findFirst({
        where: {
          isGroup: false,
          OR: [
            { userID: fromid, touserID: toid },
            { userID: toid, touserID: fromid },
          ],
        },
      });
    }

    if (!chat && toid) {
      chat = await prisma.chat.create({
        data: { userID: fromid, touserID: toid, isGroup: false },
      });
      await prisma.chatMember.createMany({
        data: [
          { chatId: chat.id, userId: fromid, role: "member" },
          { chatId: chat.id, userId: toid, role: "member" },
        ],
      });
    }

    if (!chat) {
      return res.status(400).json({ Status: false, error: "Chat not found" });
    }

    await prisma.chat.update({
      where: { id: chat.id },
      data: { updatedAt: new Date() },
    });

    const saved = await prisma.messages.create({
      data: {
        ChatId: chat.id,
        fromUser: fromid,
        toUser: chat.isGroup ? null : toid || chat.touserID,
        message: message?.trim() || "",
        replyToId: replyToId || null,
        mediaUrl: mediaUrl || null,
        mediaType: mediaType || null,
        seen: false,
      },
    });

    const members = await prisma.chatMember.findMany({
      where: { chatId: chat.id },
      select: { userId: true },
    });

    return res.json({
      Status: true,
      chatId: chat.id,
      memberIds: members.map((m) => m.userId),
      savedMessage: formatMessage(saved),
    });
  } catch (error) {
    console.log(error);
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.get("/getmessages", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const chatId = req.query.chatId as string | undefined;
  try {
    let messages;
    if (chatId) {
      messages = await prisma.messages.findMany({
        where: { ChatId: chatId },
        orderBy: { createdAt: "asc" },
      });
    } else {
      const memberships = await prisma.chatMember.findMany({
        where: { userId: id },
        select: { chatId: true },
      });
      const memberChatIds = memberships.map((m) => m.chatId);
      const legacy = await prisma.chat.findMany({
        where: {
          OR: [{ userID: id }, { touserID: id }],
        },
        select: { id: true },
      });
      const chatIds = Array.from(
        new Set([...memberChatIds, ...legacy.map((c) => c.id)])
      );
      messages = await prisma.messages.findMany({
        where: {
          OR: [
            { ChatId: { in: chatIds } },
            { fromUser: id },
            { toUser: id },
          ],
        },
        orderBy: { createdAt: "asc" },
      });
    }
    return res.json({
      Status: true,
      messages: messages.map(formatMessage),
    });
  } catch (error) {
    console.log(error);
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.get("/conversations", authentication, async (req, res) => {
  const { id } = (req as any).user;
  try {
    const memberships = await prisma.chatMember.findMany({
      where: { userId: id },
      include: {
        chat: {
          include: {
            messages: { orderBy: { createdAt: "desc" }, take: 1 },
            members: true,
          },
        },
      },
    });

    // Also include legacy DMs without ChatMember rows
    const legacyChats = await prisma.chat.findMany({
      where: {
        isGroup: false,
        OR: [{ userID: id }, { touserID: id }],
        members: { none: {} },
      },
      include: {
        messages: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    });

    const list: any[] = [];

    for (const m of memberships) {
      const chat = m.chat;
      let peer = null;
      let title = chat.groupName || "Group";
      let profile = chat.groupIcon || "";
      if (!chat.isGroup) {
        const peerId = chat.userID === id ? chat.touserID : chat.userID;
        if (peerId) {
          peer = await prisma.user.findUnique({
            where: { id: peerId },
            select: {
              id: true,
              name: true,
              username: true,
              profile: true,
              about: true,
              lastSeen: true,
            },
          });
          title = peer?.name || "Chat";
          profile = peer?.profile || "";
        }
      } else {
        peer = {
          id: chat.id,
          name: title,
          username: "group",
          profile:
            profile ||
            "https://res.cloudinary.com/dri5u2nqb/image/upload/v1713511395/zrtp9p7eote4ixokmwjx.jpg",
          about: "Group",
          lastSeen: null,
        };
      }

      const unreadCount = await prisma.messages.count({
        where: {
          ChatId: chat.id,
          seen: false,
          NOT: { fromUser: id },
          deletedForAll: false,
        },
      });

      const last = chat.messages[0];
      list.push({
        chatId: chat.id,
        isGroup: chat.isGroup,
        updatedAt: chat.updatedAt,
        peer,
        pinned: m.pinned,
        muted: m.muted,
        archived: m.archived,
        lastMessage: last ? formatMessage(last) : null,
        unreadCount,
      });
    }

    for (const chat of legacyChats) {
      const peerId = chat.userID === id ? chat.touserID : chat.userID;
      if (!peerId) continue;
      const peer = await prisma.user.findUnique({
        where: { id: peerId },
        select: {
          id: true,
          name: true,
          username: true,
          profile: true,
          about: true,
          lastSeen: true,
        },
      });
      const unreadCount = await prisma.messages.count({
        where: {
          ChatId: chat.id,
          toUser: id,
          seen: false,
          deletedForAll: false,
        },
      });
      const last = chat.messages[0];
      list.push({
        chatId: chat.id,
        isGroup: false,
        updatedAt: chat.updatedAt,
        peer,
        pinned: false,
        muted: false,
        archived: false,
        lastMessage: last ? formatMessage(last) : null,
        unreadCount,
      });
    }

    list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return res.json({ Status: true, conversations: list.filter((c) => c.peer) });
  } catch (error) {
    console.log(error);
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/markread", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { chatId } = req.body;
  try {
    await prisma.messages.updateMany({
      where: {
        ChatId: chatId,
        seen: false,
        NOT: { fromUser: id },
      },
      data: { seen: true },
    });
    return res.json({ Status: true });
  } catch (error) {
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/react", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { messageId, emoji } = req.body;
  try {
    const msg = await prisma.messages.findUnique({ where: { id: messageId } });
    if (!msg) return res.status(404).json({ Status: false, error: "Not found" });
    let reactions = parseReactions(msg.reactions) as {
      userId: string;
      emoji: string;
    }[];
    const existing = reactions.find((r) => r.userId === id);
    if (existing?.emoji === emoji) {
      reactions = reactions.filter((r) => r.userId !== id);
    } else if (existing) {
      existing.emoji = emoji;
    } else {
      reactions.push({ userId: id, emoji });
    }
    const updated = await prisma.messages.update({
      where: { id: messageId },
      data: { reactions: JSON.stringify(reactions) },
    });
    return res.json({ Status: true, message: formatMessage(updated) });
  } catch (error) {
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/delete", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { messageId, forEveryone } = req.body;
  try {
    const msg = await prisma.messages.findUnique({ where: { id: messageId } });
    if (!msg || msg.fromUser !== id) {
      return res.status(403).json({ Status: false, error: "Not allowed" });
    }
    const updated = await prisma.messages.update({
      where: { id: messageId },
      data: forEveryone
        ? { deletedForAll: true, message: "", mediaUrl: null }
        : { deleted: true },
    });
    return res.json({ Status: true, message: formatMessage(updated) });
  } catch (error) {
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/star", authentication, async (req, res) => {
  const { messageId, starred } = req.body;
  try {
    const updated = await prisma.messages.update({
      where: { id: messageId },
      data: { starred: !!starred },
    });
    return res.json({ Status: true, message: formatMessage(updated) });
  } catch (error) {
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/chat-settings", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { chatId, pinned, muted, archived } = req.body;
  try {
    let member = await prisma.chatMember.findUnique({
      where: { chatId_userId: { chatId, userId: id } },
    });
    if (!member) {
      member = await prisma.chatMember.create({
        data: { chatId, userId: id },
      });
    }
    const updated = await prisma.chatMember.update({
      where: { id: member.id },
      data: {
        pinned: pinned ?? member.pinned,
        muted: muted ?? member.muted,
        archived: archived ?? member.archived,
      },
    });
    return res.json({ Status: true, settings: updated });
  } catch (error) {
    console.log(error);
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/creategroup", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { name, memberIds } = req.body as {
    name: string;
    memberIds: string[];
  };
  try {
    const uniqueMembers = Array.from(new Set([id, ...(memberIds || [])]));
    const chat = await prisma.chat.create({
      data: {
        isGroup: true,
        groupName: name || "New Group",
        userID: id,
        groupIcon:
          "https://res.cloudinary.com/dri5u2nqb/image/upload/v1713511395/zrtp9p7eote4ixokmwjx.jpg",
      },
    });
    await prisma.chatMember.createMany({
      data: uniqueMembers.map((uid) => ({
        chatId: chat.id,
        userId: uid,
        role: uid === id ? "admin" : "member",
      })),
    });
    return res.json({ Status: true, chat });
  } catch (error) {
    console.log(error);
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.get("/starred", authentication, async (req, res) => {
  const { id } = (req as any).user;
  try {
    const chats = await prisma.chatMember.findMany({
      where: { userId: id },
      select: { chatId: true },
    });
    const chatIds = chats.map((c) => c.chatId);
    const messages = await prisma.messages.findMany({
      where: { starred: true, ChatId: { in: chatIds } },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ Status: true, messages: messages.map(formatMessage) });
  } catch (error) {
    return res.json({ Status: false, error: "Internal Server Error" });
  }
});

module.exports = router;
