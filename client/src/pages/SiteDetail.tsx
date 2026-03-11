import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { motion } from "framer-motion";
import { Globe, ExternalLink, AlertCircle, Loader2, FileText, Link2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Site, PageWithPrompts } from "@shared/schema";

export default function SiteDetail() {
  const { id } = useParams<{ id: string }>();
  const [urlSearch, setUrlSearch] = useState("");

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
  });

  const sitePages = site
    ? allPages.filter(p => p.pageUrl.includes(site.domain))
    : [];

  const filteredUrls = site
    ? site.seedUrls.filter(u => u.toLowerCase().includes(urlSearch.toLowerCase()))
    : [];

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

      {/* Page header */}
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
              <p className="text-xl font-semibold text-foreground">
                {sitePages.reduce((acc, p) => acc + p.prompts.length, 0).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Tabs */}
      <Tabs defaultValue="urls" className="flex flex-col flex-1 overflow-hidden">
        <div className="shrink-0 border-b border-border px-8">
          <TabsList className="h-auto bg-transparent p-0 gap-0">
            <TabsTrigger
              value="urls"
              data-testid="tab-urls"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 py-3 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground gap-2"
            >
              <Link2 className="w-3.5 h-3.5" />
              Seed URLs
              <span className="ml-1 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 rounded px-1.5 py-0.5 font-mono">
                {site.seedUrls.length.toLocaleString()}
              </span>
            </TabsTrigger>
            <TabsTrigger
              value="pages"
              data-testid="tab-pages"
              className="rounded-none border-b-2 border-transparent data-[state=active]:border-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none px-4 py-3 text-sm font-medium text-muted-foreground data-[state=active]:text-foreground gap-2"
            >
              <FileText className="w-3.5 h-3.5" />
              Pages
              <span className="ml-1 text-xs bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 rounded px-1.5 py-0.5 font-mono">
                {sitePages.length}
              </span>
            </TabsTrigger>
          </TabsList>
        </div>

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
              <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground">
                <Globe className="w-8 h-8 text-zinc-300 dark:text-zinc-700" />
                <p className="text-sm">{urlSearch ? "No URLs match your filter." : "No URLs discovered yet."}</p>
              </div>
            ) : (
              <table className="w-full">
                <tbody>
                  {filteredUrls.map((url, i) => (
                    <tr
                      key={url}
                      className="group border-b border-zinc-100 dark:border-zinc-800/60 hover:bg-zinc-50 dark:hover:bg-zinc-900/40 transition-colors"
                      data-testid={`url-row-${i}`}
                    >
                      <td className="pl-8 pr-4 py-2.5 w-12 text-zinc-400 text-xs font-mono select-none">
                        {i + 1}
                      </td>
                      <td className="py-2.5 pr-4 text-sm text-zinc-700 dark:text-zinc-300 font-mono">
                        {url}
                      </td>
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
              <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground">
                <FileText className="w-8 h-8 text-zinc-300 dark:text-zinc-700" />
                <p className="text-sm">No pages processed yet.</p>
              </div>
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
                      <td className="px-4 py-3">
                        <span className="text-sm text-muted-foreground">{page.prompts.length}</span>
                      </td>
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
