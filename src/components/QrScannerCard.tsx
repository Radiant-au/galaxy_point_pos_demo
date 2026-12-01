import { useEffect, useId, useRef, useState } from "react";
import { Html5Qrcode, type CameraDevice } from "html5-qrcode";
import {
  Camera,
  CameraOff,
  ChevronDown,
  ChevronUp,
  ImageUp,
  Keyboard,
  Loader2,
  QrCode,
  RefreshCw,
} from "lucide-react";

interface QrScannerCardProps {
  isLoading: boolean;
  error: string | null;
  onQrDecoded: (rawText: string) => void;
  onManualSubmit: (membercode: string, approvecode: string) => void;
}

export function QrScannerCard({
  isLoading,
  error,
  onQrDecoded,
  onManualSubmit,
}: QrScannerCardProps) {
  const scannerRegionId = useId().replace(/:/g, "-");
  const fileRegionId = `${scannerRegionId}-file`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastDecodedRef = useRef<{ text: string; at: number } | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [manualMemberCode, setManualMemberCode] = useState("");
  const [manualApproveCode, setManualApproveCode] = useState("");

  const stopCamera = async () => {
    const instance = scannerRef.current;
    if (!instance) {
      setCameraActive(false);
      return;
    }
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore cleanup errors when camera is already stopped
    } finally {
      scannerRef.current = null;
      setCameraActive(false);
    }
  };

  useEffect(() => {
    return () => {
      const instance = scannerRef.current;
      if (instance?.isScanning) {
        instance.stop().catch(() => {});
      }
    };
  }, []);

  const handleDecoded = (decodedText: string) => {
    const now = Date.now();
    if (
      lastDecodedRef.current &&
      lastDecodedRef.current.text === decodedText &&
      now - lastDecodedRef.current.at < 2500
    ) {
      return;
    }
    lastDecodedRef.current = { text: decodedText, at: now };

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(80);
    }

    void stopCamera();
    onQrDecoded(decodedText);
  };

  const startCamera = async (cameraIdOverride?: string) => {
    setCameraError(null);
    setCameraStarting(true);
    try {
      await stopCamera();
      const html5Qr = new Html5Qrcode(scannerRegionId, { verbose: false });
      scannerRef.current = html5Qr;

      const targetCamera = cameraIdOverride ?? selectedCameraId;
      await html5Qr.start(
        targetCamera ? targetCamera : { facingMode: "environment" },
        {
          fps: 10,
          qrbox: (viewfinderWidth, viewfinderHeight) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            const size = Math.max(160, Math.min(240, Math.floor(minEdge * 0.7)));
            return { width: size, height: size };
          },
        },
        (decodedText) => {
          handleDecoded(decodedText);
        },
        () => {
          // Ignore per-frame scan misses
        }
      );
      setCameraActive(true);

      // Populate available cameras once permission is granted
      try {
        const available = await Html5Qrcode.getCameras();
        setCameras(available);
        if (!targetCamera && available.length > 0) {
          const backCam = available.find((c) =>
            /back|rear|environment/i.test(c.label)
          );
          setSelectedCameraId((backCam ?? available[0]).id);
        }
      } catch {
        // Ignore camera enumeration errors
      }
    } catch (err) {
      scannerRef.current = null;
      setCameraActive(false);
      const msg =
        err instanceof Error
          ? err.message
          : "Camera unavailable. Use HTTPS or upload a QR image.";
      setCameraError(msg);
    } finally {
      setCameraStarting(false);
    }
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setCameraError(null);
    try {
      await stopCamera();
      const fileScanner = new Html5Qrcode(fileRegionId, { verbose: false });
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      handleDecoded(decodedText);
    } catch {
      setCameraError(
        "Could not detect a valid QR code in that image. Try a clearer screenshot."
      );
    }
  };

  const handleManualFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualApproveCode.trim()) return;
    onManualSubmit(manualMemberCode.trim(), manualApproveCode.trim());
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Scan Member QR
              </h2>
              <p className="text-xs text-slate-400">
                Verify customer before adding or redeeming points
              </p>
            </div>
          </div>
        </div>

        {/* Camera Viewfinder */}
        <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
          <div
            id={scannerRegionId}
            className="min-h-[260px] w-full"
          />
          <div id={fileRegionId} className="hidden" />

          {!cameraActive && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-slate-950 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-300">
                <Camera className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-200">
                  Ready to scan customer QR
                </p>
                <p className="text-xs text-slate-400">
                  Tap Start Camera or upload a QR screenshot
                </p>
              </div>
            </div>
          )}

          {isLoading && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-slate-950/80 backdrop-blur-xs">
              <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
              <p className="text-sm font-medium text-slate-200">
                Verifying member...
              </p>
            </div>
          )}
        </div>

        {/* Camera & Image Controls */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {!cameraActive ? (
            <button
              type="button"
              onClick={() => void startCamera()}
              disabled={cameraStarting || isLoading}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.99] disabled:opacity-50"
            >
              {cameraStarting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
              <span>{cameraStarting ? "Starting..." : "Start Camera"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void stopCamera()}
              disabled={isLoading}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-rose-500/20 px-4 py-3 text-sm font-semibold text-rose-300 ring-1 ring-rose-500/40 transition hover:bg-rose-500/30 active:scale-[0.99]"
            >
              <CameraOff className="h-4 w-4" />
              <span>Stop Camera</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLoading}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/90 px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
          >
            <ImageUp className="h-4 w-4 text-slate-300" />
            <span>From Image</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {cameraActive && cameras.length > 1 && (
          <div className="mt-2.5 flex items-center gap-2">
            <RefreshCw className="h-4 w-4 shrink-0 text-slate-400" />
            <select
              value={selectedCameraId ?? ""}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedCameraId(nextId);
                void startCamera(nextId);
              }}
              disabled={cameraStarting || isLoading}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              {cameras.map((cam, idx) => (
                <option key={cam.id} value={cam.id}>
                  {cam.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {(error || cameraError) && (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error || cameraError}
          </div>
        )}
      </div>

      {/* Collapsible Manual Entry for Quick Testing */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70">
        <button
          type="button"
          onClick={() => setShowManual((prev) => !prev)}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium text-slate-300 transition hover:text-white"
        >
          <span className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-slate-400" />
            Manual Code Entry
          </span>
          {showManual ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showManual && (
          <form
            onSubmit={handleManualFormSubmit}
            className="space-y-3 border-t border-slate-800 px-4 pb-4 pt-3"
          >
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Approve Code <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={manualApproveCode}
                onChange={(e) => setManualApproveCode(e.target.value)}
                placeholder="e.g. 482910 or QR approvecode"
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Member Code (optional)
              </label>
              <input
                type="text"
                value={manualMemberCode}
                onChange={(e) => setManualMemberCode(e.target.value)}
                placeholder="e.g. MEM-0001"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading || !manualApproveCode.trim()}
              className="flex min-h-[46px] w-full items-center justify-center rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-white disabled:opacity-50"
            >
              {isLoading ? "Looking up..." : "Lookup Member Info"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
