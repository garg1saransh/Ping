import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
require("dotenv").config();

const getToken = (req: Request) => {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) {
    return auth.slice(7);
  }
  return req.cookies?.token as string | undefined;
};

const authentication = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = getToken(req);
  if (!token) {
    return res.status(401).json({ Status: false, error: "No Token Provided" });
  }
  try {
    const user = jwt.verify(token, process.env.JWT_SECRET || "secret");
    (req as any).user = user;
    next();
  } catch (error) {
    console.log(error);
    return res.status(401).json({ Status: false, error: "Unauthorized" });
  }
};

export default authentication;
