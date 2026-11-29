import express from "express";
const router = express.Router();
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import authentication from "../middlewares/authentication";
require("dotenv").config();

const cookieOptions = {
  httpOnly: false,
  sameSite: "lax" as const,
  path: "/",
};

const publicUser = {
  name: true,
  email: true,
  username: true,
  id: true,
  profile: true,
  about: true,
  lastSeen: true,
} as const;

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ Status: false, error: "User not found" });
    }
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(400).json({ Status: false, error: "Invalid Password" });
    }
    await prisma.user.update({
      where: { id: user.id },
      data: { lastSeen: new Date() },
    });
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || "secret");
    res.cookie("token", token, cookieOptions);
    res.json({ Status: true, token });
  } catch (error) {
    console.log(error);
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/register", async (req, res) => {
  const { email, username, name, password } = req.body;
  const existingEmail = await prisma.user.findUnique({ where: { email } });
  const existingUsername = await prisma.user.findUnique({
    where: { username },
  });
  if (existingEmail) {
    return res.status(400).json({ Status: false, error: "User already exists" });
  }
  if (existingUsername) {
    return res
      .status(400)
      .json({ Status: false, error: "Username already Taken" });
  }
  const hashedpassword = await bcrypt.hash(password, 10);
  try {
    const newuser = await prisma.user.create({
      data: { email, password: hashedpassword, name, username },
    });
    const token = jwt.sign(
      { id: newuser.id },
      process.env.JWT_SECRET || "secret"
    );
    res.cookie("token", token, cookieOptions);
    res.json({ Status: true, token });
  } catch (error) {
    console.log(error);
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

router.get("/getuser", authentication, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: (req as any).user.id },
      select: publicUser,
    });
    res.json({ Status: true, user });
  } catch (error) {
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/getotheruser", authentication, async (req, res) => {
  const { userid } = req.body;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userid },
      select: {
        name: true,
        username: true,
        id: true,
        profile: true,
        about: true,
        lastSeen: true,
      },
    });
    res.json({ Status: true, user });
  } catch (error) {
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

router.get("/searchusers", authentication, async (req, res) => {
  const q = String(req.query.q || "").trim();
  const currentId = (req as any).user.id;
  try {
    const users = await prisma.user.findMany({
      where: {
        AND: [
          { id: { not: currentId } },
          q
            ? {
                OR: [
                  { username: { contains: q, mode: "insensitive" } },
                  { name: { contains: q, mode: "insensitive" } },
                  { email: { contains: q, mode: "insensitive" } },
                ],
              }
            : {},
        ],
      },
      select: {
        id: true,
        name: true,
        username: true,
        profile: true,
        about: true,
        lastSeen: true,
      },
      take: 20,
    });
    res.json({ Status: true, users });
  } catch (error) {
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/updateprofile", authentication, async (req, res) => {
  const { id } = (req as any).user;
  const { name, about, profile } = req.body;
  try {
    const user = await prisma.user.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(about !== undefined ? { about } : {}),
        ...(profile !== undefined ? { profile } : {}),
      },
      select: publicUser,
    });
    res.json({ Status: true, user });
  } catch (error) {
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

router.post("/lastseen", authentication, async (req, res) => {
  const { id } = (req as any).user;
  try {
    await prisma.user.update({
      where: { id },
      data: { lastSeen: new Date() },
    });
    res.json({ Status: true });
  } catch (error) {
    res.status(400).json({ Status: false, error: "Internal Server Error" });
  }
});

module.exports = router;
