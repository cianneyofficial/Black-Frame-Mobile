import assert from "node:assert/strict";
import test from "node:test";
import {
  createExchangeRatesRepository,
  createPhoneMediaRepository,
  createPhonesRepository,
  createSettingsRepository,
} from "./index";
import { exchangeRatesTable } from "@workspace/db/schema";
import { phoneMediaTable } from "@workspace/db/schema";
import { phonesTable } from "@workspace/db/schema";
import { settingsTable } from "@workspace/db/schema";
import type { ExchangeRate, Phone, PhoneMedia, Setting } from "@workspace/db/schema";

type SupportedTable =
  | typeof phonesTable
  | typeof phoneMediaTable
  | typeof exchangeRatesTable
  | typeof settingsTable;

type MockRows = {
  phones: Phone[];
  phoneMedia: PhoneMedia[];
  exchangeRates: ExchangeRate[];
  settings: Setting[];
};

type RepositoryDatabase = Parameters<typeof createPhonesRepository>[0];

function createMockDatabase(rows: MockRows): RepositoryDatabase {
  const rowsForTable = (table: SupportedTable): unknown[] => {
    if (table === phonesTable) return rows.phones;
    if (table === phoneMediaTable) return rows.phoneMedia;
    if (table === exchangeRatesTable) return rows.exchangeRates;
    return rows.settings;
  };

  const database = {
    select() {
      return {
        from(table: SupportedTable) {
          const tableRows = rowsForTable(table);
          const query: {
            where: () => typeof query;
            orderBy: () => typeof query;
            limit: (count: number) => Promise<unknown[]>;
            then: (
              onFulfilled?: (value: unknown[]) => unknown,
              onRejected?: (reason: unknown) => unknown,
            ) => Promise<unknown>;
          } = {
            where: () => query,
            orderBy: () => query,
            limit: (count) => Promise.resolve(tableRows.slice(0, count)),
            then: (onFulfilled, onRejected) =>
              Promise.resolve(tableRows).then(onFulfilled, onRejected),
          };

          return query;
        },
      };
    },
  };

  return database as unknown as RepositoryDatabase;
}

function emptyRows(): MockRows {
  return {
    phones: [],
    phoneMedia: [],
    exchangeRates: [],
    settings: [],
  };
}

test("listPhones returns an empty list when phones is empty", async () => {
  const repository = createPhonesRepository(createMockDatabase(emptyRows()));

  assert.deepEqual(await repository.listPhones(), []);
});

test("findPhoneById returns undefined for an unknown UUID", async () => {
  const repository = createPhonesRepository(createMockDatabase(emptyRows()));

  assert.equal(
    await repository.findPhoneById("00000000-0000-0000-0000-000000000000"),
    undefined,
  );
});

test("findPhoneByLegacyId returns undefined for an unknown legacy id", async () => {
  const repository = createPhonesRepository(createMockDatabase(emptyRows()));

  assert.equal(await repository.findPhoneByLegacyId("missing-phone"), undefined);
});

test("listMediaByPhoneId returns an empty list for an unknown phone", async () => {
  const repository = createPhoneMediaRepository(createMockDatabase(emptyRows()));

  assert.deepEqual(
    await repository.listMediaByPhoneId(
      "00000000-0000-0000-0000-000000000000",
    ),
    [],
  );
});

test("findMediaById returns undefined for an unknown UUID", async () => {
  const repository = createPhoneMediaRepository(createMockDatabase(emptyRows()));

  assert.equal(
    await repository.findMediaById("00000000-0000-0000-0000-000000000000"),
    undefined,
  );
});

test("getCurrentExchangeRate returns undefined when no rate exists", async () => {
  const repository = createExchangeRatesRepository(
    createMockDatabase(emptyRows()),
  );

  assert.equal(await repository.getCurrentExchangeRate(), undefined);
});

test("exchange rates remain exact decimal strings at the repository boundary", async () => {
  const rate: ExchangeRate = {
    id: "00000000-0000-0000-0000-000000000002",
    currencyFrom: "USD",
    currencyTo: "CDF",
    rate: "2850.123456",
    updatedAt: new Date("2026-09-26T00:00:00.000Z"),
  };
  const repository = createExchangeRatesRepository(
    createMockDatabase({ ...emptyRows(), exchangeRates: [rate] }),
  );

  const result = await repository.getCurrentExchangeRate();

  assert.equal(result?.rate, "2850.123456");
  assert.equal(typeof result?.rate, "string");
});

test("getSetting returns undefined for an unknown key", async () => {
  const repository = createSettingsRepository(createMockDatabase(emptyRows()));

  assert.equal(await repository.getSetting("missing-setting"), undefined);
});

test("getAllSettings returns an empty list when settings is empty", async () => {
  const repository = createSettingsRepository(createMockDatabase(emptyRows()));

  assert.deepEqual(await repository.getAllSettings(), []);
});

test("phone prices remain exact decimal strings at the repository boundary", async () => {
  const phone: Phone = {
    id: "00000000-0000-0000-0000-000000000001",
    legacyId: null,
    model: "Precision sample",
    purchasePrice: "1234567890.12",
    repairCost: "0.10",
    salePrice: "1234567890.34",
    minimumPrice: "1234567890.13",
    status: "Disponible",
    purchaseDate: "2026-09-26",
    soldDate: null,
    notes: "",
    createdAt: new Date("2026-09-26T00:00:00.000Z"),
    updatedAt: new Date("2026-09-26T00:00:00.000Z"),
  };
  const repository = createPhonesRepository(
    createMockDatabase({ ...emptyRows(), phones: [phone] }),
  );

  const result = await repository.listPhones();

  assert.equal(result[0]?.purchasePrice, "1234567890.12");
  assert.equal(typeof result[0]?.purchasePrice, "string");
});