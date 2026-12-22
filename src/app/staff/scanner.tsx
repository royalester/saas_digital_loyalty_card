"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/client";

export function Scanner({ onCode }: { onCode: (text: string) => void }) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState(false);
  const handler = useRef(onCode);
  useEffect(() => { handler.current = onCode; }, [onCode]);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    (async () => {
      try {
        const { default: QrScanner } = await import("qr-scanner");
        if (gone || !video.current) return;
        let last = "", at = 0;
        const s = new QrScanner(video.current, ({ data }) => {
          // The camera reads the same code many times a second.
          if (data === last && Date.now() - at < 3000) return;
          [last, at] = [data, Date.now()];
          handler.current(data);
        }, { preferredCamera: "environment", highlightScanRegion: true, returnDetailedScanResult: true });
        stop = () => s.destroy();
        await s.start();
        if (gone) s.destroy();
      } catch {
        if (!gone) setProblem(true);
      }
    })();
    return () => { gone = true; stop?.(); };
  }, []);
  return (
    <div className="relative aspect-square w-full overflow-hidden bg-[#15171c]">
      <video ref={video} className="size-full object-cover" muted playsInline />
      {problem && <p className="absolute inset-0 grid place-content-center p-6 text-center text-lg text-white">{t.staff.cameraOff}</p>}
    </div>
  );
}
