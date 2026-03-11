import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";

interface JsonViewerProps {
  data: unknown;
}

export function JsonViewer({ data }: JsonViewerProps) {
  const [copied, setCopied] = useState(false);
  const jsonString = JSON.stringify(data, null, 2);

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(jsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy text: ", err);
    }
  };

  return (
    <div className="relative group rounded-lg border bg-zinc-50 dark:bg-zinc-900/50">
      <div className="absolute right-4 top-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <Button
          variant="secondary"
          size="icon"
          className="h-8 w-8 bg-white/80 hover:bg-white dark:bg-black/50 dark:hover:bg-black/80 backdrop-blur-sm shadow-sm"
          onClick={copyToClipboard}
        >
          {copied ? (
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <Check className="h-4 w-4 text-green-600" />
            </motion.div>
          ) : (
            <Copy className="h-4 w-4 text-muted-foreground" />
          )}
        </Button>
      </div>
      <pre className="p-6 overflow-x-auto text-sm leading-relaxed text-zinc-800 dark:text-zinc-300 font-mono">
        <code>{jsonString}</code>
      </pre>
    </div>
  );
}
