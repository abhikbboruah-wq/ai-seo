import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { motion } from "framer-motion";
import { Globe, ExternalLink, Link2, AlertCircle, Loader2 } from "lucide-react";
import type { Site } from "@shared/schema";

export default function SiteDetail() {
  const { id } = useParams<{ id: string }>();

  const { data: site, isLoading, isError } = useQuery<Site>({
    queryKey: ["/api/sites", Number(id)],
    queryFn: async () => {
      const res = await fetch(`/api/sites/${id}`);
      if (!res.ok) throw new Error("Site not found");
      return res.json();
    },
  });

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
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-6 py-12">

        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="flex items-center gap-4 mb-10"
        >
          <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={`https://www.google.com/s2/favicons?domain=${site.domain}&sz=64`}
              alt={site.domain}
              className="w-8 h-8"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
            />
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-foreground tracking-tight" data-testid="site-detail-domain">
              {site.domain}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5" data-testid="site-detail-url-count">
              {site.totalUrls.toLocaleString()} URLs discovered
            </p>
          </div>
        </motion.div>

        {/* URLs list */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1, ease: "easeOut" }}
        >
          <div className="flex items-center gap-2 mb-3">
            <Link2 className="w-4 h-4 text-zinc-400" />
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Seed URLs
            </p>
          </div>

          {site.seedUrls.length === 0 ? (
            <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 px-6 py-10 text-center">
              <Globe className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No URLs discovered yet.</p>
            </div>
          ) : (
            <div className="bg-white dark:bg-zinc-950 rounded-2xl border border-zinc-200/60 dark:border-zinc-800/60 shadow-sm divide-y divide-zinc-100 dark:divide-zinc-800/50">
              {site.seedUrls.map((url, i) => (
                <motion.div
                  key={url}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2, delay: Math.min(i * 0.01, 0.3) }}
                  className="flex items-center gap-3 px-5 py-3 group"
                  data-testid={`url-row-${i}`}
                >
                  <Globe className="w-3.5 h-3.5 text-zinc-300 dark:text-zinc-600 shrink-0" />
                  <span className="text-sm text-zinc-700 dark:text-zinc-300 truncate flex-1 font-mono text-xs">
                    {url}
                  </span>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                    data-testid={`url-link-${i}`}
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300" />
                  </a>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>

      </div>
    </div>
  );
}
