import { queryOptions } from "@tanstack/react-query";
import { getOverviewFn } from "@/lib/context-war.functions";

export const overviewQuery = queryOptions({
  queryKey: ["overview"],
  queryFn: () => getOverviewFn(),
});
