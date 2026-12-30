import { warnDiagnostic } from "./color.js";

export const DEFAULT_REVIEW_DAYS = 30;

export function getReviewDays(manifest) {
  const configured = manifest?.config?.["why-override"]?.reviewDays;
  if (configured === undefined) {
    return DEFAULT_REVIEW_DAYS;
  }
  const days = Number(configured);
  if (
    (typeof configured === "string" || typeof configured === "number") &&
    Number.isFinite(days) &&
    Number.isInteger(days) &&
    days > 0
  ) {
    return days;
  }
  warnDiagnostic(
    `invalid override reviewDays ${JSON.stringify(configured)}; using default ${DEFAULT_REVIEW_DAYS} days.`,
  );
  return DEFAULT_REVIEW_DAYS;
}

export function isValidIsoExpiry(value) {
  if (typeof value !== "string") {
    return false;
  }
  const isoPattern =
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z)?$/;
  if (!isoPattern.test(value)) {
    return false;
  }
  const parsedMs = Date.parse(value);
  if (Number.isNaN(parsedMs)) {
    return false;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(parsedMs).toISOString().slice(0, 10) === value;
  }
  return true;
}

export function isValidRecordMetadata(record) {
  if (record.expiresAt !== undefined && !isValidIsoExpiry(record.expiresAt)) {
    return false;
  }
  if (
    record.ticket !== undefined &&
    (typeof record.ticket !== "string" || record.ticket.trim() === "")
  ) {
    return false;
  }
  if (
    record.cve !== undefined &&
    (typeof record.cve !== "string" || record.cve.trim() === "")
  ) {
    return false;
  }
  return true;
}

export function isExpiredRecord(record, nowMs = Date.now()) {
  if (typeof record?.expiresAt !== "string") {
    return false;
  }
  const value = record.expiresAt;
  const expiryMs = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? Date.parse(`${value}T23:59:59.999Z`)
    : Date.parse(value);
  return Number.isFinite(expiryMs) && expiryMs <= nowMs;
}
