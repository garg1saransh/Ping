# Ping

**Realtime messaging with a fluorescent purple UI.**

Ping is a full-stack chat app inspired by modern messengers — DMs, groups, media, status updates, and live presence — wrapped in a polished dark + neon purple experience.

---

## Highlights

| Feature | Details |
|--------|---------|
| Realtime chat | WebSocket delivery, typing indicators, online presence |
| Conversations | 1:1 DMs + group chats |
| Rich messages | Text, images, files, voice notes, reply, react, star, delete |
| Status | 24-hour updates with view tracking |
| Inbox tools | Unread badges, pin / mute / archive, in-chat search |
| Profile | Name, about, last seen |
| UI | Fluorescent purple theme, glass panels, micro-animations |

---

## Tech stack

```text
Frontend     React 18 · TypeScript · Vite · Tailwind · Recoil
Backend      Express · Prisma · SQLite · JWT · Multer
Realtime     Node.js · ws
```

```text
frontend/     Vite React app (port 5173)
backend/      REST API + Prisma (port 3000)
WebSocket/    Realtime gateway (port 8081)
```

---

## Quick start

### Prerequisites

- **Node.js 18+**
- npm

### 1. Install

```bash
git clone https://github.com/garg1saransh/Ping.git
cd Ping
npm run install:all
```

### 2. Environment

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### 3. Database

```bash
cd backend
npx prisma migrate dev
cd ..
```

### 4. Run (3 terminals)

```bash
# Terminal 1 — API
npm run dev:api

# Terminal 2 — WebSocket
npm run dev:ws

# Terminal 3 — Web UI
npm run dev:web
```

Open **[http://localhost:5173](http://localhost:5173)**

---

## Demo accounts (local)

After registering two users (or creating them via the UI), open Ping in two browsers / profiles and chat in realtime.

Suggested test flow:

1. Create **Alice** and **Bob**
2. Click **New chat** → find the other user
3. Send text, images, and voice notes
4. Try **Status**, **New group**, pin / mute / archive

---

## Project structure

```text
Ping/
├── frontend/          # React client + Vite proxy to /api and /uploads
├── backend/           # Auth, chat, status, uploads APIs
│   ├── prisma/        # Schema + migrations (SQLite)
│   └── uploads/       # Local media storage
├── WebSocket/         # Realtime message + presence server
├── package.json       # Convenience scripts
└── README.md
```

---

## API overview

| Area | Routes |
|------|--------|
| Auth | `POST /api/auth/register` · `login` · `GET /getuser` · `searchusers` · `updateprofile` |
| Chat | `conversations` · `sendmessage` · `markread` · `react` · `delete` · `creategroup` |
| Status | `GET /api/status/feed` · `POST /create` · `view` |
| Upload | `POST /api/upload` |

WebSocket (`ws://localhost:8081`): `user` · `message` · `typing` · `read` · `reaction` · `delete`

---

## Screenshots

> Add your own captures under `docs/` and link them here.

| Home | Chat | Status |
|------|------|--------|
| _coming soon_ | _coming soon_ | _coming soon_ |

---

## Notes

- Frontend talks to the API through a **Vite proxy** (`/api` → `localhost:3000`)
- Auth uses **JWT** (Bearer token in `localStorage`)
- Media files are stored under `backend/uploads/`
- SQLite keeps local setup simple; swap `DATABASE_URL` for Postgres in production

---

## Roadmap

- [ ] Deployed demo (web + API + WS)
- [ ] Voice / video calls
- [ ] Docker Compose one-command start
- [ ] Automated tests
- [ ] End-to-end encryption

---

## License

MIT

---

<p align="center">
  <b>Ping</b> — send it. see it. live.
</p>
