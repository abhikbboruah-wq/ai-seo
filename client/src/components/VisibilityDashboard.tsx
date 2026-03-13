import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, BarChart, Bar, Cell,
} from "recharts";
import { TrendingUp, Activity, Award } from "lucide-react";
import type { IconType } from "react-icons";
import { SiAnthropic, SiGooglegemini, SiOpenai, SiPerplexity } from "react-icons/si";
import { getBrandName, getBrandMentionInfo, extractDomain } from "@/lib/brandUtils";
import type { LlmResult } from "@shared/schema";

interface VisibilityDashboardProps {
    allResults: LlmResult[];
    siteDomain: string;
    totalPrompts: number;
}

const PLATFORM_META: Record<string, { label: string; Icon: IconType; color: string }> = {
    chatGPT: { label: "ChatGPT", Icon: SiOpenai, color: "#10A37F" },
    claude: { label: "Claude", Icon: SiAnthropic, color: "#D97757" },
    gemini: { label: "Gemini", Icon: SiGooglegemini, color: "#4285F4" },
    perplexity: { label: "Perplexity", Icon: SiPerplexity, color: "#20808D" },
};
const PLATFORM_ORDER = ["chatGPT", "claude", "gemini", "perplexity"] as const;

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
    return (
        <div className="border border-border rounded-xl p-5 bg-card">
            <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">{label}</p>
            <p className="text-3xl font-bold text-foreground leading-none mb-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
        </div>
    );
}

export default function VisibilityDashboard({ allResults, siteDomain, totalPrompts }: VisibilityDashboardProps) {
    const brand = getBrandName(siteDomain);

    // ── Aggregate visibility score ──────────────────────────────────────────────
    const totalResponses = allResults.length;
    const mentionedCount = allResults.filter(r =>
        getBrandMentionInfo(r.responseText ?? null, brand, siteDomain).mentioned
    ).length;
    const visibilityScore = totalResponses > 0
        ? Math.round((mentionedCount / totalResponses) * 100)
        : 0;

    // ── Prompts ran (distinct prompt texts that have at least 1 result) ──────────
    const promptsRan = new Set(allResults.map(r => r.prompt)).size;

    // Platform insight (visibility by AI platform)
    const platformStats = allResults.reduce((acc, result) => {
        const key = result.llm || "unknown";
        const current = acc.get(key) ?? { total: 0, mentioned: 0 };
        current.total += 1;
        if (getBrandMentionInfo(result.responseText ?? null, brand, siteDomain).mentioned) {
            current.mentioned += 1;
        }
        acc.set(key, current);
        return acc;
    }, new Map<string, { total: number; mentioned: number }>());

    const platformScores = Array.from(platformStats.entries())
        .map(([platform, stats]) => ({
            platform,
            label: PLATFORM_META[platform]?.label ?? platform,
            total: stats.total,
            mentioned: stats.mentioned,
            score: stats.total > 0 ? Math.round((stats.mentioned / stats.total) * 100) : 0,
        }))
        .filter(p => p.total > 0)
        .sort((a, b) => b.score - a.score || b.total - a.total);

    const platformComparison = PLATFORM_ORDER.map((platformId) => {
        const stats = platformStats.get(platformId) ?? { total: 0, mentioned: 0 };
        const meta = PLATFORM_META[platformId];
        return {
            id: platformId,
            label: meta.label,
            Icon: meta.Icon,
            color: meta.color,
            total: stats.total,
            mentioned: stats.mentioned,
            score: stats.total > 0 ? Math.round((stats.mentioned / stats.total) * 100) : null,
        };
    });

    const platformInsight = (() => {
        if (platformScores.length === 0) {
            return {
                title: "No platform data yet",
                detail: "Run prompts to generate platform-specific visibility insights.",
                topPlatform: null as string | null,
            };
        }

        const top = platformScores[0];
        if (platformScores.length === 1) {
            return {
                title: `${top.label} visibility: ${top.score}%`,
                detail: `Based on analysed prompts, ${top.mentioned} of ${top.total} ${top.label} responses mention ${siteDomain}.`,
                topPlatform: top.platform,
            };
        }

        const lowest = platformScores[platformScores.length - 1];
        return {
            title: `${top.label} leads at ${top.score}%`,
            detail: `Based on analysed prompts, ${top.label} mentions your brand in ${top.mentioned}/${top.total} responses, versus ${lowest.label} at ${lowest.score}%.`,
            topPlatform: top.platform,
        };
    })();
    const topPlatformMeta = platformInsight.topPlatform ? PLATFORM_META[platformInsight.topPlatform] : null;

    // ── Time-series: group results by date ────────────────────────────────────
    const byDate = new Map<string, { total: number; mentioned: number }>();
    for (const r of allResults) {
        if (!r.createdAt) continue;
        const dateKey = new Date(r.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
        const existing = byDate.get(dateKey) ?? { total: 0, mentioned: 0 };
        existing.total += 1;
        if (getBrandMentionInfo(r.responseText ?? null, brand, siteDomain).mentioned) {
            existing.mentioned += 1;
        }
        byDate.set(dateKey, existing);
    }
    const chartData = Array.from(byDate.entries())
        .sort((a, b) => {
            // sort by month/day approximation
            const months: Record<string, number> = {
                Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6,
                Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
            };
            const parse = (s: string) => {
                const [d, m] = s.split(" ");
                return (months[m] ?? 0) * 31 + parseInt(d);
            };
            return parse(a[0]) - parse(b[0]);
        })
        .map(([date, { total, mentioned }]) => ({
            date,
            score: total > 0 ? Math.round((mentioned / total) * 100) : 0,
        }));

    // ── Competitor leaderboard ─────────────────────────────────────────────────
    // Count how often each domain appears in annotations across all results
    const domainFreq = new Map<string, number>();
    const ownDomainClean = siteDomain.replace(/^www\./, "").toLowerCase();

    for (const r of allResults) {
        const anns = Array.isArray(r.annotations)
            ? (r.annotations as { url?: string }[])
            : [];
        const seen = new Set<string>();
        for (const a of anns) {
            if (!a.url) continue;
            const d = extractDomain(a.url).toLowerCase();
            if (!seen.has(d)) {
                seen.add(d);
                domainFreq.set(d, (domainFreq.get(d) ?? 0) + 1);
            }
        }
        // Also count text mentions for non-annotated brands
        if (getBrandMentionInfo(r.responseText ?? null, brand, siteDomain).mentioned) {
            domainFreq.set(ownDomainClean, (domainFreq.get(ownDomainClean) ?? 0) + 1);
        }
    }

    const leaderboard = Array.from(domainFreq.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([domain, count], idx) => ({
            rank: idx + 1,
            domain,
            isOwned: domain === ownDomainClean || domain.endsWith("." + ownDomainClean),
            score: totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0,
            count,
        }));

    const ownRank = leaderboard.find(e => e.isOwned)?.rank ?? null;

    // Show top 10 + owned if not in top 10
    const topEntries = leaderboard.slice(0, 10);
    const ownedEntry = leaderboard.find(e => e.isOwned);
    const showOwnedSeparately = ownedEntry && !topEntries.find(e => e.isOwned);

    if (totalResponses === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-64 gap-3 text-muted-foreground">
                <Activity className="w-10 h-10 text-zinc-300 dark:text-zinc-700" />
                <p className="text-sm font-medium">No results yet</p>
                <p className="text-xs text-center max-w-xs">
                    Run prompts from the Prompts tab to start tracking your visibility score.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            {/* ── Stat cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard
                    label="Visibility Score"
                    value={`${visibilityScore}%`}
                    sub={`${mentionedCount} of ${totalResponses} analysed responses`}
                />
                <StatCard
                    label="Visibility Rank"
                    value={ownRank !== null ? `#${ownRank}` : "—"}
                    sub={ownRank !== null ? `out of ${leaderboard.length} brands` : "Not ranked yet"}
                />
                <StatCard
                    label="Prompts Ran"
                    value={promptsRan.toString()}
                    sub={`Based on ${promptsRan} analysed prompts`}
                />
                <StatCard
                    label="Total Responses"
                    value={totalResponses.toString()}
                    sub="AI responses tracked"
                />
                <div className="border border-border rounded-xl p-5 bg-card">
                    <div className="flex items-center gap-2 mb-1">
                        {topPlatformMeta && (
                            <topPlatformMeta.Icon className="w-4 h-4" style={{ color: topPlatformMeta.color }} />
                        )}
                        <p className="text-base font-semibold text-foreground leading-snug">
                            {platformInsight.title}
                        </p>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {platformInsight.detail}
                    </p>
                </div>
            </div>

            <div className="border border-border rounded-xl bg-card overflow-hidden">
                <div className="px-6 py-4 border-b border-border">
                    <h2 className="text-sm font-semibold text-foreground">Platform Comparison</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                        Side-by-side visibility scores based on analysed prompts
                    </p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[720px]">
                        <thead>
                            <tr className="border-b border-border bg-zinc-50 dark:bg-zinc-800/50">
                                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-44">Metric</th>
                                {platformComparison.map((platform) => (
                                    <th
                                        key={platform.id}
                                        className="px-4 py-3 text-center text-xs font-medium text-muted-foreground uppercase tracking-wider"
                                    >
                                        <span className="inline-flex items-center gap-1.5">
                                            <platform.Icon className="w-3.5 h-3.5" style={{ color: platform.color }} />
                                            {platform.label}
                                        </span>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            <tr className="border-b border-zinc-100 dark:border-zinc-800/40">
                                <td className="px-6 py-3 text-sm font-medium text-foreground">Visibility Score</td>
                                {platformComparison.map((platform) => (
                                    <td key={`${platform.id}-score`} className="px-4 py-3 text-center text-sm font-semibold text-foreground">
                                        {platform.score !== null ? `${platform.score}%` : "--"}
                                    </td>
                                ))}
                            </tr>
                            <tr>
                                <td className="px-6 py-3 text-sm font-medium text-foreground">Mentions / Responses</td>
                                {platformComparison.map((platform) => (
                                    <td key={`${platform.id}-count`} className="px-4 py-3 text-center text-sm text-muted-foreground font-mono">
                                        {platform.mentioned}/{platform.total}
                                    </td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Visibility score chart ── */}
            <div className="border border-border rounded-xl p-6 bg-card">
                <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-muted-foreground" />
                    <h2 className="text-sm font-semibold text-foreground">Visibility Score Over Time</h2>
                </div>
                <p className="text-xs text-muted-foreground mb-5">
                    Based on analysed prompts, how often <span className="font-medium text-foreground">{siteDomain}</span> appears in AI-generated answers, by day
                </p>
                {chartData.length > 1 ? (
                    <ResponsiveContainer width="100%" height={200}>
                        <LineChart data={chartData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                            <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
                            <YAxis
                                domain={[0, 100]}
                                tick={{ fontSize: 11 }}
                                stroke="hsl(var(--muted-foreground))"
                                tickFormatter={v => `${v}%`}
                            />
                            <Tooltip
                                formatter={(v: number) => [`${v}%`, "Visibility"]}
                                contentStyle={{
                                    background: "hsl(var(--popover))",
                                    border: "1px solid hsl(var(--border))",
                                    borderRadius: "8px",
                                    fontSize: 12,
                                }}
                            />
                            <Line
                                type="monotone"
                                dataKey="score"
                                stroke="#2563eb"
                                strokeWidth={2}
                                dot={{ r: 3, fill: "#2563eb" }}
                                activeDot={{ r: 5 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>
                ) : (
                    <div className="h-[200px] flex items-center justify-center text-xs text-muted-foreground">
                        Not enough data yet — run prompts on multiple days to see the trend.
                    </div>
                )}
            </div>

            {/* ── Competitor leaderboard ── */}
            <div className="border border-border rounded-xl bg-card overflow-hidden">
                <div className="px-6 py-4 border-b border-border flex items-center gap-2">
                    <Award className="w-4 h-4 text-muted-foreground" />
                    <div>
                        <h2 className="text-sm font-semibold text-foreground">Visibility Score Rank</h2>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Based on analysed prompts, brands ranked by how often they appear in AI-generated answers
                        </p>
                    </div>
                </div>

                <table className="w-full text-sm">
                    <thead>
                        <tr className="border-b border-border bg-zinc-50 dark:bg-zinc-800/50">
                            <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider w-12">Rank</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">Brand</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Visibility Score</th>
                            <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider w-32">Responses</th>
                        </tr>
                    </thead>
                    <tbody>
                        {topEntries.map((entry, idx) => (
                            <tr
                                key={entry.domain}
                                className={`border-b border-zinc-100 dark:border-zinc-800/40 transition-colors ${entry.isOwned ? "bg-blue-50/60 dark:bg-blue-950/20" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/30"
                                    }`}
                            >
                                <td className="px-6 py-3 text-sm font-mono text-muted-foreground">
                                    {entry.rank}
                                </td>
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-2.5">
                                        <img
                                            src={`https://www.google.com/s2/favicons?domain=${entry.domain}&sz=16`}
                                            alt=""
                                            className="w-4 h-4 rounded-sm shrink-0"
                                        />
                                        <span className={`font-medium ${entry.isOwned ? "text-blue-700 dark:text-blue-300" : "text-foreground"}`}>
                                            {entry.domain}
                                        </span>
                                        {entry.isOwned && (
                                            <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-full px-2 py-0.5 font-medium">
                                                Owned
                                            </span>
                                        )}
                                    </div>
                                </td>
                                <td className="px-4 py-3 text-right">
                                    <div className="flex items-center justify-end gap-2">
                                        <div className="w-24 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all ${entry.isOwned ? "bg-blue-500" : "bg-zinc-400 dark:bg-zinc-500"}`}
                                                style={{ width: `${entry.score}%` }}
                                            />
                                        </div>
                                        <span className={`text-sm font-semibold w-10 text-right ${entry.isOwned ? "text-blue-700 dark:text-blue-300" : "text-foreground"}`}>
                                            {entry.score}%
                                        </span>
                                    </div>
                                </td>
                                <td className="px-6 py-3 text-right text-sm text-muted-foreground font-mono">
                                    {entry.count}
                                </td>
                            </tr>
                        ))}

                        {/* Show separator + owned entry if outside top 10 */}
                        {showOwnedSeparately && (
                            <>
                                <tr>
                                    <td colSpan={4} className="px-6 py-2 text-center text-xs text-muted-foreground">
                                        ···
                                    </td>
                                </tr>
                                <tr className="bg-blue-50/60 dark:bg-blue-950/20 border-b border-zinc-100 dark:border-zinc-800/40">
                                    <td className="px-6 py-3 text-sm font-mono text-muted-foreground">{ownedEntry.rank}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex items-center gap-2.5">
                                            <img
                                                src={`https://www.google.com/s2/favicons?domain=${ownedEntry.domain}&sz=16`}
                                                alt=""
                                                className="w-4 h-4 rounded-sm shrink-0"
                                            />
                                            <span className="font-medium text-blue-700 dark:text-blue-300">{ownedEntry.domain}</span>
                                            <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 rounded-full px-2 py-0.5 font-medium">Owned</span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <div className="w-24 h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                                <div className="h-full rounded-full bg-blue-500" style={{ width: `${ownedEntry.score}%` }} />
                                            </div>
                                            <span className="text-sm font-semibold w-10 text-right text-blue-700 dark:text-blue-300">{ownedEntry.score}%</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-3 text-right text-sm text-muted-foreground font-mono">{ownedEntry.count}</td>
                                </tr>
                            </>
                        )}
                    </tbody>
                </table>

                {leaderboard.length === 0 && (
                    <div className="py-10 text-center text-sm text-muted-foreground">
                        No competitor data yet — run prompts to start tracking.
                    </div>
                )}
            </div>
        </div>
    );
}


