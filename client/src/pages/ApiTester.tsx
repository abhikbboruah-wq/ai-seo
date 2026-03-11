import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Send, CheckCircle2, AlertCircle, Loader2, ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ENDPOINTS = [
  {
    label: "POST /api/pages/batch",
    method: "POST",
    path: "/api/pages/batch",
    defaultBody: JSON.stringify(
      [
        {
          page_url: "https://worldfitness.com.au/",
          title: "Gym Equipment for Sale | World Fitness Australia",
          page_summary: "World Fitness Australia sells gym and fitness equipment.",
          primary_topics: ["Home gym equipment", "Commercial gym fit-outs"],
          prompt_id: "openai::https://worldfitness.com.au/::best gym equipment melbourne",
          topic_string: "Home gym equipment and packages | Commercial gym fit-outs",
          model: "openai",
          source_model: "openai",
          prompt: "best place to buy gym equipment in melbourne with a showroom",
          normalized_prompt: "best place to buy gym equipment in melbourne with a showroom",
          intent: "commercial",
          journey_stage: "consideration",
          confidence: 0.94,
        },
      ],
      null,
      2
    ),
  },
  {
    label: "POST /api/pages",
    method: "POST",
    path: "/api/pages",
    defaultBody: JSON.stringify(
      {
        page_url: "https://worldfitness.com.au/",
        title: "Gym Equipment for Sale | World Fitness Australia",
        page_summary: "World Fitness Australia sells gym and fitness equipment.",
        primary_topics: ["Home gym equipment", "Commercial gym fit-outs"],
        prompt_id: "openai::https://worldfitness.com.au/::cheap gym equipment sydney",
        model: "openai",
        source_model: "openai",
        prompt: "cheap gym equipment sydney",
        normalized_prompt: "cheap gym equipment sydney",
        intent: "commercial",
        journey_stage: "awareness",
        confidence: 0.88,
      },
      null,
      2
    ),
  },
  {
    label: "GET /api/pages",
    method: "GET",
    path: "/api/pages",
    defaultBody: "",
  },
  {
    label: "GET /api/prompts",
    method: "GET",
    path: "/api/prompts",
    defaultBody: "",
  },
];

type Status = "idle" | "loading" | "success" | "error";

export default function ApiTester() {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [body, setBody] = useState(ENDPOINTS[0].defaultBody);
  const [status, setStatus] = useState<Status>("idle");
  const [response, setResponse] = useState<{ status: number; data: unknown } | null>(null);
  const [bodyError, setBodyError] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);

  const selected = ENDPOINTS[selectedIdx];

  const handleEndpointChange = (val: string) => {
    const idx = parseInt(val);
    setSelectedIdx(idx);
    setBody(ENDPOINTS[idx].defaultBody);
    setStatus("idle");
    setResponse(null);
    setBodyError(null);
  };

  const handleSend = async () => {
    setBodyError(null);

    if (selected.method !== "GET" && body.trim()) {
      try {
        JSON.parse(body);
      } catch {
        setBodyError("Invalid JSON — please fix the request body before sending.");
        return;
      }
    }

    setStatus("loading");
    setResponse(null);

    try {
      const opts: RequestInit = {
        method: selected.method,
        headers: selected.method !== "GET" ? { "Content-Type": "application/json" } : {},
      };
      if (selected.method !== "GET" && body.trim()) {
        opts.body = body;
      }

      const res = await fetch(selected.path, opts);
      let data: unknown;
      try {
        data = await res.json();
      } catch {
        data = await res.text();
      }

      setResponse({ status: res.status, data });
      setStatus(res.ok ? "success" : "error");
    } catch (err) {
      setResponse({ status: 0, data: { error: err instanceof Error ? err.message : "Network error" } });
      setStatus("error");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="mb-10">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground mb-2">API Tester</h1>
          <p className="text-muted-foreground">Send requests to the API endpoints and inspect responses.</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-zinc-600 dark:text-zinc-400 mb-2 block">Endpoint</label>
            <Select value={String(selectedIdx)} onValueChange={handleEndpointChange}>
              <SelectTrigger data-testid="select-endpoint" className="h-11 rounded-xl bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENDPOINTS.map((ep, i) => (
                  <SelectItem key={i} value={String(i)}>
                    <span className={`font-mono text-xs mr-2 font-semibold ${ep.method === "GET" ? "text-blue-500" : "text-emerald-500"}`}>
                      {ep.method}
                    </span>
                    {ep.path}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selected.method !== "GET" && (
            <div>
              <label className="text-sm font-medium text-zinc-600 dark:text-zinc-400 mb-2 block">Request Body (JSON)</label>
              <Textarea
                data-testid="input-request-body"
                value={body}
                onChange={(e) => { setBody(e.target.value); setBodyError(null); }}
                rows={14}
                className="font-mono text-sm rounded-xl bg-white dark:bg-zinc-950 border-zinc-200 dark:border-zinc-800 resize-y"
                spellCheck={false}
              />
              {bodyError && (
                <p className="text-sm text-red-500 mt-1">{bodyError}</p>
              )}
            </div>
          )}

          <Button
            data-testid="button-send"
            onClick={handleSend}
            disabled={status === "loading"}
            className="w-full h-11 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 dark:text-black text-white font-medium"
          >
            {status === "loading" ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Send className="w-4 h-4 mr-2" />
            )}
            {status === "loading" ? "Sending..." : "Send Request"}
          </Button>
        </div>

        <AnimatePresence>
          {response && (
            <motion.div
              key="response"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.3 }}
              className="mt-8"
            >
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-center gap-2">
                    {status === "success" ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-500" />
                    )}
                    <span className="text-sm font-medium">
                      Response
                    </span>
                    <span data-testid="status-code" className={`text-xs font-mono px-2 py-0.5 rounded-full ${status === "success" ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400" : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"}`}>
                      {response.status}
                    </span>
                  </div>
                  <button
                    onClick={() => setShowRaw(!showRaw)}
                    className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
                  >
                    {showRaw ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    {showRaw ? "Collapse" : "Expand"}
                  </button>
                </div>
                <div className="bg-white dark:bg-zinc-950 p-4 overflow-auto max-h-[500px]">
                  <pre data-testid="response-body" className="text-xs font-mono text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap break-all">
                    {JSON.stringify(response.data, null, 2)}
                  </pre>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
