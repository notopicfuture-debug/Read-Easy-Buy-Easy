const { test, expect } = require("@playwright/test");

test("Admin finance dashboard exposes country payment and withdrawal controls", async ({ page }) => {
  await page.goto("/admin.html");
  await expect(page.locator("#countryPolicyCountry")).toHaveValue("BD");
  await expect(page.locator("#countryPolicyCurrency")).toBeAttached();
  await expect(page.locator("#countryPolicyMinimum")).toBeAttached();
  await expect(page.locator("#countryCheckoutCard")).toBeAttached();
  await expect(page.locator("#countryCheckoutBank")).toBeAttached();
  await expect(page.locator("#countryCheckoutLocal")).toBeAttached();
  await expect(page.locator("#countryPayoutBank")).toBeAttached();
  await expect(page.locator("#countryPayoutLocal")).toBeAttached();
});

test("Creator wallet uses selected local currency and country payout rules", async ({ page }) => {
  await page.route("**/assets/js/creator-dashboard.js", route => route.abort());
  await page.goto("/creator.html");
  await expect(page.locator("#payoutCountry")).toBeAttached();
  await expect(page.locator("#productPayoutAmount")).toHaveAttribute("min", "0");
  await expect(page.locator("#productPayoutMethod")).toBeAttached();
  await expect(page.locator("#productPayoutStatus")).toContainText("Other countries: verified bank account only");
});

test("Checkout country choices include Bangladesh and international countries", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('#buyerCountrySelect option[value="BD"]')).toHaveCount(1);
  await expect(page.locator('#buyerCountrySelect option[value="US"]')).toHaveCount(1);
  await expect(page.locator('#buyerCountrySelect option[value="DE"]')).toHaveCount(1);
});
