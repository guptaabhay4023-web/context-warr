import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function JsonBlock({ value, filename, label }: { value: unknown; filename?: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Copied to clipboard");
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename ?? "result.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${link.download}`);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-primary">
      <div className="flex items-center justify-between gap-2 border-b border-sidebar-border px-4 py-2">
        <span className="truncate text-xs font-medium text-primary-foreground/70">{label}</span>
        <div className="flex shrink-0 gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={copy}
            className="h-8 text-primary-foreground hover:bg-sidebar-accent hover:text-primary-foreground"
          >
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            Copy JSON
          </Button>
          {filename ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={download}
              className="h-8 text-primary-foreground hover:bg-sidebar-accent hover:text-primary-foreground"
            >
              <Download className="size-3.5" />
              Download JSON
            </Button>
          ) : null}
        </div>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-primary-foreground">{text}</pre>
    </div>
  );
}
