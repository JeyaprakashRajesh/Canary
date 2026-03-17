import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { runScan } from "./scanner";

const openServers = new Set<ReturnType<typeof createServer>>();

afterEach(async () => {
  await Promise.all(
    [...openServers].map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        })
    )
  );
  openServers.clear();
});

describe("runScan integration", () => {
  it(
    "detects violations on a known-bad fixture page",
    async () => {
      const html = `<!doctype html>
<html>
  <head><title>Known Bad Fixture</title></head>
  <body>
    <img src="/hero.jpg">
    <input type="text" />
  </body>
</html>`;

      const server = createServer((_, response) => {
        response.statusCode = 200;
        response.setHeader("Content-Type", "text/html");
        response.end(html);
      });
      openServers.add(server);

      await new Promise<void>((resolve) => {
        server.listen(0, "127.0.0.1", () => resolve());
      });

      const port = (server.address() as AddressInfo).port;
      const url = `http://127.0.0.1:${port}`;

      const report = await runScan(url, {
        runOnly: {
          type: "rule",
          values: ["image-alt", "label"]
        },
        timeoutMs: 20_000
      });

      expect(report.violations.length).toBeGreaterThan(0);
      expect(report.violations.some((violation) => violation.ruleId === "image-alt")).toBe(true);
    },
    60_000
  );
});
