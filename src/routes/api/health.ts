import { createFileRoute } from "@tanstack/react-router";

// GET /api/health — verifies that the deployed server can reach the configured database.
// Never return credentials or raw database errors to an unauthenticated caller.
export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin
            .from("analysis_cases")
            .select("id", { head: true, count: "exact" });

          if (error) throw error;
          return Response.json({ status: "ok", database: "connected" });
        } catch (error) {
          console.error("Health check failed", error);
          return Response.json(
            { status: "error", database: "unavailable" },
            { status: 503 },
          );
        }
      },
    },
  },
});
