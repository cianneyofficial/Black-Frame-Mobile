import { Router, type IRouter } from "express";
import { CheckAdminAccessResponse } from "@workspace/api-zod";

export function createAdminAccessRouter(): IRouter {
  const router: IRouter = Router();

  router.get("/admin/access", (_request, response) => {
    response.json(CheckAdminAccessResponse.parse({ authorized: true }));
  });

  return router;
}
