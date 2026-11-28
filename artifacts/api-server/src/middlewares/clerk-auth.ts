import { getAuth } from "@clerk/express";
import type { Request, RequestHandler } from "express";

export interface VerifiedClerkSession {
  isAuthenticated: boolean;
  userId: string | null;
}

export type ClerkSessionResolver = (request: Request) => VerifiedClerkSession;

export interface AdminAuthOptions {
  resolveSession?: ClerkSessionResolver;
  adminUserIds?: ReadonlySet<string>;
}

const CLERK_USER_ID_PATTERN = /^user_[A-Za-z0-9]+$/;
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function parseAdminClerkUserIds(
  value: string | undefined,
): ReadonlySet<string> {
  if (typeof value !== "string" || value.trim() === "") {
    return new Set();
  }

  const ids = value.split(",").map((id) => id.trim());
  if (
    ids.some((id) => !CLERK_USER_ID_PATTERN.test(id)) ||
    new Set(ids).size !== ids.length
  ) {
    return new Set();
  }

  return new Set(ids);
}

function resolveVerifiedClerkSession(request: Request): VerifiedClerkSession {
  const auth = getAuth(request, { acceptsToken: "session_token" });
  return {
    isAuthenticated: auth.isAuthenticated === true,
    userId: typeof auth.userId === "string" ? auth.userId : null,
  };
}

export function createAdminAuthMiddlewares(options: AdminAuthOptions = {}) {
  const resolveSession = options.resolveSession ?? resolveVerifiedClerkSession;
  const adminUserIds =
    options.adminUserIds ??
    parseAdminClerkUserIds(process.env.ADMIN_CLERK_USER_IDS);

  const requireAuthenticatedUser: RequestHandler = (
    request,
    response,
    next,
  ) => {
    let session: VerifiedClerkSession;
    try {
      session = resolveSession(request);
    } catch {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!session.isAuthenticated || !session.userId) {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }

    response.locals.clerkUserId = session.userId;
    next();
  };

  const requireAdmin: RequestHandler = (_request, response, next) => {
    const userId: unknown = response.locals.clerkUserId;
    if (typeof userId !== "string") {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }

    if (!adminUserIds.has(userId)) {
      response.status(403).json({ error: "Forbidden" });
      return;
    }

    next();
  };

  return { requireAuthenticatedUser, requireAdmin };
}

export const requireSameOriginForWrites: RequestHandler = (
  request,
  response,
  next,
) => {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) {
    next();
    return;
  }

  const originHeader = request.get("origin");
  const hostHeader = request.get("host");
  if (!originHeader || !hostHeader) {
    response.status(403).json({ error: "Forbidden" });
    return;
  }

  let origin: URL;
  try {
    origin = new URL(originHeader);
  } catch {
    response.status(403).json({ error: "Forbidden" });
    return;
  }

  const expectedOrigin = `${request.protocol}://${hostHeader}`;
  const fetchSite = request.get("sec-fetch-site");
  if (
    origin.origin !== expectedOrigin ||
    (fetchSite && fetchSite.toLowerCase() !== "same-origin")
  ) {
    response.status(403).json({ error: "Forbidden" });
    return;
  }

  next();
};
