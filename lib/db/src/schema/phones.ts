import { createInsertSchema } from "drizzle-zod";
import {
  date,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const phoneStatusEnum = pgEnum("phone_status", [
  "Disponible",
  "Réservé",
  "Vendu",
]);

const price = (name: string) =>
  numeric(name, {
    precision: 14,
    scale: 2,
    // Keep PostgreSQL NUMERIC values as decimal strings. Converting prices to
    // JavaScript numbers would silently lose precision for some values.
    mode: "string",
  }).notNull();

export const phonesTable = pgTable(
  "phones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    legacyId: text("legacy_id"),
    model: text("model").notNull(),
    purchasePrice: price("purchase_price"),
    repairCost: price("repair_cost"),
    salePrice: price("sale_price"),
    minimumPrice: price("minimum_price"),
    status: phoneStatusEnum("status").notNull(),
    purchaseDate: date("purchase_date", { mode: "string" }).notNull(),
    soldDate: date("sold_date", { mode: "string" }),
    notes: text("notes").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => ({
    legacyIdUniqueIndex: uniqueIndex("phones_legacy_id_unique").on(
      table.legacyId,
    ),
  }),
);

export const insertPhoneSchema = createInsertSchema(phonesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPhone = z.infer<typeof insertPhoneSchema>;
export type Phone = typeof phonesTable.$inferSelect;
