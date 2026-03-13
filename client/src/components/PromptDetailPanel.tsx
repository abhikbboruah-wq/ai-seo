import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { X, ExternalLink, Check, Minus, Loader2, ChevronDown } from "lucide-react";
import { SiAnthropic, SiGooglegemini, SiOpenai, SiPerplexity } from "react-icons/si";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, Legend,
} from "recharts";
import type { LlmResult } from "@shared/schema";

const AI_MODELS = [
  { id: "chatGPT", label: "ChatGPT", Icon: SiOpenai, color: "#10A37F" },
  { id: "claude", label: "Claude", Icon: SiAnthropic, color: "#D97757" },
  { id: "gemini", label: "Gemini", Icon: SiGooglegemini, color: "#4285F4" },
  { id: "perplexity", label: "Perplexity", Icon: SiPerplexity, color: "#1A1A2E" },
];

function getModelDef(llm: string) {
  return AI_MODELS.find(m => m.id === llm);
}

function formatDate(d: string | Date | null) {
  if (!d) return "--";
  const date = new Date(d);
  return date.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

interface PromptDetailPanelProps {
  promptText: string;
  results: LlmResult[];
  isRunning: boolean;
  onClose: () => void;
  onStop?: () => void;
}

export default function PromptDetailPanel({ promptText, results, isRunning, onClose, onStop }: PromptDetailPanelProps) {
  const [analyticsTab, setAnalyticsTab] = useState<"visibility" | "position" | "citation">("visibility");
  const [bottomTab, setBottomTab] = useState<"executions" | "citations">("executions");

  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") onClose();
  }, [onClose]);

  useEffect(() => {
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [handleEscape]);

  const allAnnotations = results.flatMap(r => {
    const anns = Array.isArray(r.annotations) ? r.annotations as { title: string; url: string }[] : [];
    return anns.map(a => ({ ...a, llm: r.llm, date: r.createdAt }));
  });

  const visibilityByDate = results
    .filter(r => r.createdAt)
    .map(r => ({
      date: new Date(r.createdAt!).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      timestamp: new Date(r.createdAt!).getTime(),
      visibility: r.responseText ? 100 : 0,
    }))
    .sort((a, b) => a.timestamp - b.timestamp);

  const byPlatform = AI_MODELS.map(m => {
    const platformResults = results.filter(r => r.llm === m.id);
    const total = platformResults.length;
    const mentioned = platformResults.filter(r => r.responseText).length;
    const visibility = total > 0 ? Math.round((mentioned / total) * 100) : 0;
    return { name: m.label, visibility, count: total, color: m.color, id: m.id };
  }).filter(p => p.count > 0);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" data-testid="prompt-detail-overlay">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/20"
        onClick={onClose}
        data-testid="prompt-detail-backdrop"
      />
      <motion.div
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="relative w-full max-w-[900px] bg-background border-l border-border shadow-2xl flex flex-col overflow-hidden"
        data-testid="prompt-detail-panel"
      >
          <div className="shrink-0 px-6 pt-5 pb-4 border-b border-border">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Prompt</p>
                <h2 className="text-lg font-semibold text-foreground leading-snug" data-testid="panel-prompt-text">{promptText}</h2>
                <p className="text-sm text-muted-foreground mt-1" data-testid="panel-execution-count">
                  {results.length} execution{results.length !== 1 ? "s" : ""}
                  {isRunning && (
                    <span className="inline-flex items-center gap-1 ml-2 text-blue-600 dark:text-blue-400">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Processing…
                      {onStop && (
                        <button onClick={onStop} className="ml-1 hover:text-blue-800 dark:hover:text-blue-300" data-testid="panel-stop-btn">
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  )}
                </p>
              </div>
              <button
                onClick={onClose}
                className="shrink-0 p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                data-testid="panel-close-btn"
              >
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>

            <div className="flex items-center gap-2 mt-4 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs border border-border rounded-md px-2.5 py-1.5 text-muted-foreground">
                Last 7 Days <ChevronDown className="w-3 h-3" />
              </span>
              <span className="text-xs text-muted-foreground">vs.</span>
              <span className="inline-flex items-center gap-1 text-xs border border-border rounded-md px-2.5 py-1.5 text-muted-foreground">
                Prev. Period <ChevronDown className="w-3 h-3" />
              </span>
              <span className="inline-flex items-center gap-1 text-xs border border-border rounded-md px-2.5 py-1.5 text-muted-foreground">
                Daily <ChevronDown className="w-3 h-3" />
              </span>
              <div className="flex-1" />
              <span className="inline-flex items-center gap-1 text-xs border border-border rounded-md px-2.5 py-1.5 text-muted-foreground">
                Platforms <ChevronDown className="w-3 h-3" />
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="px-6 pt-4">
              <div className="flex gap-0 border-b border-border mb-4">
                {(["visibility", "position", "citation"] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setAnalyticsTab(tab)}
                    className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                      analyticsTab === tab
                        ? "border-foreground text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                    data-testid={`analytics-tab-${tab}`}
                  >
                    {tab === "visibility" ? "Visibility" : tab === "position" ? "Average Position" : "Citation Share"}
                  </button>
                ))}
              </div>

              {analyticsTab === "visibility" && (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="border border-border rounded-lg p-4" data-testid="visibility-line-chart">
                    <p className="text-xs text-muted-foreground mb-1">Visibility Score</p>
                    <p className="text-2xl font-bold text-foreground mb-3">
                      {results.length > 0 ? `${Math.round(results.filter(r => r.responseText).length / results.length * 100)}%` : "--"}
                    </p>
                    {visibilityByDate.length > 0 ? (
                      <ResponsiveContainer width="100%" height={120}>
                        <LineChart data={visibilityByDate}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `${v}%`} />
                          <Tooltip formatter={(v: number) => `${v}%`} />
                          <Line type="monotone" dataKey="visibility" stroke="#2563eb" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-[120px] flex items-center justify-center text-xs text-muted-foreground">No data yet</div>
                    )}
                  </div>
                  <div className="border border-border rounded-lg p-4" data-testid="visibility-bar-chart">
                    <p className="text-xs text-muted-foreground mb-1">Visibility Score by Platform</p>
                    {byPlatform.length > 0 ? (
                      <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={byPlatform}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `${v}%`} />
                          <Tooltip formatter={(v: number) => `${v}%`} />
                          <Bar dataKey="visibility" radius={[4, 4, 0, 0]}>
                            {byPlatform.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                          <Legend
                            content={() => (
                              <div className="flex justify-center gap-3 mt-2">
                                {byPlatform.map(p => {
                                  const m = getModelDef(p.id);
                                  return m ? (
                                    <span key={p.id} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                      <m.Icon style={{ color: m.color }} className="w-3 h-3" />
                                    </span>
                                  ) : null;
                                })}
                              </div>
                            )}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-[160px] flex items-center justify-center text-xs text-muted-foreground">No data yet</div>
                    )}
                  </div>
                </div>
              )}

              {analyticsTab !== "visibility" && (
                <div className="h-[200px] flex items-center justify-center text-sm text-muted-foreground border border-border rounded-lg mb-6">
                  Coming soon
                </div>
              )}
            </div>

            <div className="px-6 pb-6">
              <div className="flex gap-0 border-b border-border mb-3">
                {(["executions", "citations"] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setBottomTab(tab)}
                    className={`px-3 py-2 text-sm font-medium border-b-2 transition-colors ${
                      bottomTab === tab
                        ? "border-foreground text-foreground"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                    data-testid={`bottom-tab-${tab}`}
                  >
                    {tab === "executions" ? "Executions" : "Citations"}
                  </button>
                ))}
              </div>

              {bottomTab === "executions" && (
                <div className="overflow-x-auto" data-testid="executions-table">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 pr-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Date</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Mentioned in Response</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Position</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Response</th>
                        <th className="text-left py-2 pl-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Platforms</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-muted-foreground">No executions yet</td>
                        </tr>
                      )}
                      {results.map(r => {
                        const model = getModelDef(r.llm);
                        const mentioned = !!r.responseText;
                        return (
                          <tr key={r.id} className="border-b border-zinc-100 dark:border-zinc-800/40" data-testid={`execution-row-${r.id}`}>
                            <td className="py-2.5 pr-3 text-sm text-foreground whitespace-nowrap">{formatDate(r.createdAt)}</td>
                            <td className="py-2.5 px-3">
                              {mentioned ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                                  <Check className="w-3.5 h-3.5" /> Mentioned
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-red-500 dark:text-red-400">
                                  <Minus className="w-3.5 h-3.5" /> Not mentioned
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-sm text-muted-foreground">--</td>
                            <td className="py-2.5 px-3 text-sm text-foreground max-w-[200px] truncate" title={r.responseText ?? ""}>
                              {r.responseText ? r.responseText.slice(0, 80) + (r.responseText.length > 80 ? "…" : "") : "--"}
                            </td>
                            <td className="py-2.5 pl-3">
                              {model ? (
                                <span className="inline-flex items-center gap-1.5 text-xs">
                                  <model.Icon style={{ color: model.color }} className="w-3.5 h-3.5" />
                                  <span className="text-foreground">{model.label}</span>
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">{r.llm}</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {bottomTab === "citations" && (
                <div data-testid="citations-list">
                  {allAnnotations.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">No citations found</p>
                  ) : (
                    <div className="space-y-2">
                      {allAnnotations.map((a, idx) => {
                        const model = getModelDef(a.llm);
                        return (
                          <div key={idx} className="flex items-center gap-3 py-2 border-b border-zinc-100 dark:border-zinc-800/40">
                            {model && <model.Icon style={{ color: model.color }} className="w-3.5 h-3.5 shrink-0" />}
                            <a
                              href={a.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex-1 text-sm text-blue-600 dark:text-blue-400 hover:underline truncate"
                              data-testid={`panel-citation-${idx}`}
                            >
                              <ExternalLink className="w-3 h-3 inline mr-1" />
                              {a.title}
                            </a>
                            <span className="text-xs text-muted-foreground shrink-0">{formatDate(a.date)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </motion.div>
    </div>
  );
}
