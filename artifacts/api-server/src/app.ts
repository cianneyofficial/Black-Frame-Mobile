import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { createApiRouter } from "./routes";
import { createDefaultRepositories, type ApiRepositories } from "./routes/dependencies";
import { logger } from "./lib/logger";

export function createApp(
  repositories: ApiRepositories = createDefaultRepositories(),
): Express {
  const app: Express = express();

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
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  app.use("/api", createApiRouter(repositories));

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
