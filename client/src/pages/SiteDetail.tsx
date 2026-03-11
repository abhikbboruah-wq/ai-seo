import { useState, useRef, useEffect, Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { motion } from "framer-motion";
import {
  Globe, ExternalLink, AlertCircle, Loader2, FileText,
  Link2, Eye, MessageSquare, Search, Sparkles, ChevronDown, Check, Hash, AlignJustify,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Site, PageWithPrompts, Prompt } from "@shared/schema";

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
  const [promptSearch, setPromptSearch] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [groupBy, setGroupBy] = useState<"none" | "topic">("none");
  const [groupByOpen, setGroupByOpen] = useState(false);
  const groupByRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (groupByRef.current && !groupByRef.current.contains(e.target as Node)) {
        setGroupByOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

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

  const sitePages = site
    ? allPages.filter(p => p.pageUrl.includes(site.domain))
    : [];

  const allPrompts: Prompt[] = sitePages.flatMap(p => p.prompts);

  const filteredUrls = site
    ? site.seedUrls.filter(u => u.toLowerCase().includes(urlSearch.toLowerCase()))
    : [];

  const filteredPrompts = allPrompts.filter(p =>
    p.prompt.toLowerCase().includes(promptSearch.toLowerCase()) ||
    (p.normalizedPrompt ?? "").toLowerCase().includes(promptSearch.toLowerCase())
  );

  // Visibility aggregations
  const byIntent = allPrompts.reduce<Record<string, number>>((acc, p) => {
    const key = p.intent ?? "Unknown";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  const byStage = allPrompts.reduce<Record<string, number>>((acc, p) => {
    const key = p.journeyStage ?? "Unknown";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  const byModel = allPrompts.reduce<Record<string, number>>((acc, p) => {
    const key = p.model ?? "Unknown";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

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
          <div className="flex items-center gap-6 shrink-0">
            <div className="text-right">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Seed URLs</p>
              <p className="text-xl font-semibold text-foreground">{site.seedUrls.length.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Pages</p>
              <p className="text-xl font-semibold text-foreground">{sitePages.length.toLocaleString()}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">Prompts</p>
              <p className="text-xl font-semibold text-foreground">{allPrompts.length.toLocaleString()}</p>
            </div>
          </div>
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
          </TabsList>
        </div>

        {/* Visibility tab */}
        <TabsContent value="visibility" className="flex-1 overflow-y-auto mt-0 p-8">
          {allPrompts.length === 0 ? (
            <EmptyState icon={Eye} text="No visibility data yet. Process some pages to see insights." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <BreakdownCard title="By Intent" data={byIntent} total={allPrompts.length} />
              <BreakdownCard title="By Journey Stage" data={byStage} total={allPrompts.length} />
              <BreakdownCard title="By AI Model" data={byModel} total={allPrompts.length} />
            </div>
          )}
        </TabsContent>

        {/* Prompts tab */}
        <TabsContent value="prompts" className="flex-1 overflow-hidden mt-0 data-[state=active]:flex data-[state=active]:flex-col">
          <div className="px-8 py-4 border-b border-border shrink-0 flex items-center gap-3">
            <input
              type="text"
              placeholder="Search prompts…"
              value={promptSearch}
              onChange={e => setPromptSearch(e.target.value)}
              data-testid="input-prompt-search"
              className="w-full max-w-sm h-9 px-3 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-zinc-300 dark:focus:ring-zinc-600"
            />
            {/* Group by dropdown */}
            <div className="relative" ref={groupByRef}>
              <button
                onClick={() => setGroupByOpen(o => !o)}
                data-testid="button-group-by"
                className="flex items-center gap-1.5 h-9 px-3 text-sm rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-foreground hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors font-medium"
              >
                {groupBy === "topic" ? <Hash className="w-3.5 h-3.5 text-muted-foreground" /> : <AlignJustify className="w-3.5 h-3.5 text-muted-foreground" />}
                Group by: {groupBy === "topic" ? "Topic" : "None"}
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground ml-0.5" />
              </button>
              {groupByOpen && (
                <div className="absolute top-full left-0 mt-1 w-52 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg z-50 py-1">
                  <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Group by</div>
                  <button
                    onClick={() => { setGroupBy("none"); setGroupByOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-left"
                    data-testid="groupby-none"
                  >
                    <AlignJustify className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="flex-1">None (Prompts)</span>
                    <span className="text-xs text-muted-foreground">{filteredPrompts.length} prompts</span>
                    {groupBy === "none" && <Check className="w-3.5 h-3.5 text-foreground" />}
                  </button>
                  <button
                    onClick={() => { setGroupBy("topic"); setGroupByOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-left"
                    data-testid="groupby-topic"
                  >
                    <Hash className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="flex-1">Topic</span>
                    <span className="text-xs text-muted-foreground">{new Set(filteredPrompts.map(p => p.topicString ?? "Uncategorised")).size} topics</span>
                    {groupBy === "topic" && <Check className="w-3.5 h-3.5 text-foreground" />}
                  </button>
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 ml-auto shrink-0">
              {isGenerating && (
                <div className="flex items-center gap-2" data-testid="generation-progress">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{sitePages.length}</span>
                    {" / "}
                    <span>{site?.seedUrls.length ?? 0}</span>
                    {" URLs processed"}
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
            {filteredPrompts.length === 0 ? (
              <EmptyState icon={MessageSquare} text={promptSearch ? "No prompts match your search." : "No prompts generated yet."} />
            ) : groupBy === "topic" ? (
              (() => {
                const groups = filteredPrompts.reduce<Record<string, Prompt[]>>((acc, p) => {
                  const key = p.topicString ?? "Uncategorised";
                  (acc[key] = acc[key] || []).push(p);
                  return acc;
                }, {});
                return (
                  <table className="w-full">
                    <thead className="sticky top-0 bg-background border-b border-border">
                      <tr>
                        <th className="pl-8 pr-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Prompt</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Intent</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Stage</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Model</th>
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(groups).map(([topic, prompts]) => (
                        <Fragment key={`group-${topic}`}>
                          <tr className="bg-zinc-50 dark:bg-zinc-900/60 border-b border-zinc-200 dark:border-zinc-800">
                            <td colSpan={4} className="pl-8 pr-4 py-2">
                              <div className="flex items-center gap-2">
                                <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                <span className="text-sm font-semibold text-foreground">{topic}</span>
                                <span className="text-xs text-muted-foreground">{prompts.length} prompts</span>
                              </div>
                            </td>
                          </tr>
                          {prompts.map((prompt, i) => (
                            <tr
                              key={prompt.id}
                              className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                              data-testid={`prompt-row-${i}`}
                            >
                              <td className="pl-10 pr-4 py-3">
                                <p className="text-sm text-foreground">{prompt.prompt}</p>
                              </td>
                              <td className="px-4 py-3">
                                <span className="text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded-full px-2 py-0.5 capitalize">
                                  {prompt.intent ?? "—"}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-sm text-muted-foreground capitalize">{prompt.journeyStage ?? "—"}</td>
                              <td className="px-4 py-3 text-sm text-muted-foreground font-mono text-xs">{prompt.model ?? "—"}</td>
                            </tr>
                          ))}
                        </Fragment>
                      ))}
                    </tbody>
                  </table>
                );
              })()
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-background border-b border-border">
                  <tr>
                    <th className="pl-8 pr-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Prompt</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Intent</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Stage</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-28">Model</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPrompts.map((prompt, i) => (
                    <tr
                      key={prompt.id}
                      className="border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                      data-testid={`prompt-row-${i}`}
                    >
                      <td className="pl-8 pr-4 py-3">
                        <p className="text-sm text-foreground">{prompt.prompt}</p>
                        {prompt.topicString && (
                          <p className="text-xs text-muted-foreground mt-0.5">{prompt.topicString}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 rounded-full px-2 py-0.5 capitalize">
                          {prompt.intent ?? "—"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground capitalize">{prompt.journeyStage ?? "—"}</td>
                      <td className="px-4 py-3 text-sm text-muted-foreground font-mono text-xs">{prompt.model ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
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
      </Tabs>

    </div>
  );
}

function BreakdownCard({ title, data, total }: { title: string; data: Record<string, number>; total: number }) {
  const sorted = Object.entries(data).sort((a, b) => b[1] - a[1]);
  return (
    <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-sm p-5">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-4">{title}</p>
      <div className="space-y-3">
        {sorted.map(([key, count]) => (
          <div key={key}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-sm text-foreground capitalize">{key}</span>
              <span className="text-xs text-muted-foreground font-mono">{count}</span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-zinc-900 dark:bg-zinc-100"
                style={{ width: `${Math.round((count / total) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
