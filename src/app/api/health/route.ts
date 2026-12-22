import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/db";
import { checkRedisHealth, checkS3Health } from "@/lib/infra";

export async function GET() {
  const [database, redis, storage] = await Promise.all([
    checkDatabaseHealth(),
    checkRedisHealth(),
    checkS3Health(),
  ]);

  const healthy = database.ok;
  return NextResponse.json(
    {
      status: healthy ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      services: {
        database,
        redis,
        storage,
      },
    },
    { status: healthy ? 200 : 503 }
  );
}
