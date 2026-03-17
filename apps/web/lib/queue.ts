import { Queue } from "bullmq";
import type { ScanJobPayload } from "@canary/types";

const SCAN_QUEUE_NAME = "scan";
const SCAN_JOB_NAME = "scan";
type ScanQueueName = typeof SCAN_JOB_NAME;

let scanQueue: Queue<ScanJobPayload, void, ScanQueueName> | null = null;

function getScanQueue(): Queue<ScanJobPayload, void, ScanQueueName> {
  if (scanQueue) {
    return scanQueue;
  }

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    throw new Error("REDIS_URL is required to enqueue scan jobs");
  }

  scanQueue = new Queue<ScanJobPayload, void, ScanQueueName>(SCAN_QUEUE_NAME, {
    connection: {
      url: redisUrl,
      maxRetriesPerRequest: null
    }
  });

  return scanQueue;
}

export async function enqueueScan(payload: ScanJobPayload): Promise<void> {
  const queue = getScanQueue();
  await queue.add(SCAN_JOB_NAME, payload);
}
