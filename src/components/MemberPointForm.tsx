import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Gift,
  Loader2,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { getDemoBranchName, getPointsPerUnitAmount } from "../lib/galaxy-api";
import { generateRefTranId, getTodayIsoDate } from "../lib/qr-parser";
import type {
  MemberSummary,
  PointTransactionRequestInput,
  PointTransactionType,
} from "../lib/types";

interface MemberPointFormProps {
  member: MemberSummary;
  tokenExpiresAt?: number;
  isSubmitting: boolean;
  error: string | null;
  onSubmit: (payload: PointTransactionRequestInput) => void;
  onRescan: () => void;
}

const AMOUNT_PRESETS = [10_000, 25_000, 50_000, 100_000];
const REDEEM_PRESETS = [50, 100, 250];

export function MemberPointForm({
  member,
  tokenExpiresAt,
  isSubmitting,
  error,
  onSubmit,
  onRescan,
}: MemberPointFormProps) {
  const pointsPerUnit = getPointsPerUnitAmount();
  const [mode, setMode] = useState<PointTransactionType>("REWARD");
  const [amountInput, setAmountInput] = useState<string>("25000");
  const [pointsInput, setPointsInput] = useState<string>(
    String(Math.max(1, Math.floor(25_000 / pointsPerUnit)))
  );
  const [pointsEditedManually, setPointsEditedManually] = useState(false);
  const [rewardBackOnRedeem, setRewardBackOnRedeem] = useState(true);
  const [rewardBackInput, setRewardBackInput] = useState<string>(
    String(Math.max(1, Math.floor(25_000 / pointsPerUnit)))
  );
  const [rewardBackEditedManually, setRewardBackEditedManually] =
    useState(false);
  const [expireDate, setExpireDate] = useState<string>("");
  const [branchName, setBranchName] = useState<string>(getDemoBranchName());
  const [refTranId, setRefTranId] = useState<number>(() => generateRefTranId());
  const [showMeta, setShowMeta] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    tokenExpiresAt
      ? Math.max(0, Math.floor((tokenExpiresAt - Date.now()) / 1000))
      : 900
  );

  useEffect(() => {
    if (!tokenExpiresAt) return;
    const update = () => {
      setSecondsLeft(
        Math.max(0, Math.floor((tokenExpiresAt - Date.now()) / 1000))
      );
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [tokenExpiresAt]);

  const countdownLabel = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const parsedPoints = Math.trunc(Number(pointsInput) || 0);
  const parsedAmount = Number(amountInput) || 0;
  const parsedRewardBackPoints = Math.trunc(Number(rewardBackInput) || 0);
  const willRewardBack =
    mode === "REDEEM" && rewardBackOnRedeem && parsedRewardBackPoints > 0;
  const exceedsBalance =
    mode === "REDEEM" && parsedPoints > member.currentpoint;
  const tokenExpired = secondsLeft <= 0;

  const computeAutoPoints = (amt: number) =>
    amt > 0 ? String(Math.max(1, Math.floor(amt / pointsPerUnit))) : "0";

  const handleModeSwitch = (nextMode: PointTransactionType) => {
    setMode(nextMode);
    const amt = Number(amountInput) || 0;
    if (nextMode === "REWARD") {
      const rewardAmt = amt > 0 ? amt : 25_000;
      setAmountInput(String(rewardAmt));
      setPointsInput(computeAutoPoints(rewardAmt));
      setPointsEditedManually(false);
    } else {
      const defaultRedeem = Math.min(100, Math.max(1, member.currentpoint));
      setPointsInput(member.currentpoint > 0 ? String(defaultRedeem) : "0");
      setRewardBackEditedManually(false);
      setRewardBackInput(computeAutoPoints(amt));
    }
  };

  const handleAmountChange = (val: string) => {
    setAmountInput(val);
    const numeric = Number(val);
    if (!Number.isFinite(numeric) || numeric < 0) return;

    if (mode === "REWARD" && !pointsEditedManually) {
      setPointsInput(computeAutoPoints(numeric));
    }
    if (mode === "REDEEM" && !rewardBackEditedManually) {
      setRewardBackInput(computeAutoPoints(numeric));
    }
  };

  const handlePresetAmount = (amt: number) => {
    setAmountInput(String(amt));
    if (mode === "REWARD") {
      setPointsEditedManually(false);
      setPointsInput(computeAutoPoints(amt));
    } else {
      setRewardBackEditedManually(false);
      setRewardBackInput(computeAutoPoints(amt));
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenExpired || parsedPoints <= 0 || exceedsBalance) return;

    const transactions: PointTransactionRequestInput["transactions"] =
      mode === "REWARD"
        ? [
            {
              pointtype: "REWARD",
              pointbalance: parsedPoints,
              amount: parsedAmount >= 0 ? parsedAmount : 0,
              ...(expireDate ? { expiredate: expireDate } : {}),
            },
          ]
        : [
            {
              pointtype: "REDEEM",
              pointbalance: parsedPoints,
              ...(parsedAmount > 0 ? { amount: parsedAmount } : {}),
            },
            ...(willRewardBack
              ? [
                  {
                    pointtype: "REWARD" as const,
                    pointbalance: parsedRewardBackPoints,
                    ...(parsedAmount > 0 ? { amount: parsedAmount } : {}),
                    ...(expireDate ? { expiredate: expireDate } : {}),
                  },
                ]
              : []),
          ];

    const payload: PointTransactionRequestInput = {
      reftranid: refTranId,
      date: getTodayIsoDate(),
      branchname: branchName.trim() || "Demo POS Branch",
      transactions,
    };

    onSubmit(payload);
  };

  return (
    <div className="space-y-4">
      {/* Verified Member Summary Card */}
      <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 p-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-emerald-400">
                Verified Member
              </p>
              <h2 className="text-lg font-bold text-white">
                {member.membername}
              </h2>
              <p className="font-mono text-xs text-slate-400">
                {member.membercode}
              </p>
            </div>
          </div>

          <div
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
              tokenExpired
                ? "bg-rose-500/20 text-rose-300"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{tokenExpired ? "Expired" : countdownLabel}</span>
          </div>
        </div>

        <div className="mt-4 flex items-end justify-between rounded-xl border border-slate-800/80 bg-slate-950/70 px-4 py-3">
          <div>
            <p className="text-xs text-slate-400">Current Balance</p>
            <p className="text-2xl font-extrabold tracking-tight text-white">
              {member.currentpoint.toLocaleString()}{" "}
              <span className="text-sm font-semibold text-emerald-400">pts</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onRescan}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Re-scan
          </button>
        </div>
      </div>

      {/* Point Operation Form */}
      <form
        onSubmit={handleFormSubmit}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-xl"
      >
        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1">
          <button
            type="button"
            onClick={() => handleModeSwitch("REWARD")}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-semibold transition ${
              mode === "REWARD"
                ? "bg-emerald-500 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Gift className="h-4 w-4" />
            Add Points
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch("REDEEM")}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg text-sm font-semibold transition ${
              mode === "REDEEM"
                ? "bg-amber-400 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Coins className="h-4 w-4" />
            Redeem
          </button>
        </div>

        {mode === "REWARD" ? (
          <>
            {/* Purchase Amount */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  Purchase Amount
                </label>
                <span className="text-[11px] text-slate-500">
                  Auto: 1 pt / {pointsPerUnit.toLocaleString()}
                </span>
              </div>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-lg font-semibold text-white placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {AMOUNT_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handlePresetAmount(amt)}
                    className="rounded-lg border border-slate-800 bg-slate-950 py-1.5 text-xs font-medium text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                  >
                    {amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            {/* Points to Award */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  Points to Award <span className="text-rose-400">*</span>
                </label>
                {pointsEditedManually && (
                  <button
                    type="button"
                    onClick={() => {
                      setPointsEditedManually(false);
                      const amt = Number(amountInput) || 0;
                      setPointsInput(
                        amt > 0
                          ? String(Math.max(1, Math.floor(amt / pointsPerUnit)))
                          : "0"
                      );
                    }}
                    className="text-[11px] text-emerald-400 hover:underline"
                  >
                    Sync with amount
                  </button>
                )}
              </div>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                required
                value={pointsInput}
                onChange={(e) => {
                  setPointsEditedManually(true);
                  setPointsInput(e.target.value);
                }}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-lg font-bold text-emerald-400 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {/* Purchase Amount for Redeem */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  Purchase Amount
                </label>
                <span className="text-[11px] text-slate-500">
                  Optional · 0 for points-only
                </span>
              </div>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={amountInput}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-lg font-semibold text-white placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {AMOUNT_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handlePresetAmount(amt)}
                    className="rounded-lg border border-slate-800 bg-slate-950 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-400/50 hover:text-amber-300"
                  >
                    {amt.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            {/* Points to Redeem */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  Points to Redeem <span className="text-rose-400">*</span>
                </label>
                <span className="text-xs text-slate-400">
                  Available: {member.currentpoint.toLocaleString()} pts
                </span>
              </div>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                required
                value={pointsInput}
                onChange={(e) => setPointsInput(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-lg font-bold text-amber-400 placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <div className="mt-2 grid grid-cols-4 gap-1.5">
                {REDEEM_PRESETS.map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    disabled={pts > member.currentpoint}
                    onClick={() => setPointsInput(String(pts))}
                    className="rounded-lg border border-slate-800 bg-slate-950 py-1.5 text-xs font-medium text-slate-300 transition hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-40"
                  >
                    {pts} pts
                  </button>
                ))}
                <button
                  type="button"
                  disabled={member.currentpoint <= 0}
                  onClick={() => setPointsInput(String(member.currentpoint))}
                  className="rounded-lg border border-slate-800 bg-slate-950 py-1.5 text-xs font-medium text-amber-300 transition hover:border-amber-400/50 disabled:opacity-40"
                >
                  Max
                </button>
              </div>
              {exceedsBalance && (
                <p className="mt-2 text-xs text-rose-400">
                  Cannot redeem more than {member.currentpoint.toLocaleString()}{" "}
                  available points.
                </p>
              )}
            </div>

            {/* Reward Back on Purchase */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-200">
                    Reward points back on purchase
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Auto: 1 pt / {pointsPerUnit.toLocaleString()}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={rewardBackOnRedeem}
                  onChange={(e) => setRewardBackOnRedeem(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
              </label>

              {rewardBackOnRedeem && (
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={rewardBackInput}
                    onChange={(e) => {
                      setRewardBackEditedManually(true);
                      setRewardBackInput(e.target.value);
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-bold text-emerald-400 focus:border-emerald-500 focus:outline-none"
                  />
                  <span className="shrink-0 text-xs font-medium text-emerald-400">
                    +pts back
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Collapsible Branch / Ref / Expiry Metadata */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/60">
          <button
            type="button"
            onClick={() => setShowMeta((prev) => !prev)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <span>
              Branch: <strong className="text-slate-200">{branchName}</strong>{" "}
              · Ref #{refTranId}
            </span>
            {showMeta ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showMeta && (
            <div className="space-y-3 border-t border-slate-800 px-3.5 pb-3.5 pt-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Branch Name
                </label>
                <input
                  type="text"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="mb-1 block text-xs text-slate-400">
                    Reference Transaction ID
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="2147483647"
                    value={refTranId}
                    onChange={(e) =>
                      setRefTranId(Math.trunc(Number(e.target.value) || 1))
                    }
                    required
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setRefTranId(generateRefTranId())}
                  title="Generate new Ref ID"
                  className="flex h-[34px] items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3 text-slate-300 hover:text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              {(mode === "REWARD" || willRewardBack) && (
                <div>
                  <label className="mb-1 block text-xs text-slate-400">
                    Expiry Date (optional, defaults to +30 days)
                  </label>
                  <input
                    type="date"
                    min={getTodayIsoDate()}
                    value={expireDate}
                    onChange={(e) => setExpireDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {(error || tokenExpired) && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {tokenExpired
              ? "Transaction token expired. Please re-scan the member QR code."
              : error}
          </div>
        )}

        <button
          type="submit"
          disabled={
            isSubmitting ||
            tokenExpired ||
            parsedPoints <= 0 ||
            exceedsBalance
          }
          className={`flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-base font-bold transition active:scale-[0.99] disabled:opacity-50 ${
            mode === "REWARD"
              ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              : "bg-amber-400 text-slate-950 hover:bg-amber-300"
          }`}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>Processing...</span>
            </>
          ) : mode === "REWARD" ? (
            <span>
              Confirm +{parsedPoints > 0 ? parsedPoints.toLocaleString() : 0} pts
            </span>
          ) : (
            <span>
              Redeem -{parsedPoints > 0 ? parsedPoints.toLocaleString() : 0} pts
              {willRewardBack
                ? ` & Reward +${parsedRewardBackPoints.toLocaleString()} pts`
                : ""}
            </span>
          )}
        </button>
      </form>
    </div>
  );
}
