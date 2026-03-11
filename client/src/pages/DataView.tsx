import { useQuery } from "@tanstack/react-query";
import type { PageWithPrompts, Prompt } from "@shared/schema";
import {
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  AlertCircle,
  Brain,
  TrendingUp,
} from "lucide-react";
import { useState, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

type SortKey = "topic" | "executions";
type SortDir = "asc" | "desc";

interface TopicRow {
  topic: string;
  prompts: Prompt[];
  executions: number;
}

function SortHeader({
  label,
  sortKey,
  current,
  dir,
  onSort,
  align = "left",
  info,
}: {
  label: string;
  sortKey: SortKey | null;
  current: SortKey;
  dir: SortDir;
  onSort: (k: SortKey) => void;
  align?: "left" | "right";
  info?: string;
}) {
  const active = sortKey === current;
  return (
    <th
      className={`px-4 py-3 text-xs font-semibold text-muted-foreground whitespace-nowrap select-none ${align === "right" ? "text-right" : "text-left"} ${sortKey ? "cursor-pointer hover:text-foreground" : ""}`}
      onClick={() => sortKey && onSort(sortKey)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {info && (
          <span className="inline-flex items-center justify-center w-3.5 h-3.5 rounded-full border border-muted-foreground/40 text-[9px] text-muted-foreground cursor-default" title={info}>
            i
          </span>
        )}
        {sortKey && (
          <ChevronsUpDown className={`w-3 h-3 ${active ? "text-foreground" : "text-muted-foreground/40"}`} />
        )}
      </span>
    </th>
  );
}

const INTENT_COLORS: Record<string, string> = {
  commercial: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  informational: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400",
  transactional: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  navigational: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

function ExpandedPrompts({ prompts }: { prompts: Prompt[] }) {
  return (
    <tr>
      <td colSpan={8} className="p-0">
        <div className="bg-zinc-50/80 dark:bg-zinc-900/40 border-t border-b border-zinc-200 dark:border-zinc-800">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="pl-12 pr-4 py-2 text-left text-xs font-semibold text-muted-foreground">Prompt</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">Intent</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">Stage</th>
                <th className="px-4 py-2 text-left text-xs font-semibold text-muted-foreground">Model</th>
                <th className="px-4 py-2 text-right text-xs font-semibold text-muted-foreground">Confidence</th>
              </tr>
            </thead>
            <tbody>
              {prompts.map((p) => (
                <tr key={p.id} data-testid={`row-prompt-${p.id}`} className="border-b border-zinc-100 dark:border-zinc-800/50 last:border-0">
                  <td className="pl-12 pr-4 py-2.5 text-sm text-foreground max-w-sm" data-testid={`text-prompt-${p.id}`}>
                    <span className="block truncate" title={p.prompt}>{p.prompt}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    {p.intent ? (
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${INTENT_COLORS[p.intent] ?? "bg-zinc-100 text-zinc-600"}`}>
                        <Brain className="w-2.5 h-2.5" />
                        {p.intent}
                      </span>
                    ) : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    {p.journeyStage ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <TrendingUp className="w-3 h-3" />
                        {p.journeyStage}
                      </span>
                    ) : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-4 py-2.5">
                    {p.model ? (
                      <Badge variant="outline" className="text-xs h-5 px-1.5">{p.model}</Badge>
                    ) : <span className="text-muted-foreground text-xs">—</span>}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs text-muted-foreground">
                    {p.confidence != null ? `${Math.round(p.confidence * 100)}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </td>
    </tr>
  );
}

function TopicTableRow({ row }: { row: TopicRow }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <tr
        data-testid={`row-topic-${row.topic.slice(0, 20).replace(/\s/g, "-")}`}
        className="border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50/60 dark:hover:bg-zinc-900/40 cursor-pointer"
        onClick={() => setExpanded((v) => !v)}
      >
        <td className="px-4 py-3 w-8">
          <button className="text-muted-foreground hover:text-foreground transition-colors" data-testid="button-expand-topic">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>
        </td>
        <td className="px-4 py-3 max-w-xs">
          <p className="text-sm font-medium text-foreground truncate" title={row.topic} data-testid="text-topic-name">{row.topic}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{row.executions} prompt{row.executions !== 1 ? "s" : ""}</p>
        </td>
        <td className="px-4 py-3 text-sm text-muted-foreground text-center">
          <span className="text-xs">- -</span>
        </td>
        <td className="px-4 py-3 text-sm text-muted-foreground text-center">
          <span className="text-xs">0% <span className="text-muted-foreground/40">–</span></span>
        </td>
        <td className="px-4 py-3 text-sm text-muted-foreground text-center">
          <span className="text-xs">- -</span>
        </td>
        <td className="px-4 py-3 text-sm text-muted-foreground text-center">
          <span className="text-xs">0% <span className="text-muted-foreground/40">–</span></span>
        </td>
        <td className="px-4 py-3 text-sm text-muted-foreground text-center">
          <span className="text-xs">—</span>
        </td>
        <td className="px-4 py-3 text-sm font-medium text-foreground text-right pr-6">
          {row.executions}
        </td>
      </tr>
      {expanded && <ExpandedPrompts prompts={row.prompts} />}
    </>
  );
}

export default function DataView() {
  const [sortKey, setSortKey] = useState<SortKey>("executions");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const { data: pages, isLoading, isError } = useQuery<PageWithPrompts[]>({
    queryKey: ["/api/pages"],
  });

  const topicRows = useMemo<TopicRow[]>(() => {
    if (!pages) return [];

    const topicMap = new Map<string, Prompt[]>();

    for (const page of pages) {
      for (const prompt of page.prompts) {
        const raw = prompt.topicString ?? "";
        const topics = raw
          .split("|")
          .map((t) => t.trim())
          .filter(Boolean);

        for (const topic of topics) {
          if (!topicMap.has(topic)) topicMap.set(topic, []);
          topicMap.get(topic)!.push(prompt);
        }
      }
    }

    const rows: TopicRow[] = Array.from(topicMap.entries()).map(([topic, prompts]) => ({
      topic,
      prompts,
      executions: prompts.length,
    }));

    return rows.sort((a, b) => {
      let cmp = 0;
      if (sortKey === "topic") cmp = a.topic.localeCompare(b.topic);
      if (sortKey === "executions") cmp = a.executions - b.executions;
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [pages, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const totalPrompts = pages?.reduce((acc, p) => acc + p.prompts.length, 0) ?? 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-6 py-5 border-b border-border shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-foreground">Topics</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {topicRows.length} topics · {totalPrompts} prompts
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {isLoading && (
          <div className="p-6 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        )}

        {isError && (
          <div className="flex items-center gap-3 m-6 p-4 rounded-xl border border-destructive/20 bg-destructive/5 text-destructive text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            Failed to load data. Please try refreshing.
          </div>
        )}

        {!isLoading && !isError && topicRows.length === 0 && (
          <div className="flex flex-col items-center justify-center py-32 text-center px-6">
            <p className="text-sm font-medium text-muted-foreground">No topics found</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
              Send data to <code className="font-mono bg-muted px-1 rounded">/api/pages/batch</code> with a <code className="font-mono bg-muted px-1 rounded">topic_string</code> field to populate this view.
            </p>
          </div>
        )}

        {!isLoading && topicRows.length > 0 && (
          <table className="w-full text-sm border-collapse">
            <thead className="sticky top-0 z-10 bg-background border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                <th className="w-8 px-4 py-3" />
                <SortHeader
                  label="Topic"
                  sortKey="topic"
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  info="Topic derived from topic_string field"
                />
                <SortHeader
                  label="Visibility Rank"
                  sortKey={null}
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  align="right"
                  info="Ranking based on AI visibility"
                />
                <SortHeader
                  label="Visibility Score"
                  sortKey={null}
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  align="right"
                  info="Percentage visibility score"
                />
                <SortHeader
                  label="Average Position"
                  sortKey={null}
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  align="right"
                  info="Average position in AI results"
                />
                <SortHeader
                  label="Citation Share"
                  sortKey={null}
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  align="right"
                  info="Share of citations"
                />
                <SortHeader
                  label="Citation Rank"
                  sortKey={null}
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  align="right"
                  info="Rank by citations"
                />
                <SortHeader
                  label="Executions"
                  sortKey="executions"
                  current={sortKey}
                  dir={sortDir}
                  onSort={handleSort}
                  align="right"
                  info="Number of prompts executed for this topic"
                />
              </tr>
            </thead>
            <tbody>
              {topicRows.map((row) => (
                <TopicTableRow key={row.topic} row={row} />
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
