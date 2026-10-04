import type { Response } from "express";
import type { PhoneMedia as DatabasePhoneMedia } from "@workspace/db/schema";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function sendError(
  response: Response,
  status: 400 | 404 | 409,
  error: string,
): void {
  response.status(status).json({ error });
}

export function zodErrorMessage(result: {
  error: { issues: Array<{ path: PropertyKey[]; message: string }> };
}): string {
  const issue = result.error.issues[0];
  if (!issue) {
    return "Invalid request";
  }

  const path = issue.path.map(String).join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function dateOnly(value: Date): string {
  return value.toISOString().slice(0, 10);
}

export function todayUtc(): string {
  return dateOnly(new Date());
}

export function isPositiveDecimal(value: string): boolean {
  return /[1-9]/.test(value);
}

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function validateResponse<T>(
  schema: { parse(value: unknown): unknown },
  payload: T,
): T {
  schema.parse(payload);
  return payload;
}

export function isDateOnly(value: unknown): boolean {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && dateOnly(parsed) === value;
}

export function toApiMedia(media: DatabasePhoneMedia) {
  return {
    id: media.id,
    phoneId: media.phoneId,
    type: media.type,
    url: media.url,
    filename: media.filename,
    createdAt: media.createdAt,
  };
}