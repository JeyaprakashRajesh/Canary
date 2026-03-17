import { expect, test } from "@playwright/test";

test("submit URL then view report exports", async ({ page }) => {
  await page.route("**/api/scans", async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }

    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        scan: {
          id: "scan-e2e",
          status: "queued"
        }
      })
    });
  });

  let pollCount = 0;
  await page.route("**/api/scans/scan-e2e", async (route) => {
    pollCount += 1;

    const payload = pollCount < 2
      ? {
        scan: {
          id: "scan-e2e",
          url: "https://example.com",
          status: "running",
          violations: []
        }
      }
      : {
        scan: {
          id: "scan-e2e",
          url: "https://example.com",
          status: "complete",
          violations: [
            {
              id: "v1",
              type: "image-alt",
              wcagLevel: "A",
              selector: "img.hero",
              impact: "moderate",
              fix: {
                codeBefore: "<img src=\"hero.jpg\">",
                codeAfter: "<img src=\"hero.jpg\" alt=\"\">",
                description: "Add decorative alt text"
              },
              contrastResult: null
            }
          ]
        }
      };

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload)
    });
  });

  await page.goto("/scan");
  await page.getByPlaceholder("https://example.com").fill("https://example.com");
  await page.getByRole("button", { name: "Start Scan" }).click();

  await expect(page).toHaveURL(/\/scan\/scan-e2e$/);
  await expect(page.getByText("Status: complete")).toBeVisible();

  const csvButton = page.getByRole("link", { name: "Export CSV" });
  const pdfButton = page.getByRole("link", { name: "Export PDF" });

  await expect(csvButton).toBeVisible();
  await expect(pdfButton).toBeVisible();
  await expect(csvButton).toHaveAttribute("href", "/api/scans/scan-e2e/export?format=csv");
  await expect(pdfButton).toHaveAttribute("href", "/api/scans/scan-e2e/export?format=pdf");
});
