import { useState, useEffect, useRef, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  Activity, Globe, Server, CheckCircle2, AlertCircle, Link2, Loader2,
} from "lucide-react";

import { optimizeRequestSchema, type OptimizeRequest, type Site } from "@shared/schema";
import { api } from "@shared/routes";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form, FormControl, FormField, FormItem, FormLabel, FormMessage,
} from "@/components/ui/form";

type StepStatus = "idle" | "running" | "done" | "error";

interface Step {
  id: string;
  label: string;
  description: string;
  status: StepStatus;
  detail?: string;
}

interface PersistedState {
  domain: string;
  steps: Step[];
  startTime: number;
}

const STORAGE_KEY = "site_registration_state";
const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;
const SESSION_EXPIRY_MS = 10 * 60 * 1000; // treat sessions older than 10 min as stale

function loadPersistedState(): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const state = JSON.parse(raw) as PersistedState;
    if (Date.now() - state.startTime > SESSION_EXPIRY_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return state;
  } catch {
    return null;
  }
}

function savePersistedState(state: PersistedState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function clearPersistedState() {
  localStorage.removeItem(STORAGE_KEY);
}

function buildInitialSteps(domain: string): Step[] {
  return [
    {
      id: "register",
      label: "Registering domain",
      description: `Saving ${domain} and triggering the optimization workflow`,
      status: "running",
    },
    {
      id: "discover",
      label: "Discovering URLs",
      description: "Waiting for your backend to crawl and return seed URLs",
      status: "idle",
    },
  ];
}

export default function Home() {
  const persisted = loadPersistedState();

  const [submitted, setSubmitted] = useState(() => !!persisted);
  const [registeredDomain, setRegisteredDomain] = useState<string | null>(() => persisted?.domain ?? null);
  const [steps, setSteps] = useState<Step[]>(() => persisted?.steps ?? []);

  const { data: sites = [], refetch: refetchSites } = useQuery<Site[]>({
    queryKey: ["/api/sites"],
    refetchInterval: 5000,
  });

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartRef = useRef<number>(persisted?.startTime ?? 0);

  const form = useForm<OptimizeRequest>({
    resolver: zodResolver(optimizeRequestSchema),
    defaultValues: { domain: persisted?.domain ?? "worldfitness.com.au" },
  });

  const setStep = useCallback((id: string, patch: Partial<Step>) => {
    setSteps(prev => {
      const next = prev.map(s => s.id === id ? { ...s, ...patch } : s);
      if (registeredDomain) {
        savePersistedState({ domain: registeredDomain, steps: next, startTime: pollStartRef.current });
      }
      return next;
    });
  }, [registeredDomain]);

  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }

  const checkSiteAndAdvance = useCallback(async (domain: string) => {
    try {
      const elapsed = Date.now() - pollStartRef.current;
      if (elapsed > POLL_TIMEOUT_MS) {
        stopPolling();
        setStep("discover", {
          status: "error",
          detail: "Timed out waiting for URLs to be discovered.",
        });
        clearPersistedState();
        return;
      }

      const res = await fetch("/api/sites");
      if (!res.ok) return;
      const sites: Site[] = await res.json();
      const site = sites.find(s => s.domain === domain);

      if (site && site.totalUrls > 0) {
        stopPolling();
        setStep("discover", {
          status: "done",
          detail: `${site.totalUrls.toLocaleString()} URLs discovered`,
        });
        clearPersistedState();
        refetchSites();
      }
    } catch {
      // network hiccup — keep polling
    }
  }, [setStep, refetchSites]);

  function startPolling(domain: string) {
    stopPolling();
    pollStartRef.current = Date.now();
    // Immediate first check — no 3s wait
    checkSiteAndAdvance(domain);
    pollRef.current = setInterval(() => checkSiteAndAdvance(domain), POLL_INTERVAL_MS);
  }

  // On mount: resume polling if a "discover" step is still running from a previous session
  useEffect(() => {
    if (
      persisted &&
      persisted.steps.some(s => s.id === "discover" && s.status === "running")
    ) {
      startPolling(persisted.domain);
    }
    return () => stopPolling();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(data: OptimizeRequest) {
    stopPolling();
    clearPersistedState();

    const initialSteps = buildInitialSteps(data.domain);
    setSubmitted(true);
    setRegisteredDomain(data.domain);
    setSteps(initialSteps);
    savePersistedState({ domain: data.domain, steps: initialSteps, startTime: Date.now() });

    try {
      const res = await fetch(api.optimization.call.path, {
        method: api.optimization.call.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      const json = await res.json();

      if (!res.ok) {
        setStep("register", {
          status: "error",
          detail: json?.message || "Registration failed",
        });
        clearPersistedState();
        return;
      }

      const webhookOk = json?.webhook?.ok ?? false;
      setStep("register", {
        status: "done",
        detail: webhookOk
          ? "Domain saved · workflow triggered"
          : "Domain saved · workflow queued",
      });
      setStep("discover", { status: "running" });

      startPolling(data.domain);
    } catch (err) {
      setStep("register", {
        status: "error",
        detail: err instanceof Error ? err.message : "Unknown error",
      });
      clearPersistedState();
    }
  }

  const isRunning = steps.some(s => s.status === "running");

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-3xl h-[500px] bg-gradient-to-b from-zinc-100 to-transparent dark:from-zinc-900 dark:to-transparent opacity-50 pointer-events-none -z-10" />

      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-24 sm:py-32 flex flex-col">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="space-y-4 mb-12"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-4 border border-zinc-200/50 dark:border-zinc-800/50">
            <Activity className="w-3.5 h-3.5" />
            <span>Site Registration</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-medium tracking-tight text-foreground">
            Register Sites
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
            Register a domain to start tracking AI visibility, prompts, and citation data for that site.
          </p>
        </motion.div>

        {/* Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: "easeOut" }}
        >
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="bg-white dark:bg-zinc-950 p-6 sm:p-8 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-sm">
                <FormField
                  control={form.control}
                  name="domain"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-zinc-600 dark:text-zinc-400 font-medium">Domain</FormLabel>
                      <div className="flex flex-col sm:flex-row gap-4 mt-2">
                        <FormControl>
                          <div className="relative flex-1">
                            <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                            <Input
                              data-testid="input-domain"
                              placeholder="e.g. example.com"
                              className="pl-11 h-12 text-base rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-300 transition-all shadow-none"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <Button
                          type="submit"
                          data-testid="button-register"
                          disabled={isRunning}
                          className="h-12 px-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-medium transition-all shadow-md shadow-zinc-900/10 hover:shadow-lg hover:shadow-zinc-900/20 active:scale-[0.98]"
                        >
                          <Server className="w-5 h-5 mr-2 opacity-70" />
                          Register
                        </Button>
                      </div>
                      <FormMessage className="text-sm mt-2" />
                    </FormItem>
                  )}
                />
              </div>
            </form>
          </Form>
        </motion.div>

        {/* Registered Sites */}
        {sites.filter(s => s.totalUrls > 0).length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="mt-10"
          >
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider mb-3">
              Registered Sites
            </p>
            <div className="flex flex-col gap-2">
              {sites.filter(s => s.totalUrls > 0).map(site => (
                <div
                  key={site.id}
                  data-testid={`site-card-${site.id}`}
                  className="flex items-center gap-4 bg-white dark:bg-zinc-950 px-5 py-4 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-sm"
                >
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={`https://www.google.com/s2/favicons?domain=${site.domain}&sz=32`}
                      alt={site.domain}
                      className="w-5 h-5"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                        (e.currentTarget.parentElement as HTMLElement).innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-400"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate" data-testid={`site-domain-${site.id}`}>{site.domain}</p>
                    <p className="text-xs text-muted-foreground mt-0.5" data-testid={`site-urls-${site.id}`}>{site.totalUrls.toLocaleString()} URLs</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* Workflow steps */}
        <AnimatePresence>
          {submitted && steps.length > 0 && (
            <motion.div
              key="workflow"
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 40 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  Workflow Progress
                </p>
                <button
                  onClick={() => {
                    stopPolling();
                    clearPersistedState();
                    setSubmitted(false);
                    setSteps([]);
                    setRegisteredDomain(null);
                  }}
                  className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
                  data-testid="button-clear-workflow"
                >
                  {isRunning ? "Cancel" : "Clear"}
                </button>
              </div>
              <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-sm divide-y divide-zinc-100 dark:divide-zinc-800/50">
                {steps.map((step, i) => (
                  <StepRow key={step.id} step={step} index={i} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>
    </div>
  );
}

function StepRow({ step, index }: { step: Step; index: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: index * 0.08 }}
      className="flex items-start gap-4 px-6 py-5"
      data-testid={`step-${step.id}`}
    >
      <div className="mt-0.5 shrink-0">
        <StepIcon status={step.status} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-semibold text-foreground">{step.label}</p>
          {step.status === "running" && (
            <motion.span
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.2, repeat: Infinity }}
              className="text-xs text-zinc-400 dark:text-zinc-500"
            >
              ···
            </motion.span>
          )}
        </div>
        <p className="text-sm text-muted-foreground mt-0.5">{step.description}</p>
        {step.detail && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className={`text-xs font-medium mt-1.5 flex items-center gap-1.5 ${
              step.status === "done"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            }`}
            data-testid={`detail-${step.id}`}
          >
            {step.status === "done" && <Link2 className="w-3 h-3" />}
            {step.detail}
          </motion.p>
        )}
      </div>
    </motion.div>
  );
}

function StepIcon({ status }: { status: StepStatus }) {
  if (status === "done") {
    return (
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-8 h-8 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center"
      >
        <CheckCircle2 className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400" />
      </motion.div>
    );
  }
  if (status === "error") {
    return (
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center"
      >
        <AlertCircle className="w-[18px] h-[18px] text-red-600 dark:text-red-400" />
      </motion.div>
    );
  }
  if (status === "running") {
    return (
      <div className="w-8 h-8 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center">
        <Loader2 className="w-4 h-4 text-blue-600 dark:text-blue-400 animate-spin" />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
      <div className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-zinc-600" />
    </div>
  );
}
