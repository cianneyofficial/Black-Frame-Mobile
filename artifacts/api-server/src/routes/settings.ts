import { Router, type IRouter } from "express";
import {
  GetSettingParams,
  GetSettingResponse,
  PutSettingBody,
  PutSettingParams,
  PutSettingResponse,
} from "@workspace/api-zod";
import type { ApiRepositories } from "./dependencies";
import { sendError, validateResponse, zodErrorMessage } from "./utils";

export function createSettingsRouter(repositories: ApiRepositories): IRouter {
  const router: IRouter = Router();

  router.get("/settings/:key", async (request, response, next) => {
    try {
      const params = GetSettingParams.safeParse(request.params);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }

      const setting = await repositories.settings.getSetting(params.data.key);
      if (!setting) {
        sendError(response, 404, "Setting not found");
        return;
      }
      response.json(validateResponse(GetSettingResponse, setting));
    } catch (error) {
      next(error);
    }
  });

  router.put("/settings/:key", async (request, response, next) => {
    try {
      const params = PutSettingParams.safeParse(request.params);
      const parsed = PutSettingBody.safeParse(request.body);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }
      if (!parsed.success) {
        sendError(response, 400, zodErrorMessage(parsed));
        return;
      }

      const setting = await repositories.settings.upsertSetting(
        params.data.key,
        parsed.data.value,
      );
      response.json(validateResponse(PutSettingResponse, setting));
    } catch (error) {
      next(error);
    }
  });

  return router;
}