import type { LlmResult } from "@shared/schema";

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function getBrandName(domain: string): string {
  return domain.replace(/^www\./, "").replace(/\.(com|com\.au|net|org|io|co)(\..+)?$/, "").replace(/[-_]/g, " ");
}

export function buildFlexiblePattern(term: string): string {
  const segments = term.match(/[0-9]+|[^0-9]+/g) ?? [term];
  return segments
    .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s*");
}

export function getBrandMentionInfo(text: string | null, brand: string, siteDomain: string): { mentioned: boolean; position: string } {
  if (!text) return { mentioned: false, position: "Not mentioned" };
  const domainClean = siteDomain.replace(/^www\./, "");
  const terms = [brand, domainClean].filter(Boolean);
  let idx = -1;
  for (const term of terms) {
    const pattern = buildFlexiblePattern(term);
    const m = text.match(new RegExp(pattern, "i"));
    if (m && m.index !== undefined) {
      idx = idx === -1 ? m.index : Math.min(idx, m.index);
    }
  }
  if (idx === -1) return { mentioned: false, position: "Not mentioned" };
  const textBefore = text.slice(0, idx);
  const sentencesBefore = textBefore.split(/[.!?]\s+/).filter(Boolean).length;
  if (sentencesBefore <= 2) return { mentioned: true, position: "mentioned 1st" };
  return { mentioned: true, position: "mentioned" };
}

export function getFirstMentionListPosition(text: string | null, brand: string, siteDomain: string): number | null {
  if (!text) return null;
  const domainClean = siteDomain.replace(/^www\./, "");
  const terms = [brand, domainClean].filter(Boolean);

  let firstIdx = -1;
  for (const term of terms) {
    const pattern = buildFlexiblePattern(term);
    const m = text.match(new RegExp(pattern, "i"));
    if (m && m.index !== undefined) {
      firstIdx = firstIdx === -1 ? m.index : Math.min(firstIdx, m.index);
    }
  }
  if (firstIdx === -1) return null;

  const lines = text.split("\n");
  const numberedRe = /^\s*(\d+)[.)]\s+/;
  let charOffset = 0;
  for (const line of lines) {
    const lineEnd = charOffset + line.length;
    if (firstIdx >= charOffset && firstIdx < lineEnd) {
      const numMatch = line.match(numberedRe);
      if (numMatch) {
        return parseInt(numMatch[1], 10);
      }
      break;
    }
    charOffset = lineEnd + 1;
  }

  const paragraphs = text.split(/\n\s*\n/);
  let pCharCount = 0;
  for (let i = 0; i < paragraphs.length; i++) {
    pCharCount += paragraphs[i].length + 2;
    if (pCharCount > firstIdx) return i + 1;
  }
  return 1;
}

export interface TopicMetrics {
  visibilityScore: number | null;
  avgPosition: number | null;
  citationShare: number | null;
  citationRank: number | null;
  visibilityRank: number | null;
}

export function computeMetrics(results: LlmResult[], brand: string, siteDomain: string): TopicMetrics {
  if (results.length === 0) {
    return { visibilityScore: null, avgPosition: null, citationShare: null, citationRank: null, visibilityRank: null };
  }

  const domainClean = siteDomain.replace(/^www\./, "").toLowerCase();
  const total = results.length;

  let mentionedCount = 0;
  const positions: number[] = [];
  for (const r of results) {
    const info = getBrandMentionInfo(r.responseText ?? null, brand, siteDomain);
    if (info.mentioned) {
      mentionedCount++;
      const pos = getFirstMentionListPosition(r.responseText ?? null, brand, siteDomain);
      if (pos !== null) positions.push(pos);
    }
  }

  const visibilityScore = Math.round((mentionedCount / total) * 100);
  const avgPosition = positions.length > 0
    ? Math.round((positions.reduce((a, b) => a + b, 0) / positions.length) * 10) / 10
    : null;

  let totalAnnotations = 0;
  let ourAnnotations = 0;
  const domainFreq = new Map<string, number>();
  const citationPositions: number[] = [];

  for (const r of results) {
    const anns = (Array.isArray(r.annotations) ? r.annotations : []) as Array<{ url?: string; title?: string }>;
    totalAnnotations += anns.length;
    let foundFirst = false;
    for (let i = 0; i < anns.length; i++) {
      const ann = anns[i];
      if (!ann.url) continue;
      const annDomain = extractDomain(ann.url).toLowerCase();
      const isOurs = annDomain === domainClean || annDomain.endsWith("." + domainClean);
      const rankKey = isOurs ? domainClean : annDomain;
      domainFreq.set(rankKey, (domainFreq.get(rankKey) || 0) + 1);

      if (isOurs) {
        ourAnnotations++;
        if (!foundFirst) {
          citationPositions.push(i + 1);
          foundFirst = true;
        }
      }
    }
  }

  const citationShare = totalAnnotations > 0
    ? Math.round((ourAnnotations / totalAnnotations) * 100)
    : 0;

  const citationRank = citationPositions.length > 0
    ? Math.round((citationPositions.reduce((a, b) => a + b, 0) / citationPositions.length) * 10) / 10
    : null;

  const sorted = Array.from(domainFreq.entries()).sort((a, b) => b[1] - a[1]);
  const ourIdx = sorted.findIndex(([d]) => d === domainClean);
  const visibilityRank = ourIdx >= 0 ? ourIdx + 1 : null;

  return { visibilityScore, avgPosition, citationShare, citationRank, visibilityRank };
}

export function getRootDomain(hostname: string): string {
  const parts = hostname.replace(/^www\./, "").toLowerCase().split(".");
  if (parts.length <= 2) return parts.join(".");
  const ccSlds = ["com", "co", "org", "net", "gov", "edu", "ac"];
  if (parts.length >= 3 && ccSlds.includes(parts[parts.length - 2])) {
    return parts.slice(-3).join(".");
  }
  return parts.slice(-2).join(".");
}

export interface AnnotationDomain {
  domain: string;
  faviconUrl: string;
  initial: string;
}

export function getUniqueAnnotationDomains(annotations: unknown): AnnotationDomain[] {
  const anns = Array.isArray(annotations) ? annotations as Array<{ url?: string }> : [];
  const seen = new Set<string>();
  const result: AnnotationDomain[] = [];
  for (const a of anns) {
    if (!a.url) continue;
    const hostname = extractDomain(a.url).toLowerCase();
    const root = getRootDomain(hostname);
    if (seen.has(root)) continue;
    seen.add(root);
    result.push({
      domain: root,
      faviconUrl: `https://www.google.com/s2/favicons?domain=${root}&sz=32`,
      initial: root.charAt(0).toUpperCase(),
    });
  }
  return result;
}

export function formatMetricNum(val: number | null): string {
  if (val === null) return "--";
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function formatMetricPct(val: number | null): string {
  if (val === null) return "--";
  return `${val}%`;
}
