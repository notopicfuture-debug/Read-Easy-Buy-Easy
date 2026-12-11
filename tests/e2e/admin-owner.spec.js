const { test, expect } = require("@playwright/test");

test("Owner dashboard reuses the website session and exposes creator publishing", async ({ page }) => {
  await page.goto("/admin.html");
  await expect(page.locator('a[href="index.html?adminUpload=1"]')).toBeAttached();
  await expect(page.locator('a[href="creator.html"]')).toBeAttached();
  await expect(page.locator("#announcementComposer")).toBeAttached();
  await expect(page.locator("#announcementTitle")).toHaveAttribute("maxlength", "120");
  await expect(page.locator("#announcementMessage")).toHaveAttribute("maxlength", "2000");
  await expect(page.locator("#announcementPostId")).toBeAttached();
});

test("Main website and Profile expose an Owner-only dashboard shortcut", async ({ page }) => {
  await page.goto("/index.html");
  await expect(page.locator("#adminDashboardShortcut")).toHaveAttribute("href", "admin.html");
  await page.goto("/profile.html");
  await expect(page.locator("#adminDashboardShortcut")).toHaveAttribute("href", "admin.html");
});

test("Owner uploads are prioritized in the live feed query and sort", async ({ page }) => {
  const response = await page.request.get("/assets/js/feed/remote-feed.js");
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain('.order("admin_priority",{ascending:false})');
  expect(source).toContain("a.admin_priority===true");
  expect(source).toContain("bOwnerPriority-aOwnerPriority");
});

test("Admin publish shortcut opens the existing upload form through the shared event", async ({ page }) => {
  const response = await page.request.get("/assets/js/upload-system.js");
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain('window.addEventListener("reb:open-upload",()=>openUpload())');
  const authResponse = await page.request.get("/assets/js/auth.js");
  expect(authResponse.ok()).toBeTruthy();
  expect(await authResponse.text()).toContain("openOwnerUploadFromDeepLink");
});

test("Profile notifications can open an announcement's linked post", async ({ page }) => {
  const response = await page.request.get("/assets/js/profile-data.js");
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain('select("id,title,message,post_id,notification_type,is_read,created_at")');
  expect(source).toContain('index.html?post=');
});

test("Every verified admin role routes from the avatar and Profile page to Admin Dashboard", async ({ page }) => {
  const authResponse = await page.request.get("/assets/js/auth.js");
  expect(authResponse.ok()).toBeTruthy();
  const authSource = await authResponse.text();
  expect(authSource).toContain("adminAccessRole=!error&&!!role");
  expect(authSource).toContain('if(!error&&role)location.assign("admin.html")');
  expect(authSource).toContain('profileLink.href=adminAccessRole?"admin.html":"profile.html"');

  const profileResponse = await page.request.get("/assets/js/profile-data.js");
  expect(profileResponse.ok()).toBeTruthy();
  const profileSource = await profileResponse.text();
  expect(profileSource).toContain('if(role){creatorRouteBusy=true;location.replace("admin.html");return;}');
  expect(profileSource).toContain('adminLink.hidden=!!roleError||!role');
});
