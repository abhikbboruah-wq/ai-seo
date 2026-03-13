import { useState, Fragment, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe, ExternalLink, AlertCircle, Loader2, FileText,
  Link2, Eye, MessageSquare, Search, Sparkles, ChevronRight, Play, Check, Settings, X,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Site, PageWithPrompts, Prompt, LlmResult } from "@shared/schema";
import { SiAnthropic, SiGooglegemini, SiOpenai, SiPerplexity } from "react-icons/si";
import PromptDetailPanel from "@/components/PromptDetailPanel";
import { getBrandName, computeMetrics, formatMetricNum, formatMetricPct } from "@/lib/brandUtils";

const AI_MODELS = [
  { id: "claude",    label: "Claude",    Icon: SiAnthropic,    color: "#D97757" },
  { id: "gemini",    label: "Gemini",    Icon: SiGooglegemini, color: "#4285F4" },
  { id: "chatGPT",   label: "ChatGPT",   Icon: SiOpenai,       color: "#10A37F" },
  { id: "perplexity",label: "Perplexity",Icon: SiPerplexity,   color: "#20808D" },
] as const;

type ModelId = typeof AI_MODELS[number]["id"];

function flagEmoji(code: string) {
  return code.toUpperCase().replace(/./g, c =>
    String.fromCodePoint(c.charCodeAt(0) + 127397)
  );
}

const COUNTRIES = [
  { code: "AU", name: "Australia" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "NZ", name: "New Zealand" },
  { code: "SG", name: "Singapore" },
  { code: "IN", name: "India" },
  { code: "DE", name: "Germany" },
  { code: "FR", name: "France" },
  { code: "JP", name: "Japan" },
  { code: "BR", name: "Brazil" },
  { code: "MX", name: "Mexico" },
  { code: "ZA", name: "South Africa" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "NG", name: "Nigeria" },
  { code: "PH", name: "Philippines" },
  { code: "ID", name: "Indonesia" },
  { code: "MY", name: "Malaysia" },
  { code: "TH", name: "Thailand" },
  { code: "KR", name: "South Korea" },
];

function CountryPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = COUNTRIES.find(c => c.code === value);

  useEffect(() => {
    function handle(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, []);

  return (
    <div ref={ref} className="relative" data-testid="select-country">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 h-10 px-3 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-background text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-300 dark:focus:ring-zinc-600 transition-colors"
      >
        {selected ? (
          <>
            <span className="text-xl leading-none">{flagEmoji(selected.code)}</span>
            <span className="flex-1 text-left">{selected.name}</span>
          </>
        ) : (
          <span className="flex-1 text-left text-muted-foreground">— Select a country —</span>
        )}
        <ChevronRight className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-90" : "rotate-0"}`} />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full max-h-64 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-700 bg-background shadow-lg">
          {COUNTRIES.map(c => (
            <button
              key={c.code}
              type="button"
              onClick={() => { onChange(c.code); setOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm text-left hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors ${value === c.code ? "bg-zinc-100 dark:bg-zinc-800 font-medium" : ""}`}
            >
              <span className="text-xl leading-none">{flagEmoji(c.code)}</span>
              <span>{c.name}</span>
              {value === c.code && <Check className="w-3.5 h-3.5 ml-auto text-foreground" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SettingsPanel({ site }: { site: Site }) {
  const { toast } = useToast();
  const [country, setCountry] = useState(site.country ?? "");

  const settingsMutation = useMutation({
    mutationFn: async (country: string) => {
      const res = await apiRequest("PATCH", `/api/sites/${site.id}/settings`, { country });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/sites", site.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/sites"] });
      toast({ title: "Settings saved" });
    },
    onError: () => toast({ title: "Failed to save settings", variant: "destructive" }),
  });

  return (
    <div className="max-w-lg">
      <h2 className="text-base font-semibold text-foreground mb-1">Project Settings</h2>
      <p className="text-sm text-muted-foreground mb-6">Configure settings for {site.domain}</p>

      <div className="rounded-xl border border-border bg-card p-6 space-y-5">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Target Country
          </label>
          <p className="text-xs text-muted-foreground mb-3">
            The country context used when running prompts and measuring AI visibility.
          </p>
          <CountryPicker value={country} onChange={setCountry} />
        </div>

        <div className="flex justify-end pt-2 border-t border-border">
          <Button
            size="sm"
            data-testid="button-save-settings"
            disabled={settingsMutation.isPending}
            onClick={() => settingsMutation.mutate(country)}
            className="gap-2"
          >
            {settingsMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
            Save settings
          </Button>
        </div>
      </div>
    </div>
  );
}

const TAB_CLASS =
  "rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 py-3 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground gap-2";

function EmptyState({ icon: Icon, text }: { icon: React.ElementType; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground">
      <Icon className="w-8 h-8 text-zinc-300 dark:text-zinc-700" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="ml-1 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 rounded px-1.5 py-0.5 font-mono">
      {children}
    </span>
  );
}

export default function SiteDetail() {
  const { id } = useParams<{ id: string }>();
  const [urlSearch, setUrlSearch] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [runningPrompts, setRunningPrompts] = useState<Set<string>>(new Set());
  const [runningTopics, setRunningTopics] = useState<Set<string>>(new Set());
  const [selectedPromptKeys, setSelectedPromptKeys] = useState<Set<string>>(new Set());
  const [modelPickerQueue, setModelPickerQueue] = useState<{ prompts: Prompt[]; topic: string } | null>(null);
  const [selectedModels, setSelectedModels] = useState<Set<ModelId>>(new Set());
  const [pendingJobs, setPendingJobs] = useState<Map<string, { jobId: string; prompts: string[] }>>(new Map());
  const [llmResultsMap, setLlmResultsMap] = useState<Map<string, LlmResult[]>>(new Map());
  const [selectedPromptText, setSelectedPromptText] = useState<string | null>(null);
  const pollingRef = useRef<Map<string, ReturnType<typeof setInterval>>>(new Map());
  const hydratedSiteRef = useRef<number | null>(null);

  function openModelPicker(prompts: Prompt | Prompt[], topic: string) {
    const arr = Array.isArray(prompts) ? prompts : [prompts];
    setModelPickerQueue({ prompts: arr, topic });
    setSelectedModels(new Set());
  }

  function togglePromptSelection(key: string) {
    setSelectedPromptKeys(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  function toggleTopicSelection(prompts: Prompt[]) {
    const keys = prompts.map(p => p.promptId ?? p.prompt);
    const allSelected = keys.every(k => selectedPromptKeys.has(k));
    setSelectedPromptKeys(prev => {
      const next = new Set(prev);
      if (allSelected) keys.forEach(k => next.delete(k));
      else keys.forEach(k => next.add(k));
      return next;
    });
  }

  function clearSelection() { setSelectedPromptKeys(new Set()); }

  function toggleModel(id: ModelId) {
    setSelectedModels(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAllModels() {
    if (selectedModels.size === AI_MODELS.length) {
      setSelectedModels(new Set());
    } else {
      setSelectedModels(new Set(AI_MODELS.map(m => m.id)));
    }
  }

  function toggleTopic(topic: string) {
    setExpandedTopics(prev => {
      const next = new Set(prev);
      next.has(topic) ? next.delete(topic) : next.add(topic);
      return next;
    });
  }
  const { toast } = useToast();

  const { data: site, isLoading, isError } = useQuery<Site>({
    queryKey: ["/api/sites", Number(id)],
    queryFn: async () => {
      const res = await fetch(`/api/sites/${id}`);
      if (!res.ok) throw new Error("Site not found");
      return res.json();
    },
  });

  const { data: allPages = [] } = useQuery<PageWithPrompts[]>({
    queryKey: ["/api/pages"],
    refetchInterval: isGenerating ? 3000 : false,
  });

  const generateMutation = useMutation({
    mutationFn: async (siteId: number) => {
      const res = await apiRequest("POST", `/api/sites/${siteId}/generate-prompts`);
      return res.json();
    },
    onSuccess: (data) => {
      setIsGenerating(true);
      toast({
        title: "Prompt generation started",
        description: `${data.total} URLs sent to the workflow. Processing now…`,
      });
    },
    onError: () => {
      toast({
        title: "Failed to start generation",
        description: "Could not trigger the prompt generation workflow.",
        variant: "destructive",
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (siteId: number) => {
      const res = await apiRequest("DELETE", `/api/sites/${siteId}/generate-prompts`);
      return res.json();
    },
    onSuccess: () => {
      setIsGenerating(false);
      toast({ title: "Generation stopped", description: "No more URLs will be sent." });
    },
  });

  async function runPrompt(prompt: Prompt, topic: string) {
    if (!site) return;
    const key = prompt.promptId ?? prompt.prompt;
    setRunningPrompts(prev => new Set(prev).add(key));
    try {
      await apiRequest("POST", `/api/sites/${site.id}/run-prompt`, {
        prompt: prompt.prompt,
        intent: prompt.intent,
        journey_stage: prompt.journeyStage,
        topic,
      });
      toast({ title: "Prompt sent", description: prompt.prompt.slice(0, 80) });
    } catch {
      toast({ title: "Failed to run prompt", variant: "destructive" });
    } finally {
      setRunningPrompts(prev => { const n = new Set(prev); n.delete(key); return n; });
    }
  }

  useEffect(() => {
    return () => {
      pollingRef.current.forEach(interval => clearInterval(interval));
    };
  }, []);

  // Bulk hydration: fetch result existence for all prompts once (for badge counts)
  useEffect(() => {
    if (!site || allPages.length === 0) return;
    if (hydratedSiteRef.current === site.id) return;
    const siteId = site.id;
    const pages = allPages.filter(p => {
      try { return new URL(p.pageUrl).hostname === site.domain; }
      catch { return p.pageUrl.includes(site.domain); }
    });
    const promptTexts = [...new Set(pages.flatMap(p => p.prompts).map(p => p.prompt))];
    if (promptTexts.length === 0) return;
    fetch('/api/llm-results/by-prompts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompts: promptTexts }),
    })
      .then(r => {
        if (!r.ok) throw new Error('fetch failed');
        return r.json();
      })
      .then((results: LlmResult[]) => {
        hydratedSiteRef.current = siteId;
        if (results.length === 0) return;
        const byPrompt = new Map<string, LlmResult[]>();
        for (const r of results) {
          const existing = byPrompt.get(r.prompt) || [];
          existing.push(r);
          byPrompt.set(r.prompt, existing);
        }
        setLlmResultsMap(prev => {
          const next = new Map(prev);
          byPrompt.forEach((val, key) => {
            const existing = next.get(key) || [];
            const existingIds = new Set(existing.map(e => e.id));
            const merged = [...existing, ...val.filter(v => !existingIds.has(v.id))];
            next.set(key, merged);
          });
          return next;
        });
      })
      .catch(() => {});
  }, [site, allPages]);

  // Fresh fetch: whenever the panel opens for a specific prompt, re-fetch its results
  useEffect(() => {
    if (!selectedPromptText) return;
    fetch('/api/llm-results/by-prompts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompts: [selectedPromptText] }),
    })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then((results: LlmResult[]) => {
        if (results.length === 0) return;
        setLlmResultsMap(prev => {
          const next = new Map(prev);
          const existingIds = new Set((prev.get(selectedPromptText) || []).map(e => e.id));
          const merged = [...(prev.get(selectedPromptText) || []), ...results.filter(v => !existingIds.has(v.id))];
          next.set(selectedPromptText, merged);
          return next;
        });
      })
      .catch(() => {});
  }, [selectedPromptText]);

  function startPolling(jobId: string, promptTexts: string[], expectedCount: number) {
    if (pollingRef.current.has(jobId)) return;
    const clearedPrompts = new Set<string>();

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/llm-results?job_id=${encodeURIComponent(jobId)}`);
        if (!res.ok) return;
        const results: LlmResult[] = await res.json();
        if (results.length === 0) return;

        const byPrompt = new Map<string, LlmResult[]>();
        for (const r of results) {
          const existing = byPrompt.get(r.prompt) || [];
          existing.push(r);
          byPrompt.set(r.prompt, existing);
        }

        setLlmResultsMap(prev => {
          const next = new Map(prev);
          byPrompt.forEach((val, key) => {
            const existing = next.get(key) || [];
            const existingIds = new Set(existing.map(e => e.id));
            const merged = [...existing, ...val.filter(v => !existingIds.has(v.id))];
            next.set(key, merged);
          });
          return next;
        });

        const newlyReady: string[] = [];
        for (const promptText of promptTexts) {
          if (!clearedPrompts.has(promptText) && byPrompt.has(promptText)) {
            clearedPrompts.add(promptText);
            newlyReady.push(promptText);
          }
        }

        if (newlyReady.length > 0) {
          setRunningPrompts(prev => {
            const n = new Set(prev);
            for (const pText of newlyReady) {
              const match = allPrompts.find(ap => ap.prompt === pText);
              if (match) n.delete(match.promptId ?? match.prompt);
            }
            return n;
          });
        }

        if (results.length >= expectedCount || clearedPrompts.size >= promptTexts.length) {
          clearInterval(interval);
          pollingRef.current.delete(jobId);
          setPendingJobs(prev => { const n = new Map(prev); n.delete(jobId); return n; });
        }
      } catch {
      }
    }, 3000);
    pollingRef.current.set(jobId, interval);
  }

  async function runPromptsWithModels(prompts: Prompt[], models: Set<ModelId>) {
    const keys = prompts.map(p => p.promptId ?? p.prompt);
    setRunningPrompts(prev => { const n = new Set(prev); keys.forEach(k => n.add(k)); return n; });
    try {
      const allSelected = models.size === AI_MODELS.length;
      const modelList = allSelected ? ["all"] : Array.from(models);
      const job_id = crypto.randomUUID();
      const promptTexts = prompts.map(p => p.prompt);
      const payload = modelList.flatMap(llm =>
        prompts.map(p => ({ llm, prompt: p.prompt, job_id, countryCode: site?.country ?? null }))
      );

      const res = await fetch("https://n8n-dev.toolsforscale.com/webhook/fetch-llm-response", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const expectedCount = allSelected ? promptTexts.length * AI_MODELS.length : promptTexts.length * modelList.length;
      setPendingJobs(prev => {
        const n = new Map(prev);
        n.set(job_id, { jobId: job_id, prompts: promptTexts });
        return n;
      });
      startPolling(job_id, promptTexts, expectedCount);

      toast({
        title: `${prompts.length} prompt${prompts.length > 1 ? "s" : ""} sent`,
        description: `Running on ${allSelected ? "all models" : Array.from(models).join(", ")}. Results will appear shortly…`,
      });
    } catch (err: any) {
      toast({ title: "Failed to run prompts", description: err?.message, variant: "destructive" });
      setRunningPrompts(prev => { const n = new Set(prev); keys.forEach(k => n.delete(k)); return n; });
    }
  }

  function stopPollingForJob(jobId: string) {
    const interval = pollingRef.current.get(jobId);
    if (interval) {
      clearInterval(interval);
      pollingRef.current.delete(jobId);
    }
  }

  function stopPrompt(promptKey: string, promptText: string) {
    setRunningPrompts(prev => {
      const n = new Set(prev);
      n.delete(promptKey);
      return n;
    });
    for (const [jobId, job] of pendingJobs.entries()) {
      if (job.prompts.includes(promptText)) {
        const remainingRunning = job.prompts.filter(p => {
          const match = allPrompts.find(ap => ap.prompt === p);
          const key = match ? (match.promptId ?? match.prompt) : p;
          return key !== promptKey && runningPrompts.has(key);
        });
        if (remainingRunning.length === 0) {
          stopPollingForJob(jobId);
          setPendingJobs(prev => { const n = new Map(prev); n.delete(jobId); return n; });
        }
        break;
      }
    }
  }

  async function runTopic(topic: string, prompts: Prompt[]) {
    if (!site) return;
    setRunningTopics(prev => new Set(prev).add(topic));
    try {
      await apiRequest("POST", `/api/sites/${site.id}/run-topic`, {
        topic,
        prompts: prompts.map(p => ({ prompt: p.prompt, intent: p.intent, journeyStage: p.journeyStage })),
      });
      toast({ title: "Topic queued", description: `${prompts.length} prompts sent for "${topic}"` });
    } catch {
      toast({ title: "Failed to run topic", variant: "destructive" });
    } finally {
      setRunningTopics(prev => { const n = new Set(prev); n.delete(topic); return n; });
    }
  }

  const sitePages = site
    ? allPages.filter(p => {
        try { return new URL(p.pageUrl).hostname === site.domain; }
        catch { return p.pageUrl.includes(site.domain); }
      })
    : [];

  const allPrompts: Prompt[] = sitePages.flatMap(p => p.prompts);

  const filteredUrls = site
    ? site.seedUrls.filter(u => u.toLowerCase().includes(urlSearch.toLowerCase()))
    : [];

  const topicGroups = allPrompts.reduce<Record<string, Prompt[]>>((acc, p) => {
    const key = p.topicString ?? "Uncategorised";
    (acc[key] = acc[key] || []).push(p);
    return acc;
  }, {});
  const topicEntries = Object.entries(topicGroups).sort((a, b) => b[1].length - a[1].length);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError || !site) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-muted-foreground">
        <AlertCircle className="w-8 h-8" />
        <p className="text-sm">Site not found.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="shrink-0 border-b border-border bg-background px-8 py-5"
      >
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={`https://www.google.com/s2/favicons?domain=${site.domain}&sz=64`}
              alt={site.domain}
              className="w-6 h-6"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-semibold text-foreground tracking-tight truncate" data-testid="site-detail-domain">
              {site.domain}
            </h1>
            <p className="text-sm text-muted-foreground" data-testid="site-detail-url-count">
              {site.totalUrls.toLocaleString()} URLs discovered
            </p>
          </div>
          {(() => {
            const total = site.seedUrls.length || site.totalUrls || 0;
            const covered = sitePages.filter(p => p.prompts.length > 0).length;
            const pct = total > 0 ? Math.round((covered / total) * 100) : 0;
            return (
              <div className="shrink-0 min-w-[220px]">
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Content Coverage</p>
                  <p className="text-xs text-muted-foreground font-mono">{pct}%</p>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mb-1.5">
                  <div
                    className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}
        </div>
      </motion.div>

      {/* Tabs */}
      <Tabs defaultValue="visibility" className="flex flex-col flex-1 overflow-hidden">
        <div className="shrink-0 border-b border-border px-8">
          <TabsList className="h-auto bg-transparent p-0 gap-0">
            <TabsTrigger value="visibility" data-testid="tab-visibility" className={TAB_CLASS}>
              <Eye className="w-3.5 h-3.5" />
              Visibility
            </TabsTrigger>
            <TabsTrigger value="prompts" data-testid="tab-prompts" className={TAB_CLASS}>
              <MessageSquare className="w-3.5 h-3.5" />
              Prompts
              <Badge>{allPrompts.length.toLocaleString()}</Badge>
            </TabsTrigger>
            <TabsTrigger value="queries" data-testid="tab-queries" className={TAB_CLASS}>
              <Search className="w-3.5 h-3.5" />
              Queries
              <Badge>{sitePages.length.toLocaleString()}</Badge>
            </TabsTrigger>
            <TabsTrigger value="urls" data-testid="tab-urls" className={TAB_CLASS}>
              <Link2 className="w-3.5 h-3.5" />
              Seed URLs
              <Badge>{site.seedUrls.length.toLocaleString()}</Badge>
            </TabsTrigger>
            <TabsTrigger value="pages" data-testid="tab-pages" className={TAB_CLASS}>
              <FileText className="w-3.5 h-3.5" />
              Pages
              <Badge>{sitePages.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings" className={TAB_CLASS}>
              <Settings className="w-3.5 h-3.5" />
              Settings
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Visibility tab */}
        <TabsContent value="visibility" className="flex-1 overflow-y-auto mt-0 p-8">
          <EmptyState icon={Eye} text="Visibility data coming soon." />
        </TabsContent>

        {/* Prompts tab */}
        <TabsContent value="prompts" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col">
          <div className="px-8 py-4 border-b border-border shrink-0 flex items-center gap-3">
            <div className="flex-1">
              <h2 className="text-base font-semibold text-foreground">Topics</h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {topicEntries.length} topics · {allPrompts.length} prompts
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {isGenerating && (
                <div className="flex items-center gap-2" data-testid="generation-progress">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{sitePages.length}</span>
                    {" / "}
                    <span>{site?.seedUrls.length ?? 0}</span>
                    {" processed"}
                  </span>
                  <button
                    onClick={() => site && cancelMutation.mutate(site.id)}
                    disabled={cancelMutation.isPending}
                    className="text-xs text-zinc-400 hover:text-red-500 dark:hover:text-red-400 transition-colors ml-1"
                    data-testid="button-stop-tracking"
                  >
                    {cancelMutation.isPending ? "Stopping…" : "Stop & Dismiss"}
                  </button>
                </div>
              )}
              <Button
                size="sm"
                data-testid="button-auto-generate"
                disabled={generateMutation.isPending || isGenerating}
                onClick={() => site && generateMutation.mutate(site.id)}
                className="gap-2"
              >
                {generateMutation.isPending
                  ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  : <Sparkles className="w-3.5 h-3.5" />
                }
                Auto generate prompts
              </Button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {topicEntries.length === 0 ? (
              <EmptyState icon={MessageSquare} text="No prompts generated yet." />
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-background border-b border-border">
                  <tr>
                    <th className="w-4 pl-4"></th>
                    <th className="w-6 pl-2"></th>
                    <th className="pl-2 pr-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Topic</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Visibility Rank</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Visibility Score</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Average Position</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Citation Share</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Citation Rank</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Executions</th>
                  </tr>
                </thead>
                <tbody>
                  {topicEntries.map(([topic, prompts], i) => {
                    const isExpanded = expandedTopics.has(topic);
                    return (
                      <Fragment key={topic}>
                        <tr
                          className="border-b-2 border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800/80 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors cursor-pointer select-none group"
                          onClick={() => toggleTopic(topic)}
                          data-testid={`topic-row-${i}`}
                        >
                          <td className="pl-4 py-3.5 border-l-[3px] border-l-zinc-400 dark:border-l-zinc-500">
                            <ChevronRight className={`w-3.5 h-3.5 text-foreground/70 transition-transform duration-150 ${isExpanded ? "rotate-90" : ""}`} />
                          </td>
                          <td className="pl-2 py-3.5" onClick={e => e.stopPropagation()}>
                            {(() => {
                              const topicKeys = prompts.map(p => p.promptId ?? p.prompt);
                              const allChecked = topicKeys.length > 0 && topicKeys.every(k => selectedPromptKeys.has(k));
                              const someChecked = topicKeys.some(k => selectedPromptKeys.has(k));
                              return (
                                <input
                                  type="checkbox"
                                  checked={allChecked}
                                  ref={el => { if (el) el.indeterminate = someChecked && !allChecked; }}
                                  onChange={() => toggleTopicSelection(prompts)}
                                  className="w-3.5 h-3.5 rounded accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                                  data-testid={`checkbox-topic-${i}`}
                                />
                              );
                            })()}
                          </td>
                          <td className="pl-2 pr-4 py-3.5">
                            <p className="text-sm font-semibold text-foreground">{topic}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{prompts.length} prompts</p>
                          </td>
                          {(() => {
                            const allResults = prompts.flatMap(p => llmResultsMap.get(p.prompt) ?? []);
                            const brand = getBrandName(site?.domain ?? "");
                            const m = computeMetrics(allResults, brand, site?.domain ?? "");
                            return (
                              <>
                                <td className="px-4 py-3.5 text-sm font-medium text-foreground/80" data-testid={`topic-vis-rank-${i}`}>{formatMetricNum(m.visibilityRank)}</td>
                                <td className="px-4 py-3.5 text-sm font-medium text-foreground/80" data-testid={`topic-vis-score-${i}`}>{formatMetricPct(m.visibilityScore)}</td>
                                <td className="px-4 py-3.5 text-sm font-medium text-foreground/80" data-testid={`topic-avg-pos-${i}`}>{formatMetricNum(m.avgPosition)}</td>
                                <td className="px-4 py-3.5 text-sm font-medium text-foreground/80" data-testid={`topic-cit-share-${i}`}>{formatMetricPct(m.citationShare)}</td>
                                <td className="px-4 py-3.5 text-sm font-medium text-foreground/80" data-testid={`topic-cit-rank-${i}`}>{formatMetricNum(m.citationRank)}</td>
                              </>
                            );
                          })()}
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-3">
                              <button
                                onClick={e => { e.stopPropagation(); runTopic(topic, prompts); }}
                                disabled={runningTopics.has(topic)}
                                data-testid={`button-run-topic-${i}`}
                                className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40"
                                title="Run all prompts in this topic"
                              >
                                {runningTopics.has(topic)
                                  ? <Loader2 className="w-3 h-3 animate-spin" />
                                  : <Play className="w-3 h-3" />
                                }
                                Run all
                              </button>
                              <span className="text-sm font-semibold text-foreground">
                                {prompts.reduce((sum, p) => sum + (llmResultsMap.get(p.prompt)?.length ?? 0), 0)}
                              </span>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && prompts.map((prompt, j) => {
                          const promptKey = prompt.promptId ?? prompt.prompt;
                          const isRunning = runningPrompts.has(promptKey);
                          const isChecked = selectedPromptKeys.has(promptKey);
                          return (
                            <Fragment key={prompt.id}>
                            <tr
                              className={`border-b border-zinc-100/80 dark:border-zinc-800/30 transition-colors cursor-pointer ${
                                isRunning
                                  ? "bg-blue-50/60 dark:bg-blue-950/20"
                                  : isChecked
                                  ? "bg-zinc-100/80 dark:bg-zinc-800/40"
                                  : "bg-zinc-50 dark:bg-zinc-900/20 hover:bg-zinc-100/60 dark:hover:bg-zinc-800/30"
                              }`}
                              onClick={() => setSelectedPromptText(prompt.prompt)}
                              data-testid={`prompt-row-${i}-${j}`}
                            >
                              <td className="pl-4 py-2.5 border-l-[3px] border-l-zinc-200 dark:border-l-zinc-700/60">
                                <button
                                  onClick={(e) => { e.stopPropagation(); openModelPicker(prompt, topic); }}
                                  disabled={isRunning}
                                  data-testid={`button-run-prompt-${i}-${j}`}
                                  className="flex items-center justify-center w-5 h-5 rounded-full text-muted-foreground hover:text-foreground hover:bg-zinc-200 dark:hover:bg-zinc-700 disabled:opacity-40 transition-colors"
                                  title="Run this prompt"
                                >
                                  {isRunning
                                    ? <Loader2 className="w-3 h-3 animate-spin text-blue-500" />
                                    : <Play className="w-3 h-3" />
                                  }
                                </button>
                              </td>
                              <td className="pl-2 py-2.5">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onClick={e => e.stopPropagation()}
                                  onChange={() => togglePromptSelection(promptKey)}
                                  className="w-3.5 h-3.5 rounded accent-zinc-900 dark:accent-zinc-100 cursor-pointer"
                                  data-testid={`checkbox-prompt-${i}-${j}`}
                                />
                              </td>
                              <td className="pl-6 pr-4 py-2.5">
                                <p className={`text-sm font-normal ${isRunning ? "text-foreground" : "text-muted-foreground"}`}>{prompt.prompt}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  {prompt.intent && (
                                    <span className="text-xs text-muted-foreground capitalize bg-zinc-100 dark:bg-zinc-800 rounded px-1.5 py-0.5">{prompt.intent}</span>
                                  )}
                                  {prompt.journeyStage && (
                                    <span className="text-xs text-muted-foreground capitalize bg-zinc-100 dark:bg-zinc-800 rounded px-1.5 py-0.5">{prompt.journeyStage}</span>
                                  )}
                                </div>
                              </td>
                              {(() => {
                                const promptResults = llmResultsMap.get(prompt.prompt) ?? [];
                                const brand = getBrandName(site?.domain ?? "");
                                const m = computeMetrics(promptResults, brand, site?.domain ?? "");
                                return (
                                  <>
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground" data-testid={`prompt-vis-rank-${i}-${j}`}>{formatMetricNum(m.visibilityRank)}</td>
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground" data-testid={`prompt-vis-score-${i}-${j}`}>{formatMetricPct(m.visibilityScore)}</td>
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground" data-testid={`prompt-avg-pos-${i}-${j}`}>{formatMetricNum(m.avgPosition)}</td>
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground" data-testid={`prompt-cit-share-${i}-${j}`}>{formatMetricPct(m.citationShare)}</td>
                                    <td className="px-4 py-2.5 text-xs text-muted-foreground" data-testid={`prompt-cit-rank-${i}-${j}`}>{formatMetricNum(m.citationRank)}</td>
                                  </>
                                );
                              })()}
                              <td className="px-4 py-2.5 text-right">
                                {isRunning && (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/40 rounded-full pl-2.5 pr-1 py-1">
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    Processing…
                                    <button
                                      onClick={(e) => { e.stopPropagation(); stopPrompt(promptKey, prompt.prompt); }}
                                      data-testid={`button-stop-prompt-${i}-${j}`}
                                      className="ml-0.5 flex items-center justify-center w-4 h-4 rounded-full hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors"
                                      title="Stop execution"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </span>
                                )}
                                {!isRunning && llmResultsMap.has(prompt.prompt) && (
                                  <span
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/30 rounded-full px-2.5 py-1 whitespace-nowrap"
                                    data-testid={`results-badge-${i}-${j}`}
                                  >
                                    <Check className="w-3 h-3" />
                                    {llmResultsMap.get(prompt.prompt)!.length} result{llmResultsMap.get(prompt.prompt)!.length > 1 ? "s" : ""}
                                  </span>
                                )}
                              </td>
                            </tr>
                            </Fragment>
                          );
                        })}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* Floating multi-select action bar */}
          {selectedPromptKeys.size > 0 && (
            <div className="shrink-0 border-t border-border bg-background px-8 py-3 flex items-center gap-4">
              <span className="text-sm font-medium text-foreground">
                {selectedPromptKeys.size} prompt{selectedPromptKeys.size > 1 ? "s" : ""} selected
              </span>
              <button
                onClick={clearSelection}
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Clear
              </button>
              <div className="flex-1" />
              <Button
                size="sm"
                data-testid="button-run-selected"
                className="gap-2"
                onClick={() => {
                  const selected = allPrompts.filter(p => selectedPromptKeys.has(p.promptId ?? p.prompt));
                  openModelPicker(selected, "");
                }}
              >
                <Play className="w-3.5 h-3.5" />
                Run {selectedPromptKeys.size} prompt{selectedPromptKeys.size > 1 ? "s" : ""}
              </Button>
            </div>
          )}
        </TabsContent>

        {/* Queries tab */}
        <TabsContent value="queries" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col">
          <div className="flex-1 overflow-y-auto">
            {sitePages.length === 0 ? (
              <EmptyState icon={Search} text="No queries available yet." />
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-background border-b border-border">
                  <tr>
                    <th className="pl-8 pr-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Page</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Topics</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-24">Prompts</th>
                  </tr>
                </thead>
                <tbody>
                  {sitePages.map((page, i) => (
                    <tr
                      key={page.id}
                      className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                      data-testid={`query-row-${i}`}
                    >
                      <td className="pl-8 pr-4 py-3 max-w-xs">
                        <p className="text-sm font-medium text-foreground truncate">{page.title ?? page.pageUrl}</p>
                        <p className="text-xs text-muted-foreground font-mono truncate mt-0.5">{page.pageUrl}</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(page.primaryTopics ?? []).slice(0, 4).map(topic => (
                            <span key={topic} className="text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded-full px-2 py-0.5">
                              {topic}
                            </span>
                          ))}
                          {(page.primaryTopics ?? []).length > 4 && (
                            <span className="text-xs text-muted-foreground">+{(page.primaryTopics ?? []).length - 4}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{page.prompts.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </TabsContent>

        {/* Seed URLs tab */}
        <TabsContent value="urls" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col">
          <div className="px-8 py-4 border-b border-border shrink-0">
            <input
              type="text"
              placeholder="Filter URLs…"
              value={urlSearch}
              onChange={e => setUrlSearch(e.target.value)}
              data-testid="input-url-filter"
              className="w-full max-w-sm h-9 px-3 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-zinc-300 dark:focus:ring-zinc-600"
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {filteredUrls.length === 0 ? (
              <EmptyState icon={Globe} text={urlSearch ? "No URLs match your filter." : "No URLs discovered yet."} />
            ) : (
              <table className="w-full">
                <tbody>
                  {filteredUrls.map((url, i) => (
                    <tr
                      key={url}
                      className="group border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                      data-testid={`url-row-${i}`}
                    >
                      <td className="pl-8 pr-4 py-2.5 w-12 text-zinc-400 text-xs font-mono select-none">{i + 1}</td>
                      <td className="py-2.5 pr-4 text-sm text-zinc-700 dark:text-zinc-300 font-mono">{url}</td>
                      <td className="py-2.5 pr-8 w-10 text-right">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex"
                          data-testid={`url-link-${i}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </TabsContent>

        {/* Pages tab */}
        <TabsContent value="pages" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col">
          <div className="flex-1 overflow-y-auto">
            {sitePages.length === 0 ? (
              <EmptyState icon={FileText} text="No pages processed yet." />
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-background border-b border-border">
                  <tr>
                    <th className="pl-8 pr-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Page</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Prompts</th>
                  </tr>
                </thead>
                <tbody>
                  {sitePages.map((page, i) => (
                    <tr
                      key={page.id}
                      className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                      data-testid={`page-row-${i}`}
                    >
                      <td className="pl-8 pr-4 py-3">
                        <p className="text-sm font-medium text-foreground truncate max-w-xl">{page.title ?? page.pageUrl}</p>
                        <p className="text-xs text-muted-foreground font-mono truncate max-w-xl mt-0.5">{page.pageUrl}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{page.prompts.length}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </TabsContent>

        {/* Settings tab */}
        <TabsContent value="settings" className="flex-1 overflow-y-auto mt-0 p-8">
          <SettingsPanel site={site} />
        </TabsContent>

      </Tabs>

      {/* Model Picker Modal */}
      <Dialog open={!!modelPickerQueue} onOpenChange={open => { if (!open) setModelPickerQueue(null); }}>
        <DialogContent className="max-w-md" data-testid="model-picker-modal">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">
              {modelPickerQueue && modelPickerQueue.prompts.length > 1
                ? `Run ${modelPickerQueue.prompts.length} prompts`
                : "Run Prompt"}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground line-clamp-2 mt-1">
              {modelPickerQueue && modelPickerQueue.prompts.length === 1
                ? modelPickerQueue.prompts[0].prompt
                : modelPickerQueue && `${modelPickerQueue.prompts.length} prompts selected`}
            </DialogDescription>
          </DialogHeader>

          <div className="mt-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Select AI models</p>

            <div className="grid grid-cols-2 gap-2">
              {AI_MODELS.map(({ id, label, Icon, color }) => {
                const selected = selectedModels.has(id);
                return (
                  <button
                    key={id}
                    onClick={() => toggleModel(id)}
                    data-testid={`model-option-${id}`}
                    className={`relative flex items-center gap-3 px-4 py-3 rounded-xl border-2 transition-all text-left ${
                      selected
                        ? "border-zinc-900 dark:border-zinc-100 bg-zinc-50 dark:bg-zinc-900"
                        : "border-zinc-100 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-600 bg-white dark:bg-zinc-950"
                    }`}
                  >
                    <Icon style={{ color }} className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-medium text-foreground">{label}</span>
                    {selected && (
                      <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 text-white dark:text-zinc-900" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              onClick={toggleAllModels}
              data-testid="model-select-all"
              className="mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-zinc-200 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors text-sm text-muted-foreground hover:text-foreground"
            >
              {selectedModels.size === AI_MODELS.length ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Deselect all
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Select all
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 mt-2 pt-4 border-t border-border">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setModelPickerQueue(null)}
              data-testid="model-picker-cancel"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={selectedModels.size === 0}
              data-testid="model-picker-run"
              onClick={() => {
                if (!modelPickerQueue) return;
                runPromptsWithModels(modelPickerQueue.prompts, selectedModels);
                clearSelection();
                setModelPickerQueue(null);
              }}
              className="gap-2"
            >
              <Play className="w-3.5 h-3.5" />
              Run {selectedModels.size > 0 ? `on ${selectedModels.size} model${selectedModels.size > 1 ? "s" : ""}` : ""}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AnimatePresence>
      {selectedPromptText && (
        <PromptDetailPanel
          promptText={selectedPromptText}
          results={llmResultsMap.get(selectedPromptText) ?? []}
          isRunning={(() => {
            const match = allPrompts.find(ap => ap.prompt === selectedPromptText);
            return match ? runningPrompts.has(match.promptId ?? match.prompt) : false;
          })()}
          onClose={() => setSelectedPromptText(null)}
          onStop={(() => {
            const match = allPrompts.find(ap => ap.prompt === selectedPromptText);
            if (!match) return undefined;
            const key = match.promptId ?? match.prompt;
            return runningPrompts.has(key) ? () => stopPrompt(key, selectedPromptText) : undefined;
          })()}
          siteDomain={site?.domain ?? ""}
          country={site?.country ?? null}
        />
      )}
      </AnimatePresence>

    </div>
  );
}

