import express from "express";
import { Router, type IRouter } from "express";
import healthRouter from "./health";
import {
  createDefaultRepositories,
  type ApiRepositories,
} from "./dependencies";
import { createExchangeRatesRouter } from "./exchange-rates";
import { createMediaRouter } from "./media";
import { createPhonesRouter } from "./phones";
import { createSettingsRouter } from "./settings";
import {
  createAdminAuthMiddlewares,
  requireSameOriginForWrites,
} from "../middlewares/clerk-auth";
import type { AdminAuthOptions } from "../middlewares/clerk-auth";
import { createAdminAccessRouter } from "./admin-access";

export function createApiRouter(
  repositories: ApiRepositories = createDefaultRepositories(),
  authOptions: AdminAuthOptions = {},
): IRouter {
  const router: IRouter = Router({ strict: true });
  const { requireAuthenticatedUser, requireAdmin } =
    createAdminAuthMiddlewares(authOptions);

  router.head(
    "/healthz",
    requireAuthenticatedUser,
    requireAdmin,
    (_request, response) => {
      response.setHeader("Allow", "GET");
      response.status(405).end();
    },
  );
  router.use(healthRouter);
  router.use(
    requireAuthenticatedUser,
    requireAdmin,
    requireSameOriginForWrites,
    express.json(),
    express.urlencoded({ extended: true }),
  );
  router.use(createAdminAccessRouter());
  router.use(createPhonesRouter(repositories));
  router.use(createMediaRouter(repositories));
  router.use(createExchangeRatesRouter(repositories));
  router.use(createSettingsRouter(repositories));

  return router;
}
