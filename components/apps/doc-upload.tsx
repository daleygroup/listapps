"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase-browser";
import { recordDocument } from "@/lib/services/crm-actions";

/** Uploads straight to private storage, then records the file on the deal. */
export function DocUpload({
  transactionId,
  types,
}: {
  transactionId: string;
  types: { id: string; name: string }[];
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [typeId, setTypeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload() {
    const files = Array.from(fileRef.current?.files ?? []);
    if (!files.length) return;
    setBusy(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      for (const file of files) {
        const safe = file.name.replace(/[^\w.\- ]+/g, "_");
        const path = `${transactionId}/${crypto.randomUUID()}-${safe}`;
        const { error: upErr } = await supabase.storage
          .from("transaction-documents")
          .upload(path, file, { contentType: file.type || undefined });
        if (upErr) throw new Error(upErr.message);
        const fd = new FormData();
        fd.set("transaction_id", transactionId);
        fd.set("storage_path", path);
        fd.set("file_name", file.name);
        if (typeId) fd.set("document_type_id", typeId);
        await recordDocument(fd);
      }
      if (fileRef.current) fileRef.current.value = "";
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <select
          value={typeId}
          onChange={(e) => setTypeId(e.target.value)}
          className="min-w-0 flex-1 rounded-control border border-border bg-surface px-2 py-2 text-sm"
        >
          <option value="">Document type (optional)</option>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <input
          ref={fileRef}
          type="file"
          multiple
          className="min-w-0 flex-1 text-sm"
        />
        <button
          type="button"
          onClick={upload}
          disabled={busy}
          className="rounded-control bg-primary px-4 py-2 text-sm font-semibold text-primary-ink hover:opacity-90 disabled:opacity-50"
        >
          {busy ? "Uploading..." : "Upload"}
        </button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
