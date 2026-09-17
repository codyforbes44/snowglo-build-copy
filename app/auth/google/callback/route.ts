import { finishGoogleAuthorization } from "@/app/google-auth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return finishGoogleAuthorization(request);
}
