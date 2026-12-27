import { getAuth, prepareAuthStorage } from "@/server/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  await prepareAuthStorage();
  return getAuth().handler(request);
}

export async function POST(request: Request) {
  await prepareAuthStorage();
  return getAuth().handler(request);
}
