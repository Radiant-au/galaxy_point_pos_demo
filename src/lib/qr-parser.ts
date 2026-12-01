import type { ScannedQrPayload } from "./types";

/**
 * Parses QR string from the Galaxy Point member app or fallback formats.
 * Expected JSON format from member app:
 * { "clinetid": "...", "membercode": "...", "approvecode": "...", "createdat": 173..., "expiredat": 173... }
 */
export function parseMemberQrPayload(rawText: string): ScannedQrPayload {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("QR code is empty.");
  }

  const nowEpoch = Math.floor(Date.now() / 1000);

  // 1. Standard JSON payload from member app
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error("Invalid QR JSON format.");
    }

    const membercode = readString(parsed.membercode ?? parsed.memberCode);
    const approvecode = readString(parsed.approvecode ?? parsed.approveCode);
    const clientid = readString(
      parsed.clinetid ?? parsed.clientid ?? parsed.client_id
    );
    const createdat = readNumber(parsed.createdat);
    const expiredat = readNumber(parsed.expiredat);

    if (!approvecode) {
      throw new Error("QR code does not contain an approval code.");
    }

    return {
      membercode,
      approvecode,
      clientid: clientid || undefined,
      createdat,
      expiredat,
      isExpired:
        typeof expiredat === "number" && expiredat > 0 && expiredat < nowEpoch,
    };
  }

  // 2. URL / query-string fallback
  if (trimmed.includes("approvecode=")) {
    const queryPart = trimmed.includes("?") ? trimmed.split("?")[1] : trimmed;
    const params = new URLSearchParams(queryPart);
    const approvecode = (params.get("approvecode") ?? "").trim();
    const membercode = (params.get("membercode") ?? "").trim();

    if (!approvecode) {
      throw new Error("QR code does not contain an approval code.");
    }

    return {
      membercode,
      approvecode,
      isExpired: false,
    };
  }

  // 3. Plain approvecode string fallback
  if (!/\s/.test(trimmed) && trimmed.length >= 4 && trimmed.length <= 128) {
    return {
      membercode: "",
      approvecode: trimmed,
      isExpired: false,
    };
  }

  throw new Error(
    "Unrecognized QR code. Please scan a Galaxy Point member QR."
  );
}

/**
 * Generates a positive 32-bit integer reference transaction ID
 * compatible with PostgreSQL `integer` (max 2,147,483,647).
 */
export function generateRefTranId(): number {
  const timePart = Math.floor((Date.now() / 1000) % 1_000_000) * 1000;
  const randomPart = Math.floor(Math.random() * 900) + 100;
  return timePart + randomPart;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}
