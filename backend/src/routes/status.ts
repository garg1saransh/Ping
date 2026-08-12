import express from "express";
const router = express.Router();
import { PrismaClient } from "@prisma/client";
import authentication from "../middlewares/authentication";

const prisma = new PrismaClient();

router.get("/feed", authentication, async (req, res) => {
  const { id } = (req as any).user;
  try {
    const now = new Date();
    const statuses = await prisma.status.findMany({
      where: { expiresAt: { gt: now } },
      include: {
        user: {
          select: { id: true, name: true, username: true, profile: true },
        },
        views: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const mine = statuses.filter((s) => s.userId === id);
    const othersMap = new Map<string, typeof statuses>();
    for (const s of statuses.filter((x) => x.userId !== id)) {
      const arr = othersMap.get(s.userId) || [];
      arr.push(s);
      othersMap.set(s.userId, arr);
    }

    res.json({
      Status: true,
      mine,
      others: Array.from(othersMap.entries()).map(([userId, items]) => ({
        userId,
        user: items[0].user,
        statuses: items,
        viewedAll: items.every((i) => i.views.some((v) => v.userId === id)),
      })),
    });
  } catch (error) {
    console.log(error);
    res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/create", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { text, mediaUrl } = req.body;
  try {
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const status = await prisma.status.create({
      data: {
        userId: id,
        text: text || "",
        mediaUrl: mediaUrl || null,
        expiresAt,
      },
    });
    res.json({ Status: true, status });
  } catch (error) {
    res.json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/view", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { statusId } = req.body;
  try {
    await prisma.statusView.upsert({
      where: { statusId_userId: { statusId, userId: id } },
      create: { statusId, userId: id },
      update: {},
    });
    res.json({ Status: true });
  } catch (error) {
    res.json({ Status: false, error: "Internal Server Error" });
  }
});

module.exports = router;
