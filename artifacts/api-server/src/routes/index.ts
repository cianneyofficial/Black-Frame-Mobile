import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { createDefaultRepositories, type ApiRepositories } from "./dependencies";
import { createExchangeRatesRouter } from "./exchange-rates";
import { createMediaRouter } from "./media";
import { createPhonesRouter } from "./phones";
import { createSettingsRouter } from "./settings";

export function createApiRouter(
  repositories: ApiRepositories = createDefaultRepositories(),
): IRouter {
  const router: IRouter = Router();

  router.use(healthRouter);
  router.use(createPhonesRouter(repositories));
  router.use(createMediaRouter(repositories));
  router.use(createExchangeRatesRouter(repositories));
  router.use(createSettingsRouter(repositories));

  return router;
}
