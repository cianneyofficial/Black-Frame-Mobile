import { eq } from "drizzle-orm";
import { db as defaultDb } from "../lib/db";
import { phonesTable, type Phone } from "@workspace/db/schema";

type Database = typeof defaultDb;

export interface PhonesRepository {
  listPhones(): Promise<Phone[]>;
  findPhoneById(id: Phone["id"]): Promise<Phone | undefined>;
  findPhoneByLegacyId(legacyId: NonNullable<Phone["legacyId"]>): Promise<
    Phone | undefined
  >;
}

export function createPhonesRepository(database: Database = defaultDb): PhonesRepository {
  return {
    async listPhones() {
      return database.select().from(phonesTable);
    },

    async findPhoneById(id) {
      const rows = await database
        .select()
        .from(phonesTable)
        .where(eq(phonesTable.id, id))
        .limit(1);

      return rows[0];
    },

    async findPhoneByLegacyId(legacyId) {
      const rows = await database
        .select()
        .from(phonesTable)
        .where(eq(phonesTable.legacyId, legacyId))
        .limit(1);

      return rows[0];
    },
  };
}

export const phonesRepository = createPhonesRepository();
export const { listPhones, findPhoneById, findPhoneByLegacyId } =
  phonesRepository;