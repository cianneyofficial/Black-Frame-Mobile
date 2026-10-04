import { eq } from "drizzle-orm";
import { db as defaultDb } from "../lib/db";
import {
  phoneMediaTable,
  type InsertPhoneMedia,
  type PhoneMedia,
} from "@workspace/db/schema";

type Database = typeof defaultDb;

export interface PhoneMediaRepository {
  listMediaByPhoneId(phoneId: PhoneMedia["phoneId"]): Promise<PhoneMedia[]>;
  findMediaById(id: PhoneMedia["id"]): Promise<PhoneMedia | undefined>;
  createMedia(input: InsertPhoneMedia): Promise<PhoneMedia>;
  deleteMediaById(id: PhoneMedia["id"]): Promise<PhoneMedia | undefined>;
}

export function createPhoneMediaRepository(
  database: Database = defaultDb,
): PhoneMediaRepository {
  return {
    async listMediaByPhoneId(phoneId) {
      return database
        .select()
        .from(phoneMediaTable)
        .where(eq(phoneMediaTable.phoneId, phoneId));
    },

    async findMediaById(id) {
      const rows = await database
        .select()
        .from(phoneMediaTable)
        .where(eq(phoneMediaTable.id, id))
        .limit(1);

      return rows[0];
    },

    async createMedia(input) {
      const rows = await database
        .insert(phoneMediaTable)
        .values(input)
        .returning();

      return rows[0];
    },

    async deleteMediaById(id) {
      const rows = await database
        .delete(phoneMediaTable)
        .where(eq(phoneMediaTable.id, id))
        .returning();

      return rows[0];
    },
  };
}

export const phoneMediaRepository = createPhoneMediaRepository();
export const {
  listMediaByPhoneId,
  findMediaById,
  createMedia,
  deleteMediaById,
} = phoneMediaRepository;