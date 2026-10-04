import { Router, type IRouter } from "express";
import {
  CreatePhoneBody,
  CreatePhoneResponse,
  DeletePhoneParams,
  GetPhoneParams,
  GetPhoneResponse,
  ListPhonesResponse,
  MarkPhoneSoldBody,
  MarkPhoneSoldParams,
  MarkPhoneSoldResponse,
  UpdatePhoneBody,
  UpdatePhoneParams,
  UpdatePhoneResponse,
} from "@workspace/api-zod";
import type { InsertPhone, Phone } from "@workspace/db/schema";
import type { ApiRepositories } from "./dependencies";
import {
  dateOnly,
  isDateOnly,
  isUuid,
  sendError,
  todayUtc,
  toApiMedia,
  validateResponse,
  zodErrorMessage,
} from "./utils";

function hasOwn(value: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

async function resolvePhone(
  repositories: ApiRepositories,
  requestedId: string,
): Promise<Phone | undefined> {
  return (
    (isUuid(requestedId)
      ? await repositories.phones.findPhoneById(requestedId)
      : undefined) ??
    (await repositories.phones.findPhoneByLegacyId(requestedId))
  );
}

async function toApiPhone(
  repositories: ApiRepositories,
  phone: Phone,
) {
  const media = await repositories.phoneMedia.listMediaByPhoneId(phone.id);
  return {
    id: phone.id,
    legacyId: phone.legacyId,
    model: phone.model,
    purchasePrice: phone.purchasePrice,
    repairCost: phone.repairCost,
    salePrice: phone.salePrice,
    minimumPrice: phone.minimumPrice,
    status: phone.status,
    purchaseDate: phone.purchaseDate,
    soldDate: phone.soldDate,
    notes: phone.notes,
    media: media.map(toApiMedia),
    createdAt: phone.createdAt,
    updatedAt: phone.updatedAt,
  };
}

async function persistMedia(
  repositories: ApiRepositories,
  phoneId: string,
  media: Array<{ type: "image" | "video"; url: string; filename: string }>,
): Promise<void> {
  for (const item of media) {
    await repositories.phoneMedia.createMedia({ ...item, phoneId });
  }
}

function validatePhoneState(
  status: Phone["status"],
  soldDate: string | null,
): string | undefined {
  if (status === "Vendu" && !soldDate) {
    return "soldDate is required when status is Vendu";
  }
  if (status !== "Vendu" && soldDate) {
    return "soldDate is only allowed when status is Vendu";
  }
  return undefined;
}

function hasValidDateInputs(
  body: Record<string, unknown>,
  fields: string[],
): boolean {
  return fields.every(
    (field) =>
      !hasOwn(body, field) ||
      body[field] === null ||
      isDateOnly(body[field]),
  );
}

export function createPhonesRouter(repositories: ApiRepositories): IRouter {
  const router: IRouter = Router();

  router.get("/phones", async (_request, response, next) => {
    try {
      const phones = await repositories.phones.listPhones();
      const payload = await Promise.all(
        phones.map((phone) => toApiPhone(repositories, phone)),
      );
      response.json(validateResponse(ListPhonesResponse, payload));
    } catch (error) {
      next(error);
    }
  });

  router.post("/phones", async (request, response, next) => {
    try {
      const parsed = CreatePhoneBody.safeParse(request.body);
      if (!parsed.success) {
        sendError(response, 400, zodErrorMessage(parsed));
        return;
      }
      if (
        !hasValidDateInputs(request.body, ["purchaseDate", "soldDate"])
      ) {
        sendError(response, 400, "Dates must use the YYYY-MM-DD format");
        return;
      }

      const body = parsed.data;
      const soldDate = body.soldDate ? dateOnly(body.soldDate) : null;
      const stateError = validatePhoneState(body.status, soldDate);
      if (stateError) {
        sendError(response, 409, stateError);
        return;
      }

      const input: InsertPhone = {
        model: body.model,
        legacyId: body.legacyId ?? null,
        purchasePrice: body.purchasePrice,
        repairCost: body.repairCost,
        salePrice: body.salePrice,
        minimumPrice: body.minimumPrice,
        status: body.status,
        purchaseDate: dateOnly(body.purchaseDate),
        soldDate,
        notes: body.notes,
      };
      const phone = await repositories.phones.createPhone(input);
      await persistMedia(repositories, phone.id, body.media ?? []);
      response
        .status(201)
        .json(
          validateResponse(
            CreatePhoneResponse,
            await toApiPhone(repositories, phone),
          ),
        );
    } catch (error) {
      next(error);
    }
  });

  router.get("/phones/:id", async (request, response, next) => {
    try {
      const params = GetPhoneParams.safeParse(request.params);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }

      const phone = await resolvePhone(repositories, params.data.id);
      if (!phone) {
        sendError(response, 404, "Phone not found");
        return;
      }

      response.json(
        validateResponse(
          GetPhoneResponse,
          await toApiPhone(repositories, phone),
        ),
      );
    } catch (error) {
      next(error);
    }
  });

  router.patch("/phones/:id", async (request, response, next) => {
    try {
      const params = UpdatePhoneParams.safeParse(request.params);
      const parsed = UpdatePhoneBody.safeParse(request.body);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }
      if (!parsed.success) {
        sendError(response, 400, zodErrorMessage(parsed));
        return;
      }
      if (Object.keys(parsed.data).length === 0) {
        sendError(response, 400, "At least one phone field must be provided");
        return;
      }
      if (
        !hasValidDateInputs(request.body, ["purchaseDate", "soldDate"])
      ) {
        sendError(response, 400, "Dates must use the YYYY-MM-DD format");
        return;
      }

      const phone = await resolvePhone(repositories, params.data.id);
      if (!phone) {
        sendError(response, 404, "Phone not found");
        return;
      }

      const body = parsed.data;
      const finalStatus = body.status ?? phone.status;
      const hasSoldDate = hasOwn(body, "soldDate");
      const finalSoldDate = hasSoldDate
        ? body.soldDate
          ? dateOnly(body.soldDate)
          : null
        : phone.soldDate;
      const stateError = validatePhoneState(finalStatus, finalSoldDate);
      if (stateError) {
        sendError(response, 409, stateError);
        return;
      }

      const changes: Partial<InsertPhone> = {};
      if (hasOwn(body, "model")) changes.model = body.model;
      if (hasOwn(body, "legacyId")) changes.legacyId = body.legacyId ?? null;
      if (hasOwn(body, "purchasePrice")) changes.purchasePrice = body.purchasePrice;
      if (hasOwn(body, "repairCost")) changes.repairCost = body.repairCost;
      if (hasOwn(body, "salePrice")) changes.salePrice = body.salePrice;
      if (hasOwn(body, "minimumPrice")) changes.minimumPrice = body.minimumPrice;
      if (hasOwn(body, "status")) changes.status = body.status;
      if (hasOwn(body, "purchaseDate")) {
        changes.purchaseDate = dateOnly(body.purchaseDate as Date);
      }
      if (hasSoldDate) changes.soldDate = finalSoldDate;
      if (hasOwn(body, "notes")) changes.notes = body.notes;

      const updatedPhone = await repositories.phones.updatePhone(
        phone.id,
        changes,
      );
      if (!updatedPhone) {
        sendError(response, 404, "Phone not found");
        return;
      }

      await persistMedia(repositories, phone.id, body.media ?? []);
      response.json(
        validateResponse(
          UpdatePhoneResponse,
          await toApiPhone(repositories, updatedPhone),
        ),
      );
    } catch (error) {
      next(error);
    }
  });

  router.delete("/phones/:id", async (request, response, next) => {
    try {
      const params = DeletePhoneParams.safeParse(request.params);
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }

      const phone = await resolvePhone(repositories, params.data.id);
      if (!phone) {
        sendError(response, 404, "Phone not found");
        return;
      }

      const deleted = await repositories.phones.deletePhone(phone.id);
      if (!deleted) {
        sendError(response, 404, "Phone not found");
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.post("/phones/:id/sold", async (request, response, next) => {
    try {
      const params = MarkPhoneSoldParams.safeParse(request.params);
      const parsed = MarkPhoneSoldBody.safeParse(request.body ?? {});
      if (!params.success) {
        sendError(response, 400, zodErrorMessage(params));
        return;
      }
      if (!parsed.success) {
        sendError(response, 400, zodErrorMessage(parsed));
        return;
      }
      if (
        request.body?.soldDate !== undefined &&
        !isDateOnly(request.body.soldDate)
      ) {
        sendError(response, 400, "soldDate must use the YYYY-MM-DD format");
        return;
      }

      const phone = await resolvePhone(repositories, params.data.id);
      if (!phone) {
        sendError(response, 404, "Phone not found");
        return;
      }
      if (phone.status === "Vendu") {
        sendError(response, 409, "Phone is already sold");
        return;
      }

      const updatedPhone = await repositories.phones.markPhoneSold(
        phone.id,
        parsed.data.soldDate ? dateOnly(parsed.data.soldDate) : todayUtc(),
      );
      if (!updatedPhone) {
        const currentPhone = await resolvePhone(
          repositories,
          params.data.id,
        );
        if (currentPhone?.status === "Vendu") {
          sendError(response, 409, "Phone is already sold");
        } else {
          sendError(response, 404, "Phone not found");
        }
        return;
      }

      response.json(
        validateResponse(
          MarkPhoneSoldResponse,
          await toApiPhone(repositories, updatedPhone),
        ),
      );
    } catch (error) {
      next(error);
    }
  });

  return router;
}