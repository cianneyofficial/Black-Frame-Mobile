import express, { type Express } from "express";
import type { RequestHandler } from "express";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import pinoHttp from "pino-http";
import { createApiRouter } from "./routes";
import {
  createDefaultRepositories,
  type ApiRepositories,
} from "./routes/dependencies";
import { logger } from "./lib/logger";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";
import type { AdminAuthOptions } from "./middlewares/clerk-auth";

export function createApp(
  repositories: ApiRepositories = createDefaultRepositories(),
  options: {
    clerkSessionMiddleware?: RequestHandler;
    auth?: AdminAuthOptions;
  } = {},
): Express {
  const app: Express = express();

  app.set("trust proxy", 1);

  app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

  const sessionMiddleware =
    options.clerkSessionMiddleware ??
    clerkMiddleware((request) => ({
      publishableKey: publishableKeyFromHost(
        getClerkProxyHost(request) ?? "",
        process.env.CLERK_PUBLISHABLE_KEY,
      ),
    }));

  app.use((request, response, next) => {
    if (request.method === "GET" && request.path === "/api/healthz") {
      next();
      return;
    }
    sessionMiddleware(request, response, next);
  });

  app.use(
    pinoHttp({
      logger,
      serializers: {
        req(req) {
          return {
            id: req.id,
            method: req.method,
            url: req.url?.split("?")[0],
          };
        },
        res(res) {
          return {
            statusCode: res.statusCode,
          };
        },
      },
    }),
  );

  app.use("/api", createApiRouter(repositories, options.auth));

  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      next: express.NextFunction,
    ) => {
      if (response.headersSent) {
        next(error);
        return;
      }

      const code =
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        typeof error.code === "string"
          ? error.code
          : undefined;
      const type =
        typeof error === "object" &&
        error !== null &&
        "type" in error &&
        typeof error.type === "string"
          ? error.type
          : undefined;

      if (type === "entity.parse.failed") {
        response.status(400).json({ error: "Invalid JSON body" });
        return;
      }

      if (code === "23505" || code === "23503") {
        response.status(409).json({ error: "Resource conflict" });
        return;
      }

      logger.error({ err: error }, "Unhandled API error");
      response.status(500).json({ error: "Internal server error" });
    },
  );

  return app;
}

export default createApp();
