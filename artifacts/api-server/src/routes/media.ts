import { Router, type IRouter } from "express";
import {
  CreatePhoneMediaBody,
  CreatePhoneMediaResponse,
  DeletePhoneMediaParams,
  ListPhoneMediaParams,
  ListPhoneMediaResponse,
} from "@workspace/api-zod";
import type { ApiRepositories } from "./dependencies";
import {
  isUuid,
  sendError,
  toApiMedia,
  validateResponse,
  zodErrorMessage,
} from "./utils";

async function resolvePhoneId(
  repositories: ApiRepositories,
  requestedId: string,
): Promise<string | undefined> {
  const phone =
    (isUuid(requestedId)
      ? await repositories.phones.findPhoneById(requestedId)
      : undefined) ??
    (await repositories.phones.findPhoneByLegacyId(requestedId));
  return phone?.id;
}

export function createMediaRouter(repositories: ApiRepositories): IRouter {
  const router: IRouter = Router();

  router.get("/phones/:id/media", async (request, response, next) => {
    try {
      const params = ListPhoneMediaParams.safeParse(request.params);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }

      const phoneId = await resolvePhoneId(repositories, params.data.id);
      if (!phoneId) {
        sendError(response, 404, "Phone not found");
        return;
      }

      const media = await repositories.phoneMedia.listMediaByPhoneId(phoneId);
      response.json(
        validateResponse(
          ListPhoneMediaResponse,
          media.map(toApiMedia),
        ),
      );
    } catch (error) {
      next(error);
    }
  });

  router.post("/phones/:id/media", async (request, response, next) => {
    try {
      const params = ListPhoneMediaParams.safeParse(request.params);
      const parsed = CreatePhoneMediaBody.safeParse(request.body);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }
      if (!parsed.success) {
        sendError(response, 400, zodErrorMessage(parsed));
        return;
      }

      const phoneId = await resolvePhoneId(repositories, params.data.id);
      if (!phoneId) {
        sendError(response, 404, "Phone not found");
        return;
      }

      const media = await repositories.phoneMedia.createMedia({
        phoneId,
        ...parsed.data,
      });
      response
        .status(201)
        .json(
          validateResponse(CreatePhoneMediaResponse, toApiMedia(media)),
        );
    } catch (error) {
      next(error);
    }
  });

  router.delete(
    "/phones/:id/media/:mediaId",
    async (request, response, next) => {
      try {
        const params = DeletePhoneMediaParams.safeParse(request.params);
        if (!params.success) {
          sendError(response, 400, zodErrorMessage(params));
          return;
        }

        const phoneId = await resolvePhoneId(repositories, params.data.id);
        if (!phoneId) {
          sendError(response, 404, "Phone not found");
          return;
        }

        const media = isUuid(params.data.mediaId)
          ? await repositories.phoneMedia.findMediaById(params.data.mediaId)
          : undefined;
        if (!media || media.phoneId !== phoneId) {
          sendError(response, 404, "Media not found");
          return;
        }

        const deleted = await repositories.phoneMedia.deleteMediaById(media.id);
        if (!deleted) {
          sendError(response, 404, "Media not found");
          return;
        }
        response.status(204).end();
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}