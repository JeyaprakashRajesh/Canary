import { startScanWorker, stopScanWorker } from "./queue";

async function bootstrap(): Promise<void> {
  await startScanWorker();
  console.log("Canary worker started and listening for scan jobs");
}

async function shutdown(signal: NodeJS.Signals): Promise<void> {
  console.log(`Received ${signal}; shutting down worker`);
  try {
    await stopScanWorker();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

bootstrap().catch((error) => {
  console.error("Worker failed to start", error);
  process.exit(1);
});
