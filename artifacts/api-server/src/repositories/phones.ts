import { and, eq, ne } from "drizzle-orm";
import { db as defaultDb } from "../lib/db";
import {
  phonesTable,
  type InsertPhone,
  type Phone,
} from "@workspace/db/schema";

type Database = typeof defaultDb;

export interface PhonesRepository {
  listPhones(): Promise<Phone[]>;
  findPhoneById(id: Phone["id"]): Promise<Phone | undefined>;
  findPhoneByLegacyId(legacyId: NonNullable<Phone["legacyId"]>): Promise<
    Phone | undefined
  >;
  createPhone(input: InsertPhone): Promise<Phone>;
  updatePhone(
    id: Phone["id"],
    changes: Partial<InsertPhone>,
  ): Promise<Phone | undefined>;
  deletePhone(id: Phone["id"]): Promise<boolean>;
  markPhoneSold(
    id: Phone["id"],
    soldDate: NonNullable<Phone["soldDate"]>,
  ): Promise<Phone | undefined>;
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

    async createPhone(input) {
      const rows = await database.insert(phonesTable).values(input).returning();
      return rows[0];
    },

    async updatePhone(id, changes) {
      const rows = await database
        .update(phonesTable)
        .set(changes)
        .where(eq(phonesTable.id, id))
        .returning();

      return rows[0];
    },

    async deletePhone(id) {
      const rows = await database
        .delete(phonesTable)
        .where(eq(phonesTable.id, id))
        .returning({ id: phonesTable.id });

      return rows.length > 0;
    },

    async markPhoneSold(id, soldDate) {
      const rows = await database
        .update(phonesTable)
        .set({ status: "Vendu", soldDate })
        .where(
          and(
            eq(phonesTable.id, id),
            ne(phonesTable.status, "Vendu"),
          ),
        )
        .returning();

      return rows[0];
    },
  };
}

export const phonesRepository = createPhonesRepository();
export const {
  listPhones,
  findPhoneById,
  findPhoneByLegacyId,
  createPhone,
  updatePhone,
  deletePhone,
  markPhoneSold,
} = phonesRepository;