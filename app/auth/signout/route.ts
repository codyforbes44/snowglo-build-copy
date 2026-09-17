import { completeSiteSignOut } from "@/app/site-auth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return completeSiteSignOut(request);
}
