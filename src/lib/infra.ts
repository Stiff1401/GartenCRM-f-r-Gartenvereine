import Redis from "ioredis";
import {
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from "@aws-sdk/client-s3";

export interface ServiceStatus {
  ok: boolean;
  latencyMs?: number;
  error?: string;
}

export async function checkRedisHealth(): Promise<ServiceStatus> {
  const url = process.env.REDIS_URL ?? "redis://localhost:6379";
  const started = Date.now();
  const client = new Redis(url, {
    lazyConnect: true,
    connectTimeout: 1500,
    maxRetriesPerRequest: 0,
    retryStrategy: () => null,
  });
  client.on("error", () => {});

  try {
    await client.connect();
    await client.ping();
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Redis nicht erreichbar",
    };
  } finally {
    client.disconnect();
  }
}

export function createS3Client(): S3Client {
  return new S3Client({
    region: process.env.S3_REGION ?? "us-east-1",
    endpoint: process.env.S3_ENDPOINT ?? "http://localhost:9000",
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY ?? "minioadmin",
      secretAccessKey: process.env.S3_SECRET_KEY ?? "minioadmin123",
    },
  });
}

export async function checkS3Health(): Promise<ServiceStatus> {
  const started = Date.now();
  const bucket = process.env.S3_BUCKET ?? "garten-crm";
  const s3 = createS3Client();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
    return { ok: true, latencyMs: Date.now() - started };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "S3/RustFS nicht erreichbar",
    };
  }
}

export async function ensureS3Bucket(): Promise<void> {
  const bucket = process.env.S3_BUCKET ?? "garten-crm";
  const s3 = createS3Client();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch {
    await s3.send(new CreateBucketCommand({ Bucket: bucket }));
  }
}
