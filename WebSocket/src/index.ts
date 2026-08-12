import express from "express";
import WebSocket from "ws";
import axios from "axios";

const app = express();
const PORT = 8081;

const httpserver = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

const wss = new WebSocket.Server({ server: httpserver });
const clients = new Map<string, WebSocket>();

const send = (ws: WebSocket, data: unknown) => {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
};

const broadcastPresence = () => {
  const online = Array.from(clients.keys());
  for (const ws of clients.values()) {
    send(ws, { type: "presence", online });
  }
};

const deliver = (userIds: string[], payload: any) => {
  for (const uid of Array.from(new Set(userIds.filter(Boolean)))) {
    const sock = clients.get(uid);
    if (sock) send(sock, payload);
  }
};

wss.on("connection", (ws) => {
  let connectedUserId: string | null = null;

  ws.on("message", async (raw) => {
    try {
      const data = JSON.parse(raw.toString());
      switch (data.type) {
        case "user": {
          connectedUserId = data.id;
          clients.set(data.id, ws);
          send(ws, { type: "connected" });
          broadcastPresence();
          break;
        }
        case "typing": {
          if (data.toid) {
            deliver([data.toid], {
              type: "typing",
              fromid: data.fromid,
              ChatId: data.Chatid,
              isTyping: !!data.isTyping,
            });
          } else if (Array.isArray(data.memberIds)) {
            deliver(
              data.memberIds.filter((id: string) => id !== data.fromid),
              {
                type: "typing",
                fromid: data.fromid,
                ChatId: data.Chatid,
                isTyping: !!data.isTyping,
              }
            );
          }
          break;
        }
        case "read": {
          deliver(
            [data.toid, ...(data.memberIds || [])].filter(
              (id: string) => id && id !== data.fromid
            ),
            { type: "read", ChatId: data.Chatid, fromid: data.fromid }
          );
          break;
        }
        case "reaction":
        case "delete":
        case "message_update": {
          deliver(
            [data.toid, data.fromUser, ...(data.memberIds || [])].filter(Boolean),
            data
          );
          break;
        }
        case "message": {
          const result = (
            await axios.post("http://localhost:3000/api/chat/sendmessage", {
              token: data.token,
              toid: data.toid,
              message: data.message,
              replyToId: data.replyToId,
              mediaUrl: data.mediaUrl,
              mediaType: data.mediaType,
              chatId: data.Chatid || data.chatId,
            })
          ).data;

          if (!result?.Status) {
            send(ws, { type: "error", error: result?.error || "Send failed" });
            break;
          }

          const payload = {
            type: "message",
            ...result.savedMessage,
            ChatId: result.chatId,
          };

          const targets = [
            data.fromid,
            data.toid,
            ...(result.memberIds || []),
            ...(data.memberIds || []),
          ];
          deliver(targets, payload);
          break;
        }
      }
    } catch (error) {
      console.log(error);
    }
  });

  ws.on("close", () => {
    if (connectedUserId && clients.get(connectedUserId) === ws) {
      clients.delete(connectedUserId);
      broadcastPresence();
    }
  });
});
