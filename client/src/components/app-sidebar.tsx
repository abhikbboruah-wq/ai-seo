import { Link, useLocation } from "wouter";
import { Globe, FlaskConical, Database, Activity } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import type { PageWithPrompts, Site } from "@shared/schema";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";

const navItems = [
  { title: "Register Sites", url: "/", icon: Activity },
  { title: "Data", url: "/data", icon: Database },
  { title: "API Tester", url: "/test", icon: FlaskConical },
];

export function AppSidebar() {
  const [location] = useLocation();

  const { data: pages } = useQuery<PageWithPrompts[]>({
    queryKey: ["/api/pages"],
  });

  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ["/api/sites"],
    refetchInterval: 5000,
  });

  const registeredSites = sites.filter(s => s.totalUrls > 0);

  const totalPages = pages?.length ?? 0;
  const totalPrompts = pages?.reduce((acc, p) => acc + p.prompts.length, 0) ?? 0;

  return (
    <Sidebar>
      <SidebarHeader className="px-4 py-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Globe className="w-4 h-4" />
          </div>
          <span className="font-semibold text-sm text-sidebar-foreground">AI Optimization</span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={location === item.url}
                    data-testid={`link-${item.title.toLowerCase().replace(" ", "-")}`}
                  >
                    <Link href={item.url}>
                      <item.icon className="w-4 h-4" />
                      <span>{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                  {item.title === "Data" && totalPages > 0 && (
                    <SidebarMenuBadge>{totalPages}</SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {registeredSites.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Projects</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {registeredSites.map((site) => (
                  <SidebarMenuItem key={site.id}>
                    <SidebarMenuButton
                      asChild
                      isActive={location === `/sites/${site.id}`}
                      data-testid={`link-site-${site.id}`}
                    >
                      <Link href={`/sites/${site.id}`}>
                        <div className="w-4 h-4 shrink-0 rounded overflow-hidden flex items-center justify-center bg-zinc-100 dark:bg-zinc-800">
                          <img
                            src={`https://www.google.com/s2/favicons?domain=${site.domain}&sz=32`}
                            alt={site.domain}
                            className="w-4 h-4"
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                          />
                        </div>
                        <span className="truncate">{site.domain}</span>
                      </Link>
                    </SidebarMenuButton>
                    <SidebarMenuBadge>{site.totalUrls.toLocaleString()}</SidebarMenuBadge>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}

        {pages && pages.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Saved Pages</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {pages.map((page) => (
                  <SidebarMenuItem key={page.id}>
                    <SidebarMenuButton asChild className="h-auto py-2">
                      <Link href="/data">
                        <Globe className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-medium truncate leading-snug">
                            {page.title ?? page.pageUrl}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {page.prompts.length} prompt{page.prompts.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarFooter className="px-4 py-3 border-t border-sidebar-border">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{totalPages} pages</span>
          <span>{totalPrompts} prompts</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
