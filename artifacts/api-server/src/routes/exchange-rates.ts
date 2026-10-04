import { Router, type IRouter } from "express";
import {
  GetCurrentExchangeRateResponse,
  PutCurrentExchangeRateBody,
  PutCurrentExchangeRateResponse,
} from "@workspace/api-zod";
import type { ApiRepositories } from "./dependencies";
import {
  isPositiveDecimal,
  sendError,
  validateResponse,
  zodErrorMessage,
} from "./utils";

export function createExchangeRatesRouter(
  repositories: ApiRepositories,
): IRouter {
  const router: IRouter = Router();

  router.get("/exchange-rates/current", async (_request, response, next) => {
    try {
      const rate = await repositories.exchangeRates.getCurrentExchangeRate();
      if (!rate) {
        sendError(response, 404, "Current exchange rate not found");
        return;
      }
      response.json(validateResponse(GetCurrentExchangeRateResponse, rate));
    } catch (error) {
      next(error);
    }
  });

  router.put("/exchange-rates/current", async (request, response, next) => {
    try {
      const parsed = PutCurrentExchangeRateBody.safeParse(request.body);
      if (!parsed.success) {
        sendError(response, 400, zodErrorMessage(parsed));
        return;
      }
      if (!isPositiveDecimal(parsed.data.rate)) {
        sendError(response, 400, "rate must be greater than zero");
        return;
      }

      const rate = await repositories.exchangeRates.upsertCurrentExchangeRate(
        parsed.data,
      );
      response.json(validateResponse(PutCurrentExchangeRateResponse, rate));
    } catch (error) {
      next(error);
    }
  });

  return router;
}