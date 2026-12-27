import { useState } from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { notify } from "@/components/ui/toast";

export function CopyTeamIdButton({ teamCode, className = "" }) {
  const [copied, setCopied] = useState(false);

  if (!teamCode) return null;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(teamCode);
      setCopied(true);
      notify.success("Team ID copied to clipboard");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify.error("Could not copy Team ID");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleCopy}
      title="Copy Team ID to share with teammates"
      className={`gap-2 font-mono text-xs ${className}`}
    >
      <span className="text-muted-foreground font-sans">Team ID:</span>
      <span className="font-semibold tracking-wider">{teamCode}</span>
      {copied ? (
        <CheckIcon className="size-3.5 text-emerald-500" />
      ) : (
        <CopyIcon className="size-3.5 text-muted-foreground" />
      )}
    </Button>
  );
}
