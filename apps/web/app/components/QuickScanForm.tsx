"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export default function QuickScanForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/scans", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ url })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Failed to create scan");
      }

      const payload = (await response.json()) as { scan: { id: string } };
      router.push(`/scan/${payload.scan.id}`);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to queue scan");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="quick-scan-grid">
      <input
        className="input"
        value={url}
        onChange={(event) => {
          setUrl(event.target.value);
        }}
        type="url"
        placeholder="https://example.com"
        required
      />
      <button className="btn btn-strong" type="submit" disabled={submitting}>
        {submitting ? "Queuing..." : "Run Quick Scan"}
      </button>
      {error ? <p className="error-text">{error}</p> : null}
    </form>
  );
}
