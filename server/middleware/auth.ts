import type { NextFunction, Request, Response } from "express";
import { users } from "../storage/localStore";

export interface ScopedRequest extends Request {
  storeId?: string;
}

export function resolveUserContext(req: ScopedRequest, _res: Response, next: NextFunction): void {
  if (req.path.startsWith("/auth") || req.path === "/health" || req.path === "/tts") {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  let token: string | null = null;

  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.substring(7);
  } else if (req.headers["x-user-id"]) {
    token = req.headers["x-user-id"] as string;
  } else if (req.query.userId) {
    token = req.query.userId as string;
  }

  const user =
    token && token !== "null" && token !== "undefined" && token !== "default-guest-user"
      ? users.find((u) => u.id === token)
      : null;

  if (user) {
    req.storeId = user.role === "family" && user.linkedSeniorId ? user.linkedSeniorId : user.id;
  } else {
    req.storeId = "default-guest-user";
  }

  next();
}

export function getUserId(req: ScopedRequest): string {
  return req.storeId || "default-guest-user";
}
