import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import type { PageWithPrompts } from "@shared/schema";
import { Globe, Trash2, ChevronDown, ChevronRight, Tag, Brain, TrendingUp, AlertCircle } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

function ConfidenceBar({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-zinc-900 dark:bg-white"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-muted-foreground w-8 text-right">{pct}%</span>
    </div>
  );
}

function PageCard({ page }: { page: PageWithPrompts }) {
  const [expanded, setExpanded] = useState(true);
  const { toast } = useToast();

  const deletePageMutation = useMutation({
    mutationFn: () => apiRequest("DELETE", `/api/pages/${page.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pages"] });
      toast({ title: "Page deleted" });
    },
  });

  const deletePromptMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/prompts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/pages"] });
      toast({ title: "Prompt deleted" });
    },
  });

  return (
    <div data-testid={`card-page-${page.id}`} className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
      <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-zinc-900">
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-0.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors"
          data-testid={`button-expand-page-${page.id}`}
        >
          {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p data-testid={`text-page-title-${page.id}`} className="text-sm font-semibold text-foreground truncate">
                {page.title ?? "Untitled"}
              </p>
              <a
                href={page.pageUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground hover:underline flex items-center gap-1 mt-0.5"
                data-testid={`link-page-url-${page.id}`}
              >
                <Globe className="w-3 h-3" />
                {page.pageUrl}
              </a>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant="secondary" className="text-xs">
                {page.prompts.length} prompt{page.prompts.length !== 1 ? "s" : ""}
              </Badge>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => deletePageMutation.mutate()}
                disabled={deletePageMutation.isPending}
                data-testid={`button-delete-page-${page.id}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {page.pageSummary && (
            <p className="text-xs text-muted-foreground mt-2 leading-relaxed line-clamp-2">
              {page.pageSummary}
            </p>
          )}

          {page.primaryTopics && page.primaryTopics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {page.primaryTopics.map((topic, i) => (
                <span key={i} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                  <Tag className="w-2.5 h-2.5" />
                  {topic}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {expanded && page.prompts.length > 0 && (
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {page.prompts.map((prompt) => (
            <div key={prompt.id} data-testid={`row-prompt-${prompt.id}`} className="px-4 py-3 bg-white dark:bg-zinc-950">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0 pl-7">
                  <div className="flex items-start justify-between gap-2">
                    <p data-testid={`text-prompt-${prompt.id}`} className="text-sm text-foreground font-medium">
                      {prompt.prompt}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0"
                      onClick={() => deletePromptMutation.mutate(prompt.id)}
                      disabled={deletePromptMutation.isPending}
                      data-testid={`button-delete-prompt-${prompt.id}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-2">
                    {prompt.intent && (
                      <div className="flex items-center gap-1">
                        <Brain className="w-3 h-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground capitalize">{prompt.intent}</span>
                      </div>
                    )}
                    {prompt.journeyStage && (
                      <div className="flex items-center gap-1">
                        <TrendingUp className="w-3 h-3 text-muted-foreground" />
                        <span className="text-xs text-muted-foreground capitalize">{prompt.journeyStage}</span>
                      </div>
                    )}
                    {prompt.model && (
                      <Badge variant="outline" className="text-xs h-5 px-1.5">
                        {prompt.model}
                      </Badge>
                    )}
                  </div>

                  {prompt.confidence !== null && (
                    <div className="mt-2 max-w-[200px]">
                      <ConfidenceBar value={prompt.confidence} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {expanded && page.prompts.length === 0 && (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground bg-white dark:bg-zinc-950">
          No prompts saved for this page yet.
        </div>
      )}
    </div>
  );
}

export default function DataView() {
  const { data: pages, isLoading, isError } = useQuery<PageWithPrompts[]>({
    queryKey: ["/api/pages"],
  });

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Saved Data</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Pages and their associated prompts stored in the database.
          </p>
        </div>

        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 w-full rounded-xl" />
            ))}
          </div>
        )}

        {isError && (
          <div className="flex items-center gap-3 p-4 rounded-xl border border-destructive/20 bg-destructive/5 text-destructive text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Failed to load data. Please try refreshing.
          </div>
        )}

        {!isLoading && !isError && pages?.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Globe className="w-10 h-10 text-muted-foreground/30 mb-4" />
            <p className="text-sm font-medium text-muted-foreground">No data yet</p>
            <p className="text-xs text-muted-foreground mt-1">
              Use the API Tester or send a request to <code className="font-mono bg-muted px-1 rounded">/api/pages/batch</code> to save data.
            </p>
          </div>
        )}

        {!isLoading && pages && pages.length > 0 && (
          <div className="space-y-4">
            {pages.map((page) => (
              <PageCard key={page.id} page={page} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
