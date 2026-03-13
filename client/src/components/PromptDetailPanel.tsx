import { useState, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import { motion } from "framer-motion";
import { X, ExternalLink, Check, Minus, Loader2, ChevronDown, ChevronRight, Download, ArrowLeft, Search } from "lucide-react";
import { SiAnthropic, SiGooglegemini, SiOpenai, SiPerplexity } from "react-icons/si";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, Legend,
} from "recharts";
import type { LlmResult } from "@shared/schema";
import { extractDomain, getBrandName, buildFlexiblePattern, getBrandMentionInfo, getFirstMentionListPosition, getUniqueAnnotationDomains } from "@/lib/brandUtils";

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

const COUNTRY_FLAGS: Record<string, string> = {
  AU: "🇦🇺", US: "🇺🇸", GB: "🇬🇧", CA: "🇨🇦", NZ: "🇳🇿", IN: "🇮🇳", SG: "🇸🇬", DE: "🇩🇪", FR: "🇫🇷",
};
const COUNTRY_NAMES: Record<string, string> = {
  AU: "Australia", US: "United States", GB: "United Kingdom", CA: "Canada", NZ: "New Zealand",
  IN: "India", SG: "Singapore", DE: "Germany", FR: "France",
};

function highlightBrandInMarkdown(text: string, brand: string, siteDomain: string): string {
  if (!text) return text;
  const terms = [brand, siteDomain.replace(/^www\./, "")].filter(Boolean);
  let result = text;
  for (const term of terms) {
    const pattern = buildFlexiblePattern(term);
    result = result.replace(
      new RegExp(`(${pattern})`, "gi"),
      '<mark class="bg-yellow-200 dark:bg-yellow-700/60 rounded px-0.5">$1</mark>'
    );
  }
  return result;
}

interface ExecutionDetailViewProps {
  result: LlmResult;
  brand: string;
  siteDomain: string;
  country: string | null;
  onBack: () => void;
  onClose: () => void;
}

function ExecutionDetailView({ result, brand, siteDomain, country, onBack, onClose }: ExecutionDetailViewProps) {
  const [responseOpen, setResponseOpen] = useState(true);
  const [citationsOpen, setCitationsOpen] = useState(true);
  const model = getModelDef(result.llm);
  const annotations = Array.isArray(result.annotations) ? result.annotations as { title: string; url: string }[] : [];
  const uniqueAnnotations = annotations.filter((a, i, arr) => arr.findIndex(x => extractDomain(x.url) === extractDomain(a.url)) === i);
  const fanOutQueries = Array.isArray(result.fanOutQueries) ? result.fanOutQueries : [];
  const mentionInfo = getBrandMentionInfo(result.responseText, brand, siteDomain);
  const brandMentioned = mentionInfo.mentioned;

  function handleExport() {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `execution-${result.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="shrink-0 px-6 pt-4 pb-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
            data-testid="execution-back-btn"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 text-xs font-medium bg-emerald-600 text-white rounded-md px-3 py-1.5 hover:bg-emerald-700 transition-colors"
              data-testid="execution-export-btn"
            >
              <Download className="w-3 h-3" /> Export
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              data-testid="execution-close-btn"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Prompt Execution</p>
        <h1 className="text-lg font-semibold text-foreground leading-snug" data-testid="execution-prompt-text">{result.prompt}</h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="px-6 py-5 space-y-4">
          <div className="flex items-center gap-6 text-sm">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Properties</span>
            </div>
            {model && (
              <span className="inline-flex items-center gap-1.5">
                <model.Icon style={{ color: model.color }} className="w-4 h-4" />
                <span className="font-medium text-foreground">{model.label}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              📅 {formatDate(result.createdAt)}
            </span>
            {country && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                {COUNTRY_FLAGS[country] || "🌐"} {COUNTRY_NAMES[country] || country}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Visibility</span>
            {mentionInfo.mentioned ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                <Check className="w-4 h-4 p-0.5 bg-emerald-500 text-white rounded-full" />
                {brand} is {mentionInfo.position}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-red-500 dark:text-red-400 font-medium">
                <Minus className="w-4 h-4" /> Not mentioned
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-sm flex-wrap">
            <span className="text-muted-foreground">Mentions</span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1 border ${
              brandMentioned
                ? "bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                : "bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-500"
            }`} data-testid="mention-brand-badge">
              {brandMentioned && <Check className="w-3 h-3" />}
              {brand}
            </span>
            {uniqueAnnotations.map((a, i) => {
              const domain = extractDomain(a.url);
              return (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 text-xs font-medium rounded-full px-3 py-1 border bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400"
                  data-testid={`mention-badge-${i}`}
                >
                  <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=16`} alt="" className="w-3.5 h-3.5 rounded-sm" />
                  {domain}
                </span>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Search Queries</span>
            <span className="text-foreground">
              {fanOutQueries.length > 0 ? fanOutQueries.join(", ") : "n/a"}
            </span>
          </div>

          <div className="border-t border-border pt-4">
            <button
              onClick={() => setResponseOpen(!responseOpen)}
              className="flex items-center gap-2 text-sm font-medium text-foreground mb-3 hover:text-muted-foreground transition-colors"
              data-testid="toggle-response"
            >
              Response {responseOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {responseOpen && (
              <div className="prose prose-sm dark:prose-invert max-w-none" data-testid="execution-response-text">
                {result.responseText ? (
                  <ReactMarkdown rehypePlugins={[rehypeRaw]}>
                    {highlightBrandInMarkdown(result.responseText, brand, siteDomain)}
                  </ReactMarkdown>
                ) : (
                  <p className="text-muted-foreground italic">No response text available</p>
                )}
              </div>
            )}
          </div>

          <div className="border-t border-border pt-4">
            <button
              onClick={() => setCitationsOpen(!citationsOpen)}
              className="flex items-center gap-2 text-sm font-medium text-foreground mb-3 hover:text-muted-foreground transition-colors"
              data-testid="toggle-citations"
            >
              Citations {citationsOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {citationsOpen && (
              <div>
                {annotations.length === 0 ? (
                  <p className="text-sm text-muted-foreground italic">No citations</p>
                ) : (
                  <div className="grid grid-cols-2 gap-3" data-testid="execution-citations-grid">
                    {annotations.map((a, idx) => {
                      const domain = extractDomain(a.url);
                      return (
                        <a
                          key={idx}
                          href={a.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block border border-border rounded-lg p-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors group"
                          data-testid={`execution-citation-${idx}`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <img src={`https://www.google.com/s2/favicons?domain=${domain}&sz=16`} alt="" className="w-4 h-4 rounded-sm" />
                            <span className="text-xs text-muted-foreground">{domain}</span>
                          </div>
                          <p className="text-sm font-medium text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 line-clamp-2">
                            {a.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1 truncate">{a.url}</p>
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

interface PromptDetailPanelProps {
  promptText: string;
  results: LlmResult[];
  isRunning: boolean;
  onClose: () => void;
  onStop?: () => void;
  siteDomain: string;
  country: string | null;
}

export default function PromptDetailPanel({ promptText, results, isRunning, onClose, onStop, siteDomain, country }: PromptDetailPanelProps) {
  const [analyticsTab, setAnalyticsTab] = useState<"visibility" | "position" | "citation">("visibility");
  const [bottomTab, setBottomTab] = useState<"executions" | "citations">("executions");
  const [selectedExecution, setSelectedExecution] = useState<LlmResult | null>(null);

  const brand = siteDomain ? getBrandName(siteDomain) : "";

  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (selectedExecution) {
        setSelectedExecution(null);
      } else {
        onClose();
      }
    }
  }, [onClose, selectedExecution]);

  useEffect(() => {
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [handleEscape]);

  const allAnnotations = results.flatMap(r => {
    const anns = Array.isArray(r.annotations) ? r.annotations as { title: string; url: string }[] : [];
    return anns.map(a => ({ ...a, llm: r.llm, date: r.createdAt }));
  });

  const isMentioned = (r: LlmResult) => getBrandMentionInfo(r.responseText, brand, siteDomain).mentioned;

  const visibilityByDate = results
    .filter(r => r.createdAt)
    .map(r => ({
      date: new Date(r.createdAt!).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      timestamp: new Date(r.createdAt!).getTime(),
      visibility: isMentioned(r) ? 100 : 0,
    }))
    .sort((a, b) => a.timestamp - b.timestamp);

  const byPlatform = AI_MODELS.map(m => {
    const platformResults = results.filter(r => r.llm === m.id);
    const total = platformResults.length;
    const mentioned = platformResults.filter(r => isMentioned(r)).length;
    const visibility = total > 0 ? Math.round((mentioned / total) * 100) : 0;
    return { name: m.label, visibility, count: total, color: m.color, id: m.id };
  }).filter(p => p.count > 0);

  const positionByDate = results
    .filter(r => r.createdAt)
    .map(r => {
      const pos = getFirstMentionListPosition(r.responseText ?? null, brand, siteDomain);
      if (pos === null) return null;
      return {
        date: new Date(r.createdAt!).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
        timestamp: new Date(r.createdAt!).getTime(),
        position: pos,
      };
    })
    .filter((d): d is { date: string; timestamp: number; position: number } => d !== null)
    .sort((a, b) => a.timestamp - b.timestamp);

  const positionByPlatform = AI_MODELS.map(m => {
    const platformResults = results.filter(r => r.llm === m.id);
    const positions = platformResults
      .map(r => getFirstMentionListPosition(r.responseText ?? null, brand, siteDomain))
      .filter((p): p is number => p !== null);
    const avgPos = positions.length > 0
      ? Math.round(positions.reduce((a, b) => a + b, 0) / positions.length * 10) / 10
      : null;
    return { name: m.label, position: avgPos, count: platformResults.length, color: m.color, id: m.id };
  }).filter(p => p.count > 0 && p.position !== null);

  const overallAvgPosition = positionByDate.length > 0
    ? Math.round(positionByDate.reduce((sum, r) => sum + r.position, 0) / positionByDate.length * 10) / 10
    : null;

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
        {selectedExecution ? (
          <ExecutionDetailView
            result={selectedExecution}
            brand={brand}
            siteDomain={siteDomain || ""}
            country={country ?? null}
            onBack={() => setSelectedExecution(null)}
            onClose={onClose}
          />
        ) : (
          <>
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
                      {results.length > 0 ? `${Math.round(results.filter(r => isMentioned(r)).length / results.length * 100)}%` : "--"}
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

              {analyticsTab === "position" && (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="border border-border rounded-lg p-4" data-testid="position-line-chart">
                    <p className="text-xs text-muted-foreground mb-1">Average Position <span className="opacity-60">(lower is better)</span></p>
                    <p className="text-2xl font-bold text-foreground mb-3">
                      {overallAvgPosition !== null ? `#${Number.isInteger(overallAvgPosition) ? overallAvgPosition : overallAvgPosition.toFixed(1)}` : "--"}
                    </p>
                    {positionByDate.length > 0 ? (
                      <ResponsiveContainer width="100%" height={120}>
                        <LineChart data={positionByDate}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                          <YAxis reversed domain={[1, "auto"]} allowDecimals={false} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `#${v}`} />
                          <Tooltip formatter={(v: number) => [`#${v}`, "Position"]} />
                          <Line type="monotone" dataKey="position" stroke="#8b5cf6" strokeWidth={2} dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-[120px] flex items-center justify-center text-xs text-muted-foreground">No data yet</div>
                    )}
                  </div>
                  <div className="border border-border rounded-lg p-4" data-testid="position-bar-chart">
                    <p className="text-xs text-muted-foreground mb-1">Average Position by Platform</p>
                    {positionByPlatform.length > 0 ? (
                      <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={positionByPlatform}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <YAxis reversed domain={[1, "auto"]} allowDecimals={false} tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" tickFormatter={v => `#${v}`} />
                          <Tooltip formatter={(v: number) => [`#${Number.isInteger(v as number) ? v : (v as number).toFixed(1)}`, "Avg Position"]} />
                          <Bar dataKey="position" radius={[4, 4, 0, 0]}>
                            {positionByPlatform.map((entry, idx) => (
                              <Cell key={idx} fill={entry.color} />
                            ))}
                          </Bar>
                          <Legend
                            content={() => (
                              <div className="flex justify-center gap-3 mt-2">
                                {positionByPlatform.map(p => {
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

              {analyticsTab === "citation" && (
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
                        <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">All Mentions</th>
                        <th className="text-left py-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Response</th>
                        <th className="text-left py-2 pl-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">Platforms</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-8 text-center text-muted-foreground">No executions yet</td>
                        </tr>
                      )}
                      {results.map(r => {
                        const model = getModelDef(r.llm);
                        const mentioned = getBrandMentionInfo(r.responseText, brand, siteDomain).mentioned;
                        const position = getFirstMentionListPosition(r.responseText, brand, siteDomain);
                        return (
                          <tr
                            key={r.id}
                            className="border-b border-zinc-100 dark:border-zinc-800/40 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/30 transition-colors"
                            onClick={() => setSelectedExecution(r)}
                            data-testid={`execution-row-${r.id}`}
                          >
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
                            <td className="py-2.5 px-3 text-sm text-muted-foreground">{position != null ? `#${position}` : "--"}</td>
                            <td className="py-2.5 px-3" data-testid={`mentions-cell-${r.id}`}>
                              {(() => {
                                const domains = getUniqueAnnotationDomains(r.annotations);
                                if (domains.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
                                const MAX_SHOWN = 4;
                                const shown = domains.slice(0, MAX_SHOWN);
                                const overflow = domains.length - MAX_SHOWN;
                                return (
                                  <span className="inline-flex items-center gap-1">
                                    {shown.map(d => (
                                      <img
                                        key={d.domain}
                                        src={d.faviconUrl}
                                        alt={d.domain}
                                        title={d.domain}
                                        className="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 object-contain"
                                        onError={e => {
                                          const el = e.currentTarget;
                                          el.style.display = "none";
                                          const fb = document.createElement("span");
                                          fb.className = "inline-flex items-center justify-center w-5 h-5 rounded-full bg-zinc-200 dark:bg-zinc-700 text-[10px] font-medium text-muted-foreground";
                                          fb.textContent = d.initial;
                                          fb.title = d.domain;
                                          el.parentElement?.insertBefore(fb, el);
                                        }}
                                      />
                                    ))}
                                    {overflow > 0 && (
                                      <span className="inline-flex items-center justify-center h-5 px-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-[10px] font-medium text-muted-foreground">
                                        +{overflow}
                                      </span>
                                    )}
                                  </span>
                                );
                              })()}
                            </td>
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
          </>
        )}
        </motion.div>
    </div>
  );
}
