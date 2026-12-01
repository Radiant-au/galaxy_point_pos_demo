export type PointTransactionType = "REWARD" | "REDEEM";

export interface MemberSummary {
  membercode: string;
  membername: string;
  currentpoint: number;
}

export interface ScannedQrPayload {
  membercode: string;
  approvecode: string;
  clientid?: string;
  createdat?: number;
  expiredat?: number;
  isExpired: boolean;
}

export interface MemberLookupApiResponse {
  ok: boolean;
  member?: MemberSummary;
  transactionToken?: string;
  tokenExpiresAt?: number;
  message: string;
}

export interface PointTransactionItemInput {
  pointtype: PointTransactionType;
  pointbalance: number;
  amount?: number;
  expiredate?: string;
}

export interface PointTransactionRequestInput {
  reftranid: number;
  date?: string;
  branchname: string;
  transactions: PointTransactionItemInput[];
}

export interface PointTransactionItemResult {
  tranid: number;
  pointtype: PointTransactionType;
  pointbalance: number;
  amount?: number | null;
  expiredate?: string | null;
}

export interface PointTransactionInfo {
  reftranid: number;
  membercode: string;
  previouspoints: number;
  currentpoints: number;
  transactions: PointTransactionItemResult[];
}

export interface PointApplyApiResponse {
  ok: boolean;
  pointInfo?: PointTransactionInfo;
  message: string;
}

export interface SessionHistoryItem {
  id: string;
  timestamp: number;
  membercode: string;
  membername: string;
  pointtype: PointTransactionType;
  pointbalance: number;
  amount?: number | null;
  previouspoints: number;
  currentpoints: number;
  reftranid: number;
  tranid?: number;
  branchname: string;
}
