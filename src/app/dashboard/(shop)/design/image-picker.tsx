"use client";
import Image from "next/image";
import { useState, useTransition } from "react";
import { removeImage, uploadImage } from "../../actions";
import { outline } from "../../styles";

/** Phone photos are often 3-10 MB. Shrinking them on the phone first makes uploads quick on mobile data. */
async function shrink(file: File, max: number, keepClear: boolean): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    [c.width, c.height] = [Math.round(bmp.width * scale), Math.round(bmp.height * scale)];
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    // PNG keeps a logo's see-through background.
    return await new Promise((done) => c.toBlob((b) => done(b ?? file), keepClear ? "image/png" : "image/jpeg", 0.88));
  } catch {
    return file; // The server checks and converts it anyway.
  }
}

export function ImagePicker({ kind, label, hint, url, onChange }: { kind: "logo" | "photo"; label: string; hint: string; url?: string; onChange: (url?: string) => void }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const done = (r: { ok: true; data: string } | { ok: false; message: string }, next?: string) => { setError(r.ok ? null : r.message); if (r.ok) onChange(next); };
  const pick = (file?: File) => file && start(async () => {
    const body = new FormData();
    body.set("file", await shrink(file, kind === "logo" ? 512 : 1600, kind === "logo"), file.name);
    const r = await uploadImage(kind, body);
    done(r, r.ok ? r.data : undefined);
  });
  const remove = () => confirm(`Remove the ${kind}?`) && start(async () => done(await removeImage(kind)));
  return (
    <div className="grid gap-2">
      <span className="font-bold">{label}</span>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative grid size-20 flex-none place-items-center overflow-hidden border-2 border-[#b9bcc4] bg-white">
          {url ? <Image src={url} alt={`Current ${kind}`} width={76} height={76} unoptimized className={`absolute inset-0 size-full ${kind === "logo" ? "object-contain" : "object-cover"}`} /> : <span className="text-[15px]">None</span>}
        </div>
        <label className={`${outline} cursor-pointer has-disabled:opacity-50`}>{busy ? "Saving…" : url ? "Change" : "Upload"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} aria-label={`${label}: choose a picture`} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        {url && <button type="button" className={outline} disabled={busy} onClick={remove}>Remove</button>}
      </div>
      <span className="text-[15px]">{hint}</span>
      {error && <p role="alert" className="border-2 border-[#a30f1d] p-3 font-bold text-[#a30f1d]">{error}</p>}
    </div>
  );
}
