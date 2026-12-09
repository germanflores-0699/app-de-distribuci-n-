"use client";

import { useState } from "react";

export function CopyLink({ url, className = "", label = "Copiar link" }: { url: string; className?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          window.prompt("Copia:", url);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}>
      {copied ? "¡Copiado!" : label}
    </button>
  );
}
