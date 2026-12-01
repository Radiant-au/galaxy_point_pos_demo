import { ArrowRight, CheckCircle2, PlusCircle, QrCode } from "lucide-react";
import type { PointTransactionInfo } from "../lib/types";

interface ReceiptCardProps {
  memberName: string;
  branchName: string;
  receipt: PointTransactionInfo;
  onAnotherTransaction: () => void;
  onScanNext: () => void;
}

export function ReceiptCard({
  memberName,
  branchName,
  receipt,
  onAnotherTransaction,
  onScanNext,
}: ReceiptCardProps) {
  const tx = receipt.transactions[0];
  const delta = receipt.currentpoints - receipt.previouspoints;
  const isNetPositive = delta >= 0;
  const purchaseAmount =
    receipt.transactions.find((t) => t.amount !== undefined && t.amount !== null && t.amount > 0)
      ?.amount ?? tx?.amount;
  const expireDate = receipt.transactions.find((t) => t.expiredate)?.expiredate;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/95 p-5 shadow-xl">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            Transaction Complete
          </p>
          <h2 className="mt-1 text-xl font-bold text-white">{memberName}</h2>
          <p className="font-mono text-xs text-slate-400">
            {receipt.membercode}
          </p>
        </div>

        {/* Points Delta Summary */}
        <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-4 py-3.5">
          <div>
            <p className="text-[11px] text-slate-400">Previous</p>
            <p className="text-base font-semibold text-slate-300">
              {receipt.previouspoints.toLocaleString()} pts
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-600" />
          <div className="text-right">
            <p className="text-[11px] text-slate-400">New Balance</p>
            <div className="flex items-center justify-end gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  isNetPositive
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-amber-400/20 text-amber-300"
                }`}
              >
                {delta >= 0 ? `+${delta.toLocaleString()}` : delta.toLocaleString()}
              </span>
              <span className="text-lg font-extrabold text-white">
                {receipt.currentpoints.toLocaleString()} pts
              </span>
            </div>
          </div>
        </div>

        {/* Metadata Rows */}
        <dl className="mt-4 space-y-2.5 border-t border-slate-800 pt-4 text-xs">
          <div className="flex justify-between gap-3">
            <dt className="text-slate-400">
              {receipt.transactions.length > 1 ? "Operations" : "Type"}
            </dt>
            <dd className="text-right font-semibold text-slate-200">
              {receipt.transactions.length > 1
                ? receipt.transactions
                    .map(
                      (item) =>
                        `${item.pointtype} (${
                          item.pointtype === "REWARD" ? "+" : "-"
                        }${item.pointbalance.toLocaleString()} pts)`
                    )
                    .join(" · ")
                : tx?.pointtype ?? "REWARD"}
            </dd>
          </div>
          {purchaseAmount !== undefined &&
            purchaseAmount !== null &&
            purchaseAmount > 0 && (
              <div className="flex justify-between">
                <dt className="text-slate-400">Purchase Amount</dt>
                <dd className="font-semibold text-slate-200">
                  {purchaseAmount.toLocaleString()}
                </dd>
              </div>
            )}
          <div className="flex justify-between">
            <dt className="text-slate-400">Branch</dt>
            <dd className="font-medium text-slate-200">{branchName}</dd>
          </div>
          {tx?.tranid && (
            <div className="flex justify-between">
              <dt className="text-slate-400">Transaction ID</dt>
              <dd className="font-mono text-slate-200">#{tx.tranid}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-slate-400">Reference ID</dt>
            <dd className="font-mono text-slate-200">#{receipt.reftranid}</dd>
          </div>
          {expireDate && (
            <div className="flex justify-between">
              <dt className="text-slate-400">Points Expire</dt>
              <dd className="font-medium text-slate-200">{expireDate}</dd>
            </div>
          )}
        </dl>

        {/* Actions */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={onAnotherTransaction}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-100 transition hover:bg-slate-700"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Another Transaction</span>
          </button>
          <button
            type="button"
            onClick={onScanNext}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <QrCode className="h-4 w-4" />
            <span>Scan Next Customer</span>
          </button>
        </div>
      </div>
    </div>
  );
}
