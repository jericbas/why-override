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
  console.warn(
    `Warning: invalid override reviewDays ${JSON.stringify(configured)}; using default ${DEFAULT_REVIEW_DAYS} days.`,
  );
  return DEFAULT_REVIEW_DAYS;
}

export function isValidRecordMetadata(record, isUtcTimestamp) {
  if (record.expiresAt !== undefined && !isUtcTimestamp(record.expiresAt)) {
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
  const expiryMs = Date.parse(record.expiresAt);
  return Number.isFinite(expiryMs) && expiryMs <= nowMs;
}
