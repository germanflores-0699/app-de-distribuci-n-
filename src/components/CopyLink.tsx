"use client";

import { useState } from "react";

export function CopyLink({ url, className = "" }: { url: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
        } catch {
          window.prompt("Copia tu link:", url);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}>
      {copied ? "¡Copiado!" : "Copiar link"}
    </button>
  );
}
