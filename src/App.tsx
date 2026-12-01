import { useEffect, useState } from "react";
import { History, Sparkles, Wifi, WifiOff, X } from "lucide-react";
import { MemberPointForm } from "./components/MemberPointForm";
import { QrScannerCard } from "./components/QrScannerCard";
import { ReceiptCard } from "./components/ReceiptCard";
import {
  applyPointTransaction,
  checkApiHealth,
  getDemoBranchName,
  lookupMemberFromQr,
} from "./lib/galaxy-api";
import { parseMemberQrPayload } from "./lib/qr-parser";
import type {
  MemberSummary,
  PointTransactionInfo,
  PointTransactionRequestInput,
  SessionHistoryItem,
} from "./lib/types";

type Step = "scan" | "member" | "receipt";

const HISTORY_STORAGE_KEY = "galaxy_pos_demo_history_v1";

export function App() {
  const [step, setStep] = useState<Step>("scan");
  const [apiStatus, setApiStatus] = useState<"checking" | "ready" | "error">(
    "checking"
  );
  const [apiStatusMessage, setApiStatusMessage] = useState("Checking API...");

  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const [member, setMember] = useState<MemberSummary | null>(null);
  const [transactionToken, setTransactionToken] = useState<string | null>(null);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<number | undefined>(
    undefined
  );

  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [receipt, setReceipt] = useState<PointTransactionInfo | null>(null);
  const [lastBranchName, setLastBranchName] = useState<string>(
    getDemoBranchName()
  );

  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<SessionHistoryItem[]>(() => {
    try {
      const saved = sessionStorage.getItem(HISTORY_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as SessionHistoryItem[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    let active = true;
    void checkApiHealth().then((res) => {
      if (!active) return;
      setApiStatus(res.ok ? "ready" : "error");
      setApiStatusMessage(res.message);
    });
    return () => {
      active = false;
    };
  }, []);

  const persistHistory = (next: SessionHistoryItem[]) => {
    setHistory(next);
    try {
      sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const performMemberLookup = async (
    membercode: string,
    approvecode: string
  ) => {
    setLookupError(null);
    setLookupLoading(true);
    try {
      const res = await lookupMemberFromQr({ membercode, approvecode });
      if (!res.ok || !res.member || !res.transactionToken) {
        setLookupError(res.message);
        return;
      }

      setMember(res.member);
      setTransactionToken(res.transactionToken);
      setTokenExpiresAt(res.tokenExpiresAt);
      setSubmitError(null);
      setStep("member");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleQrDecoded = (rawText: string) => {
    try {
      const parsed = parseMemberQrPayload(rawText);
      if (parsed.isExpired) {
        setLookupError(
          "This QR code has expired. Ask the customer to refresh their QR."
        );
        return;
      }
      void performMemberLookup(parsed.membercode, parsed.approvecode);
    } catch (err) {
      setLookupError(
        err instanceof Error ? err.message : "Invalid QR code."
      );
    }
  };

  const handlePointSubmit = async (payload: PointTransactionRequestInput) => {
    if (!transactionToken || !member) return;
    setSubmitError(null);
    setSubmitLoading(true);
    try {
      const res = await applyPointTransaction(transactionToken, payload);
      if (!res.ok || !res.pointInfo) {
        setSubmitError(res.message);
        return;
      }

      const info = res.pointInfo;
      const tx = info.transactions[0];
      setReceipt(info);
      setLastBranchName(payload.branchname);
      setMember({
        ...member,
        currentpoint: info.currentpoints,
      });

      const amount =
        info.transactions.find(
          (item) => item.amount !== undefined && item.amount !== null && item.amount > 0
        )?.amount ?? tx?.amount;

      const entry: SessionHistoryItem = {
        id: `${info.reftranid}-${Date.now()}`,
        timestamp: Date.now(),
        membercode: info.membercode,
        membername: member.membername,
        pointtype: tx?.pointtype ?? "REWARD",
        pointbalance: tx?.pointbalance ?? 0,
        amount,
        previouspoints: info.previouspoints,
        currentpoints: info.currentpoints,
        reftranid: info.reftranid,
        tranid: tx?.tranid,
        branchname: payload.branchname,
      };
      persistHistory([entry, ...history].slice(0, 20));
      setStep("receipt");
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleResetToScan = () => {
    setStep("scan");
    setLookupError(null);
    setSubmitError(null);
    setMember(null);
    setTransactionToken(null);
    setTokenExpiresAt(undefined);
    setReceipt(null);
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-8 pt-4">
      {/* Top POS Header */}
      <header className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-white">
              Galaxy Point POS
            </h1>
            <p className="text-[11px] text-slate-400">Standalone Cashier Demo</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            title={apiStatusMessage}
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              apiStatus === "ready"
                ? "bg-emerald-500/15 text-emerald-300"
                : apiStatus === "error"
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-slate-800 text-slate-400"
            }`}
          >
            {apiStatus === "error" ? (
              <WifiOff className="h-3 w-3" />
            ) : (
              <Wifi className="h-3 w-3" />
            )}
            <span>
              {apiStatus === "ready"
                ? "API Ready"
                : apiStatus === "error"
                  ? "API Error"
                  : "Connecting"}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="relative flex h-8 w-8 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:text-white"
            aria-label="Recent transactions"
          >
            <History className="h-4 w-4" />
            {history.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-slate-950">
                {history.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Main Step Content */}
      <main className="flex-1">
        {step === "scan" && (
          <QrScannerCard
            isLoading={lookupLoading}
            error={lookupError}
            onQrDecoded={handleQrDecoded}
            onManualSubmit={(code, approve) =>
              void performMemberLookup(code, approve)
            }
          />
        )}

        {step === "member" && member && (
          <MemberPointForm
            member={member}
            tokenExpiresAt={tokenExpiresAt}
            isSubmitting={submitLoading}
            error={submitError}
            onSubmit={(payload) => void handlePointSubmit(payload)}
            onRescan={handleResetToScan}
          />
        )}

        {step === "receipt" && receipt && member && (
          <ReceiptCard
            memberName={member.membername}
            branchName={lastBranchName}
            receipt={receipt}
            onAnotherTransaction={() => {
              setSubmitError(null);
              setStep("member");
            }}
            onScanNext={handleResetToScan}
          />
        )}
      </main>

      {/* Session History Drawer */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 backdrop-blur-xs sm:items-center">
          <div className="w-full max-w-md rounded-t-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl sm:rounded-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">
                Session Transactions ({history.length})
              </h3>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {history.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                No transactions processed in this session yet.
              </p>
            ) : (
              <div className="max-h-[60dvh] space-y-2 overflow-y-auto pr-1">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {item.membername}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {item.membercode} · Ref #{item.reftranid}
                      </p>
                    </div>
                    <div className="text-right">
                      <p
                        className={`font-bold ${
                          item.pointtype === "REWARD"
                            ? "text-emerald-400"
                            : "text-amber-400"
                        }`}
                      >
                        {item.pointtype === "REWARD" ? "+" : "-"}
                        {item.pointbalance.toLocaleString()} pts
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Bal: {item.currentpoints.toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
