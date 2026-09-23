import { createInsertSchema } from "drizzle-zod";
import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";
import { phonesTable } from "./phones";

export const phoneMediaTypeEnum = pgEnum("phone_media_type", [
  "image",
  "video",
]);

export const phoneMediaTable = pgTable(
  "phone_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legacyId: text("legacy_id"),
    phoneId: uuid("phone_id")
      .notNull()
      .references(() => phonesTable.id, { onDelete: "cascade" }),
    type: phoneMediaTypeEnum("type").notNull(),
    url: text("url").notNull(),
    filename: text("filename").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    legacyIdUniqueIndex: uniqueIndex("phone_media_legacy_id_unique").on(
      table.legacyId,
    ),
  }),
);

export const insertPhoneMediaSchema = createInsertSchema(phoneMediaTable).omit({
  id: true,
  createdAt: true,
});

export type InsertPhoneMedia = z.infer<typeof insertPhoneMediaSchema>;
export type PhoneMedia = typeof phoneMediaTable.$inferSelect;
