import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import express from "express";
import type { Request, RequestHandler } from "express";
import type {
  ExchangeRate,
  InsertPhone,
  Phone,
  PhoneMedia,
  Setting,
} from "@workspace/db/schema";
import { createApp } from "../app";
import {
  parseAdminClerkUserIds,
  createAdminAuthMiddlewares,
  type VerifiedClerkSession,
} from "../middlewares/clerk-auth";
import type { ApiRepositories } from "./dependencies";

const PHONE_ID = "30bca0c9-1ff9-45bf-a4ae-358b53acaa19";
const MEDIA_ID = "d17d1b6c-92cb-4cf5-9e17-72e9c403df28";
const API_BASE = "http://127.0.0.1";
const testSessions = new WeakMap<Request, VerifiedClerkSession>();

const testClerkSessionMiddleware: RequestHandler = (
  request,
  _response,
  next,
) => {
  const testSession = request.get("x-test-session");
  if (testSession === "admin") {
    testSessions.set(request, {
      isAuthenticated: true,
      userId: "user_testadmin",
    });
  } else if (testSession === "member") {
    testSessions.set(request, {
      isAuthenticated: true,
      userId: "user_testmember",
    });
  }
  next();
};

function makeRepositories() {
  const phones: Phone[] = [];
  const media: PhoneMedia[] = [];
  const settings = new Map<string, Setting>();
  let currentRate: ExchangeRate | undefined;
  let failPhoneList = false;
  let findByIdCalls = 0;

  const repositories: ApiRepositories = {
    phones: {
      async listPhones() {
        if (failPhoneList) throw new Error("test repository failure");
        return [...phones];
      },
      async findPhoneById(id) {
        findByIdCalls += 1;
        return phones.find((phone) => phone.id === id);
      },
      async findPhoneByLegacyId(legacyId) {
        return phones.find((phone) => phone.legacyId === legacyId);
      },
      async createPhone(input: InsertPhone) {
        const phone: Phone = {
          id: PHONE_ID,
          ...input,
          legacyId: input.legacyId ?? null,
          soldDate: input.soldDate ?? null,
          createdAt: new Date("2026-10-01T09:00:00.000Z"),
          updatedAt: new Date("2026-10-01T09:00:00.000Z"),
        };
        phones.push(phone);
        return phone;
      },
      async updatePhone(id, changes) {
        const index = phones.findIndex((phone) => phone.id === id);
        const current = phones[index];
        if (!current) return undefined;
        const updated = {
          ...current,
          ...changes,
          updatedAt: new Date("2026-10-02T09:00:00.000Z"),
        };
        phones[index] = updated;
        return updated;
      },
      async deletePhone(id) {
        const index = phones.findIndex((phone) => phone.id === id);
        if (index < 0) return false;
        phones.splice(index, 1);
        for (let i = media.length - 1; i >= 0; i -= 1) {
          if (media[i]?.phoneId === id) media.splice(i, 1);
        }
        return true;
      },
      async markPhoneSold(id, soldDate) {
        const index = phones.findIndex((phone) => phone.id === id);
        const current = phones[index];
        if (!current || current.status === "Vendu") return undefined;
        const updated: Phone = {
          ...current,
          status: "Vendu",
          soldDate,
          updatedAt: new Date("2026-10-03T09:00:00.000Z"),
        };
        phones[index] = updated;
        return updated;
      },
    },
    phoneMedia: {
      async listMediaByPhoneId(phoneId) {
        return media.filter((item) => item.phoneId === phoneId);
      },
      async findMediaById(id) {
        return media.find((item) => item.id === id);
      },
      async createMedia(input) {
        const item: PhoneMedia = {
          id: media.length === 0 ? MEDIA_ID : "c17d1b6c-92cb-4cf5-9e17-72e9c403df29",
          legacyId: null,
          ...input,
          createdAt: new Date("2026-10-01T10:00:00.000Z"),
        };
        media.push(item);
        return item;
      },
      async deleteMediaById(id) {
        const index = media.findIndex((item) => item.id === id);
        if (index < 0) return undefined;
        return media.splice(index, 1)[0];
      },
    },
    exchangeRates: {
      async getCurrentExchangeRate() {
        return currentRate;
      },
      async upsertCurrentExchangeRate(input) {
        currentRate = {
          id: "a62f1f2b-315b-4c76-a55d-b3b8f5c7eb48",
          ...input,
          updatedAt: new Date("2026-10-03T10:00:00.000Z"),
        };
        return currentRate;
      },
    },
    settings: {
      async getSetting(key) {
        return settings.get(key);
      },
      async getAllSettings() {
        return [...settings.values()];
      },
      async upsertSetting(key, value) {
        const setting = {
          key,
          value,
          updatedAt: new Date("2026-10-03T11:00:00.000Z"),
        };
        settings.set(key, setting);
        return setting;
      },
    },
  };

  return {
    repositories,
    setFailPhoneList(value: boolean) {
      failPhoneList = value;
    },
    getFindByIdCalls() {
      return findByIdCalls;
    },
  };
}

const mockState = makeRepositories();
const server = createApp(mockState.repositories, {
  clerkSessionMiddleware: testClerkSessionMiddleware,
  auth: {
    resolveSession: (request) =>
      testSessions.get(request) ?? { isAuthenticated: false, userId: null },
    adminUserIds: new Set(["user_testadmin"]),
  },
}).listen(0);
let baseUrl = "";

before(async () => {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.once("listening", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        reject(new Error("Test server did not bind to a TCP port"));
        return;
      }
      baseUrl = `${API_BASE}:${address.port}/api`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    server.closeAllConnections();
  });
});

async function request(
  path: string,
  init?: RequestInit,
  testSession: "admin" | "member" | null = "admin",
): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (testSession) headers.set("x-test-session", testSession);

  const method = (init?.method ?? "GET").toUpperCase();
  if (
    ["POST", "PUT", "PATCH", "DELETE"].includes(method) &&
    !headers.has("origin")
  ) {
    headers.set("origin", new URL(baseUrl).origin);
  }

  return fetch(`${baseUrl}${path}`, { ...init, headers });
}

async function readJson(response: Response): Promise<any> {
  return response.json() as Promise<any>;
}

function json(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

test("health route remains available", async () => {
  const response = await request("/healthz", undefined, null);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });

  const headResponse = await request("/healthz", { method: "HEAD" }, null);
  assert.equal(headResponse.status, 401);

  const trailingSlash = await request("/healthz/", undefined, null);
  assert.equal(trailingSlash.status, 401);
});

test("private API requires verified identity and allowlisted Admin access", async () => {
  const unauthenticated = await request("/phones", undefined, null);
  assert.equal(unauthenticated.status, 401);

  const forgedHeader = await request(
    "/phones",
    { headers: { "X-User-Id": "user_testadmin" } },
    null,
  );
  assert.equal(forgedHeader.status, 401);

  const authenticatedMember = await request("/phones", undefined, "member");
  assert.equal(authenticatedMember.status, 403);

  const adminAccess = await request("/admin/access", undefined, "admin");
  assert.equal(adminAccess.status, 200);
  assert.deepEqual(await adminAccess.json(), { authorized: true });

  const memberAccess = await request("/admin/access", undefined, "member");
  assert.equal(memberAccess.status, 403);
});

test("Admin allowlist parser fails closed for missing, empty, or invalid IDs", () => {
  assert.equal(parseAdminClerkUserIds(undefined).size, 0);
  assert.equal(parseAdminClerkUserIds("   ").size, 0);
  assert.equal(parseAdminClerkUserIds("user_testadmin,").size, 0);
  assert.equal(parseAdminClerkUserIds("*,user_testadmin").size, 0);
  assert.equal(
    parseAdminClerkUserIds("user_testadmin;user_testmember").size,
    0,
  );
  assert.equal(parseAdminClerkUserIds("user_testadmin,user_testadmin").size, 0);
  assert.deepEqual(
    [...parseAdminClerkUserIds(" user_testadmin, user_testmember ")],
    ["user_testadmin", "user_testmember"],
  );
});

test("authenticated users are denied when the Admin allowlist is absent", async () => {
  const auth = createAdminAuthMiddlewares({
    resolveSession: () => ({
      isAuthenticated: true,
      userId: "user_testadmin",
    }),
    adminUserIds: parseAdminClerkUserIds(undefined),
  });
  const app = express();
  app.get(
    "/admin-access",
    auth.requireAuthenticatedUser,
    auth.requireAdmin,
    (_request, response) => response.sendStatus(200),
  );
  const testServer = app.listen(0);

  await new Promise<void>((resolve, reject) => {
    testServer.once("error", reject);
    testServer.once("listening", resolve);
  });

  const address = testServer.address();
  if (!address || typeof address === "string") {
    testServer.close();
    throw new Error("Test server did not bind to a TCP port");
  }

  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/admin-access`,
    );
    assert.equal(response.status, 403);
  } finally {
    await new Promise<void>((resolve, reject) => {
      testServer.close((error) => (error ? reject(error) : resolve()));
      testServer.closeAllConnections();
    });
  }
});

test("write API rejects cross-origin requests before reaching route handlers", async () => {
  const response = await request(
    "/phones",
    {
      ...json({
        model: "Blocked cross-origin phone",
        purchasePrice: "10.00",
        repairCost: "0.00",
        salePrice: "20.00",
        minimumPrice: "15.00",
        status: "Disponible",
        purchaseDate: "2026-09-26",
        notes: "",
      }),
      headers: {
        "content-type": "application/json",
        origin: "https://attacker.example",
      },
    },
    "admin",
  );
  assert.equal(response.status, 403);
});

test("phone routes validate, preserve decimals, and persist nested media", async () => {
  const invalid = await request(
    "/phones",
    json({
      model: "Broken",
      purchasePrice: -1,
    }),
  );
  assert.equal(invalid.status, 400);

  const invalidDate = await request(
    "/phones",
    json({
      model: "Broken date",
      purchasePrice: "100.00",
      repairCost: "0.00",
      salePrice: "150.00",
      minimumPrice: "120.00",
      status: "Disponible",
      purchaseDate: "2026-02-30",
      notes: "",
    }),
  );
  assert.equal(invalidDate.status, 400);

  const created = await request(
    "/phones",
    json({
      model: "Precision phone",
      legacyId: "legacy-phone-01",
      purchasePrice: "1234567890.12",
      repairCost: "0.10",
      salePrice: "1234567890.34",
      minimumPrice: "1234567890.13",
      status: "Disponible",
      purchaseDate: "2026-09-26",
      notes: "Created through API",
      media: [{ type: "image", url: "https://example.test/a.jpg", filename: "a.jpg" }],
    }),
  );
  assert.equal(created.status, 201);
  const createdPhone = await readJson(created);
  assert.equal(createdPhone.id, PHONE_ID);
  assert.equal(createdPhone.purchasePrice, "1234567890.12");
  assert.equal(createdPhone.purchaseDate, "2026-09-26");
  assert.equal(createdPhone.media.length, 1);
  assert.equal(createdPhone.media[0].filename, "a.jpg");

  const listedPhones = await request("/phones");
  assert.equal(listedPhones.status, 200);
  assert.equal((await readJson(listedPhones))[0].purchaseDate, "2026-09-26");

  const lookUpByLegacy = await request("/phones/legacy-phone-01");
  assert.equal(lookUpByLegacy.status, 200);
  assert.equal((await readJson(lookUpByLegacy)).purchaseDate, "2026-09-26");
  assert.equal(mockState.getFindByIdCalls(), 0);

  const updated = await request(
    `/phones/${PHONE_ID}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        model: "Updated precision phone",
        repairCost: "0.20",
        media: [{ type: "video", url: "https://example.test/clip.mp4", filename: "clip.mp4" }],
      }),
    },
  );
  assert.equal(updated.status, 200);
  const updatedPhone = await readJson(updated);
  assert.equal(updatedPhone.model, "Updated precision phone");
  assert.equal(updatedPhone.repairCost, "0.20");
  assert.equal(updatedPhone.media.length, 2);

  const badSoldState = await request(
    `/phones/${PHONE_ID}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "Vendu" }),
    },
  );
  assert.equal(badSoldState.status, 409);

  const concurrentSales = await Promise.all([
    request(`/phones/${PHONE_ID}/sold`, json({ soldDate: "2026-10-03" })),
    request(`/phones/${PHONE_ID}/sold`, json({ soldDate: "2026-10-03" })),
  ]);
  assert.deepEqual(
    concurrentSales.map((response) => response.status).sort(),
    [200, 409],
  );
  const sold = concurrentSales.find((response) => response.status === 200);
  assert.ok(sold);
  assert.equal((await readJson(sold)).soldDate, "2026-10-03");

  const deleted = await request(`/phones/${PHONE_ID}`, { method: "DELETE" });
  assert.equal(deleted.status, 204);

  const missing = await request(`/phones/${PHONE_ID}`);
  assert.equal(missing.status, 404);
});

test("standalone phone media routes scope reads and writes to the phone", async () => {
  const missing = await request("/phones/not-a-phone/media");
  assert.equal(missing.status, 404);

  const createdPhone = await request(
    "/phones",
    json({
      model: "Media owner",
      purchasePrice: "10.00",
      repairCost: "0.00",
      salePrice: "20.00",
      minimumPrice: "15.00",
      status: "Disponible",
      purchaseDate: "2026-09-26",
      notes: "",
    }),
  );
  assert.equal(createdPhone.status, 201);

  const createdMedia = await request(
    `/phones/${PHONE_ID}/media`,
    json({
      type: "image",
      url: "https://example.test/standalone.jpg",
      filename: "standalone.jpg",
    }),
  );
  assert.equal(createdMedia.status, 201);
  const item = await readJson(createdMedia);

  const listed = await request(`/phones/${PHONE_ID}/media`);
  assert.equal(listed.status, 200);
  assert.equal((await readJson(listed)).length, 1);

  const wrongPhone = await request(
    `/phones/other-legacy-id/media/${item.id}`,
    { method: "DELETE" },
  );
  assert.equal(wrongPhone.status, 404);

  const deleted = await request(
    `/phones/${PHONE_ID}/media/${item.id}`,
    { method: "DELETE" },
  );
  assert.equal(deleted.status, 204);
});

test("exchange rate and settings routes validate and persist through repositories", async () => {
  const noRate = await request("/exchange-rates/current");
  assert.equal(noRate.status, 404);

  const zeroRate = await request(
    "/exchange-rates/current",
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currencyFrom: "USD", currencyTo: "CDF", rate: "0.000000" }),
    },
  );
  assert.equal(zeroRate.status, 400);

  const savedRate = await request(
    "/exchange-rates/current",
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ currencyFrom: "USD", currencyTo: "CDF", rate: "2850.123456" }),
    },
  );
  assert.equal(savedRate.status, 200);
  assert.equal((await readJson(savedRate)).rate, "2850.123456");

  const readRate = await request("/exchange-rates/current");
  assert.equal(readRate.status, 200);
  assert.equal((await readJson(readRate)).currencyTo, "CDF");

  const missingSetting = await request("/settings/shop_name");
  assert.equal(missingSetting.status, 404);

  const savedSetting = await request(
    "/settings/shop_name",
    {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: "BLACK FRAME MOBILE" }),
    },
  );
  assert.equal(savedSetting.status, 200);
  assert.equal((await readJson(savedSetting)).value, "BLACK FRAME MOBILE");

  const readSetting = await request("/settings/shop_name");
  assert.equal(readSetting.status, 200);
  assert.equal((await readJson(readSetting)).key, "shop_name");
});

test("malformed JSON and repository failures produce stable 400 and 500 responses", async () => {
  const malformed = await request("/settings/x", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: "{",
  });
  assert.equal(malformed.status, 400);

  mockState.setFailPhoneList(true);
  try {
    const failed = await request("/phones");
    assert.equal(failed.status, 500);
    assert.deepEqual(await failed.json(), { error: "Internal server error" });
  } finally {
    mockState.setFailPhoneList(false);
  }
});