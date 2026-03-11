import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, Globe, ArrowRight, Server, CheckCircle2, AlertCircle } from "lucide-react";

import { optimizeRequestSchema, type OptimizeRequest } from "@shared/schema";
import { useOptimize } from "@/hooks/use-optimization";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { JsonViewer } from "@/components/json-viewer";

export default function Home() {
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const optimizeMutation = useOptimize();

  const form = useForm<OptimizeRequest>({
    resolver: zodResolver(optimizeRequestSchema),
    defaultValues: {
      domain: "worldfitness.com.au",
    },
  });

  const onSubmit = (data: OptimizeRequest) => {
    setHasSubmitted(true);
    optimizeMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      {/* Subtle background decoration */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-3xl h-[500px] bg-gradient-to-b from-zinc-100 to-transparent dark:from-zinc-900 dark:to-transparent opacity-50 pointer-events-none -z-10" />

      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-24 sm:py-32 flex flex-col">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="space-y-4 mb-12"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-900 text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-4 border border-zinc-200/50 dark:border-zinc-800/50">
            <Activity className="w-3.5 h-3.5" />
            <span>Webhook Trigger Interface</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-medium tracking-tight text-foreground">
            Domain Optimization
          </h1>
          <p className="text-lg text-muted-foreground max-w-xl leading-relaxed">
            Trigger the external optimization workflow for a specific domain. The payload will be automatically formatted and sent to the configured webhook.
          </p>
        </motion.div>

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
                      <FormLabel className="text-zinc-600 dark:text-zinc-400 font-medium">Target Domain</FormLabel>
                      <div className="flex flex-col sm:flex-row gap-4 mt-2">
                        <FormControl>
                          <div className="relative flex-1">
                            <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-400" />
                            <Input 
                              placeholder="e.g. example.com" 
                              className="pl-11 h-12 text-base rounded-xl bg-zinc-50/50 dark:bg-zinc-900/50 border-zinc-200 dark:border-zinc-800 focus-visible:ring-zinc-900 dark:focus-visible:ring-zinc-300 transition-all shadow-none"
                              {...field} 
                            />
                          </div>
                        </FormControl>
                        <Button 
                          type="submit" 
                          disabled={optimizeMutation.isPending}
                          className="h-12 px-8 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-200 dark:text-black font-medium transition-all shadow-md shadow-zinc-900/10 hover:shadow-lg hover:shadow-zinc-900/20 active:scale-[0.98]"
                        >
                          {optimizeMutation.isPending ? (
                            <motion.div
                              animate={{ rotate: 360 }}
                              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                              className="mr-2"
                            >
                              <Activity className="w-5 h-5 opacity-70" />
                            </motion.div>
                          ) : (
                            <Server className="w-5 h-5 mr-2 opacity-70" />
                          )}
                          Execute Run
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

        <AnimatePresence mode="wait">
          {hasSubmitted && (
            <motion.div
              key="results"
              initial={{ opacity: 0, height: 0, marginTop: 0 }}
              animate={{ opacity: 1, height: "auto", marginTop: 48 }}
              exit={{ opacity: 0, height: 0, marginTop: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="space-y-4">
                <div className="flex items-center gap-3 pb-2 border-b border-zinc-100 dark:border-zinc-800/50">
                  <div className="flex items-center justify-center w-8 h-8 rounded-full bg-zinc-100 dark:bg-zinc-900">
                    {optimizeMutation.isPending ? (
                       <Activity className="w-4 h-4 text-zinc-500 animate-pulse" />
                    ) : optimizeMutation.isSuccess ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600 dark:text-green-500" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-500" />
                    )}
                  </div>
                  <div>
                    <h3 className="text-base font-medium">Response Payload</h3>
                    <p className="text-sm text-muted-foreground">
                      {optimizeMutation.isPending 
                        ? "Waiting for webhook to process..." 
                        : optimizeMutation.isSuccess 
                          ? "Run completed successfully" 
                          : "Run encountered an error"}
                    </p>
                  </div>
                </div>

                <div className="pt-2">
                  {optimizeMutation.isPending ? (
                    <div className="h-48 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/20 flex flex-col items-center justify-center gap-4 text-zinc-500">
                      <motion.div
                         animate={{ y: [0, -5, 0] }}
                         transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                      >
                         <ArrowRight className="w-6 h-6 rotate-90 opacity-50" />
                      </motion.div>
                      <span className="text-sm font-medium tracking-wide uppercase">Connecting</span>
                    </div>
                  ) : optimizeMutation.isSuccess ? (
                    <JsonViewer data={optimizeMutation.data} />
                  ) : optimizeMutation.isError ? (
                    <div className="p-6 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 text-red-800 dark:text-red-400">
                      <p className="font-medium mb-1">Request failed</p>
                      <p className="text-sm opacity-80">{optimizeMutation.error?.message || "An unknown error occurred"}</p>
                    </div>
                  ) : null}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
