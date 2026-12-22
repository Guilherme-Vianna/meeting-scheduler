import { syncAll } from "@/server/services/google";

// Called once a day by the Vercel cron in vercel.json
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response(null, { status: 401 });
  await syncAll();
  return new Response();
}
