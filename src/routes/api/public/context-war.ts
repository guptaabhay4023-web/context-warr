import { createFileRoute } from "@tanstack/react-router";
import { handleContextWarRequest, methodNotAllowed, preflight } from "@/lib/engine/api";

// POST /api/public/context-war
// Takes { case_id, question, documents } and answers { decision, evidence }.
// It only reads the request and never touches saved data, so it needs no key.
export const Route = createFileRoute("/api/public/context-war")({
  server: {
    handlers: {
      POST: async ({ request }) => handleContextWarRequest(request),
      OPTIONS: async () => preflight(),
      GET: async () => methodNotAllowed(),
    },
  },
});
