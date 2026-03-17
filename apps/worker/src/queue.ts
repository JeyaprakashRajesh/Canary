import { PrismaClient } from "@canary/db";
import type { ScanJobPayload, ScanStatus } from "@canary/types";
import { Job, Queue, QueueEvents, Worker } from "bullmq";
import { suggestFixForViolation } from "./fixer";
import { runScan } from "./scanner";

const SCAN_QUEUE_NAME = "scan";
const SCAN_JOB_NAME = "scan";
type ScanQueueName = typeof SCAN_JOB_NAME;

const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: "exponential" as const,
    delay: 2000
  },
  removeOnComplete: 100,
  removeOnFail: 200
};

type ScanJobProgress = {
  stage: ScanStatus;
  percent: number;
  message: string;
};

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) {
  throw new Error("REDIS_URL is required to run the queue worker");
}

const prisma = new PrismaClient();

function createRedisConnection() {
  return {
    url: redisUrl,
    maxRetriesPerRequest: null
  };
}

const scanQueue = new Queue<ScanJobPayload, void, ScanQueueName>(SCAN_QUEUE_NAME, {
  connection: createRedisConnection(),
  defaultJobOptions: DEFAULT_JOB_OPTIONS
});

let scanQueueEvents: QueueEvents | null = null;
let scanWorker: Worker<ScanJobPayload, void, ScanQueueName> | null = null;

async function updateScanStatus(scanId: string, status: ScanStatus): Promise<void> {
  await prisma.scan.update({
    where: { id: scanId },
    data: { status }
  });
}

async function persistViolations(scanId: string, report: Awaited<ReturnType<typeof runScan>>): Promise<void> {
  await prisma.violation.deleteMany({
    where: { scanId }
  });

  for (const violation of report.violations) {
    const createdViolation = await prisma.violation.create({
      data: {
        scanId,
        type: violation.ruleId,
        wcagLevel: violation.wcag.level,
        selector: violation.selector,
        impact: violation.impact
      }
    });

    if (violation.contrast) {
      await prisma.contrastResult.create({
        data: {
          violationId: createdViolation.id,
          ratio: violation.contrast.ratio,
          required: violation.contrast.required,
          fg: violation.contrast.foreground,
          bg: violation.contrast.background
        }
      });
    }

    const suggestedFix = suggestFixForViolation(violation);
    if (suggestedFix) {
      await prisma.fix.create({
        data: {
          violationId: createdViolation.id,
          codeBefore: suggestedFix.codeBefore,
          codeAfter: suggestedFix.codeAfter,
          description: suggestedFix.description
        }
      });
    }
  }
}

async function processScanJob(job: Job<ScanJobPayload>): Promise<void> {
  const { scanId, url } = job.data;

  await updateScanStatus(scanId, "running");
  await job.updateProgress({
    stage: "running",
    percent: 10,
    message: "Scan picked up by worker"
  } satisfies ScanJobProgress);

  try {
    await job.updateProgress({
      stage: "running",
      percent: 35,
      message: "Running page accessibility scan"
    } satisfies ScanJobProgress);

    const report = await runScan(url);

    await job.updateProgress({
      stage: "running",
      percent: 75,
      message: "Persisting violations to database"
    } satisfies ScanJobProgress);

    await persistViolations(scanId, report);
    await updateScanStatus(scanId, "complete");

    await job.updateProgress({
      stage: "complete",
      percent: 100,
      message: "Scan complete"
    } satisfies ScanJobProgress);
  } catch (error) {
    await updateScanStatus(scanId, "failed");

    await job.updateProgress({
      stage: "failed",
      percent: 100,
      message: "Scan failed"
    } satisfies ScanJobProgress);

    throw error;
  }
}

export async function enqueueScanJob(payload: ScanJobPayload): Promise<void> {
  await scanQueue.add(SCAN_JOB_NAME as ScanQueueName, payload);
}

export async function startScanWorker(): Promise<void> {
  if (scanWorker) {
    return;
  }

  scanQueueEvents = new QueueEvents(SCAN_QUEUE_NAME, {
    connection: createRedisConnection()
  });

  scanQueueEvents.on("progress", ({ jobId, data }) => {
    console.log("scan job progress", { jobId, progress: data });
  });

  scanQueueEvents.on("failed", ({ jobId, failedReason, prev }) => {
    console.error("scan job failed", { jobId, failedReason, prev });
  });

  scanQueueEvents.on("completed", ({ jobId, returnvalue, prev }) => {
    console.log("scan job completed", { jobId, returnvalue, prev });
  });

  await scanQueueEvents.waitUntilReady();

  const configuredConcurrency = Number(process.env.WORKER_CONCURRENCY ?? "5");
  const concurrency = Number.isFinite(configuredConcurrency) && configuredConcurrency > 0
    ? configuredConcurrency
    : 5;

  const worker = new Worker<ScanJobPayload, void, ScanQueueName>(SCAN_QUEUE_NAME, processScanJob, {
    connection: createRedisConnection(),
    concurrency
  });

  worker.on("error", (error) => {
    console.error("scan worker error", error);
  });

  await worker.waitUntilReady();
  scanWorker = worker;

  console.log("Scan worker is ready", {
    queue: SCAN_QUEUE_NAME,
    concurrency
  });
}

export async function stopScanWorker(): Promise<void> {
  if (scanWorker) {
    await scanWorker.close();
    scanWorker = null;
  }

  if (scanQueueEvents) {
    await scanQueueEvents.close();
    scanQueueEvents = null;
  }

  await scanQueue.close();
  await prisma.$disconnect();
}
