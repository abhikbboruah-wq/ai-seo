import { useMutation } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { OptimizeRequest, OptimizeResponse } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export function useOptimize() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: OptimizeRequest): Promise<OptimizeResponse> => {
      const res = await fetch(api.optimization.call.path, {
        method: api.optimization.call.method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 400) {
          const errorData = await res.json();
          throw new Error(errorData.message || "Validation failed");
        }
        throw new Error("Failed to process optimization request");
      }

      return await res.json();
    },
    onError: (error) => {
      toast({
        title: "Optimization Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
