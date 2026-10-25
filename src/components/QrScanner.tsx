"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Html5Qrcode } from "html5-qrcode";
import { validateTrainerNo } from "@/lib/trainer-no";

const READER_ID = "hh-qr-reader";

type Props = {
  /** 提供時：掃到就回呼並繼續掃（名單用）；不提供：跳到該玩家的櫃台頁 */
  onResult?: (trainerNo: string) => void;
  label?: string;
};

/** 掃玩家 QR（內容 = 訓練家編號）。相機需要 https。 */
export function QrScanner({ onResult, label = "📷 掃描玩家 QR" }: Props) {
  const router = useRouter();
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string>();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  // 容器先渲染出來、再啟動相機，避免 html5-qrcode 找不到元素或量不到尺寸
  useEffect(() => {
    if (!active) return;
    let disposed = false;

    (async () => {
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        const scanner = new Html5Qrcode(READER_ID, { verbose: false });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (text) => {
            // 同一個 QR 在鏡頭前會每秒觸發多次，3 秒內同內容只處理一次
            const now = Date.now();
            if (lastRef.current.text === text && now - lastRef.current.at < 3000) return;
            lastRef.current = { text, at: now };

            const v = validateTrainerNo(text);
            if (!v.ok) {
              setError(`掃到的不是訓練家編號：${text}`);
              return;
            }
            setError(undefined);
            if (onResult) {
              onResult(v.value);
              return;
            }
            setActive(false);
            router.push(`/counter/${v.value}`);
          },
          () => {},
        );
        if (disposed) await scanner.stop();
      } catch {
        if (!disposed) {
          setError("無法開啟相機。請確認已允許相機權限，且網址是 https 開頭。");
          setActive(false);
        }
      }
    })();

    return () => {
      disposed = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      s?.stop()
        .then(() => s.clear())
        .catch(() => {});
    };
  }, [active, router, onResult]);

  return (
    <div className="flex flex-col gap-3">
      <div id={READER_ID} className={active ? "w-full overflow-hidden rounded-xl bg-black [&_video]:w-full" : "hidden"} />
      {active ? (
        <button type="button" className="btn btn-ghost w-full" onClick={() => setActive(false)}>
          停止掃描
        </button>
      ) : (
        <button
          type="button"
          className="btn btn-primary w-full"
          onClick={() => {
            setError(undefined);
            setActive(true);
          }}
        >
          {label}
        </button>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
