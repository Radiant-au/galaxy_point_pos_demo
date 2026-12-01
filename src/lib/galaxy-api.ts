import type {
  MemberLookupApiResponse,
  PointApplyApiResponse,
  PointTransactionInfo,
  PointTransactionRequestInput,
} from "./types";

interface CachedToken {
  accessToken: string;
  expiresAtMs: number;
}

let cachedToken: CachedToken | null = null;
let inFlightTokenPromise: Promise<string> | null = null;

function getConfig() {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
  const clientId = (import.meta.env.VITE_CLIENT_ID ?? "").trim();
  const clientSecret = (import.meta.env.VITE_CLIENT_SECRET ?? "").trim();

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing VITE_CLIENT_ID or VITE_CLIENT_SECRET in .env.local."
    );
  }

  return { baseUrl, clientId, clientSecret };
}

export function getDemoBranchName(): string {
  return (
    (import.meta.env.VITE_DEFAULT_BRANCH_NAME ?? "").trim() || "Demo POS Branch"
  );
}

export function getPointsPerUnitAmount(): number {
  const raw = Number(import.meta.env.VITE_POINTS_PER_UNIT_AMOUNT ?? 100);
  return Number.isFinite(raw) && raw > 0 ? raw : 100;
}

export async function getClientAccessToken(
  forceRefresh = false
): Promise<string> {
  const now = Date.now();
  if (!forceRefresh && cachedToken && cachedToken.expiresAtMs - 60_000 > now) {
    return cachedToken.accessToken;
  }

  if (!forceRefresh && inFlightTokenPromise) {
    return inFlightTokenPromise;
  }

  inFlightTokenPromise = (async () => {
    const { baseUrl, clientId, clientSecret } = getConfig();
    const res = await fetch(`${baseUrl}/api/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      access_token?: string;
      expires_in?: number;
      return_message?: { message?: string };
    } | null;

    if (!res.ok || !data?.access_token) {
      cachedToken = null;
      const msg =
        data?.return_message?.message ||
        `Failed to obtain client token (HTTP ${res.status}).`;
      throw new Error(msg);
    }

    const expiresInSec =
      typeof data.expires_in === "number" ? data.expires_in : 3600;
    cachedToken = {
      accessToken: data.access_token,
      expiresAtMs: Date.now() + expiresInSec * 1000,
    };
    return data.access_token;
  })();

  try {
    return await inFlightTokenPromise;
  } finally {
    inFlightTokenPromise = null;
  }
}

async function fetchWithClientAuth(
  path: string,
  init: RequestInit
): Promise<Response> {
  const { baseUrl } = getConfig();
  let token = await getClientAccessToken(false);

  const doFetch = (bearer: string) =>
    fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(init.headers ?? {}),
        Authorization: `Bearer ${bearer}`,
      },
    });

  let res = await doFetch(token);
  if (res.status === 401) {
    token = await getClientAccessToken(true);
    res = await doFetch(token);
  }
  return res;
}

function extractReturnMessage(payload: unknown): {
  code?: number;
  status?: string;
  message?: string;
} {
  if (!payload || typeof payload !== "object") return {};
  const obj = payload as Record<string, unknown>;
  const outer = obj.return_message;
  if (!outer || typeof outer !== "object") return {};
  const outerObj = outer as Record<string, unknown>;
  const inner =
    outerObj.return_message && typeof outerObj.return_message === "object"
      ? (outerObj.return_message as Record<string, unknown>)
      : outerObj;

  return {
    code: typeof inner.code === "number" ? inner.code : undefined,
    status: typeof inner.status === "string" ? inner.status : undefined,
    message: typeof inner.message === "string" ? inner.message : undefined,
  };
}

function parseTransactionTokenExpiry(
  token: string | undefined
): number | undefined {
  if (!token) return undefined;
  const parts = token.split(".");
  if (parts.length === 4) {
    const epochSec = Number(parts[2]);
    if (Number.isFinite(epochSec) && epochSec > 0) {
      return epochSec * 1000;
    }
  }
  return Date.now() + 15 * 60 * 1000;
}

export async function checkApiHealth(): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    await getClientAccessToken(false);
    return { ok: true, message: "API Ready" };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "API connection failed.",
    };
  }
}

export async function lookupMemberFromQr(input: {
  membercode?: string;
  approvecode: string;
}): Promise<MemberLookupApiResponse> {
  try {
    const res = await fetchWithClientAuth("/api/integrate/get/memberinfo", {
      method: "POST",
      body: JSON.stringify({
        membercode: input.membercode ?? "",
        approvecode: input.approvecode,
      }),
    });

    const data = (await res.json().catch(() => null)) as {
      memberinfo?: {
        membercode?: string;
        membername?: string;
        currentpoint?: number;
      } | null;
      transaction_token?: string | null;
    } | null;

    const msg = extractReturnMessage(data);

    if (!res.ok || !data?.memberinfo || !data.transaction_token) {
      return {
        ok: false,
        message: msg.message || "Unable to verify member QR.",
      };
    }

    return {
      ok: true,
      member: {
        membercode: data.memberinfo.membercode ?? input.membercode ?? "",
        membername: data.memberinfo.membername ?? "Galaxy Member",
        currentpoint: Number(data.memberinfo.currentpoint ?? 0),
      },
      transactionToken: data.transaction_token,
      tokenExpiresAt: parseTransactionTokenExpiry(data.transaction_token),
      message: msg.message || "Member verified.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "Network error during lookup.",
    };
  }
}

export async function applyPointTransaction(
  transactionToken: string,
  payload: PointTransactionRequestInput
): Promise<PointApplyApiResponse> {
  try {
    const res = await fetchWithClientAuth("/api/integrate/get/point", {
      method: "POST",
      headers: {
        "transaction-token": transactionToken,
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => null)) as {
      pointinfo?: PointTransactionInfo | null;
    } | null;

    const msg = extractReturnMessage(data);

    if (!res.ok || !data?.pointinfo) {
      return {
        ok: false,
        message:
          msg.message || `Point transaction failed (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      pointInfo: data.pointinfo,
      message: msg.message || "Point transaction completed.",
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Network error during point transaction.",
    };
  }
}
