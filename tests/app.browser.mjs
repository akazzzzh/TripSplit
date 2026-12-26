import { test, expect } from "@playwright/test";
test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    () => (
      localStorage.setItem("tripsplit-guest", "1"),
      localStorage.setItem("tripsplit-demo", "1")
    ),
  );
});
const groupId = (page) =>
  page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("tripsplit-v1")).groups.find(
        (g) => g.name === "Krabi",
      ).id,
  );
async function openGroup(page) {
  await page.goto("/");
  await expect(page.locator(".side-groups a").first()).toBeVisible();
  const id = await groupId(page);
  await page.goto("/g/" + id);
  await expect(page.locator("#main h1")).toHaveText("Krabi");
  return id;
}
async function data(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("tripsplit-v1")));
}
test("Home and group show exact reference totals; every main route opens", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const id = await openGroup(page);
  for (const [route, title] of [
    ["balances", "Krabi"],
    ["settle", "Krabi"],
    ["payments", "Krabi"],
    ["people", "Krabi"],
    ["", "Krabi"],
  ]) {
    await page.goto("/g/" + id + (route ? "/" + route : ""));
    await expect(page.locator("#main h1")).toHaveText(title);
  }
  for (const route of ["/groups", "/activity", "/settings", "/groups/new"]) {
    await page.goto(route);
    await expect(page.locator("#main")).toBeVisible();
  }
  await page.goto("/g/" + id + "/settle");
  await expect(page.getByText("4 payments to settle the group")).toBeVisible();
  await page.getByRole("link", { name: "Direct", exact: true }).click();
  await expect(page.getByText("15 individual debts")).toBeVisible();
  expect(errors).toEqual([]);
});
test("Live expense parser previews, exclusion works in every mode, Enter adds, delete and Undo restore", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.goto("/g/" + id + "/add");
  const input = page.locator("[data-field=text]");
  await input.fill("Dinner 2400, Asha paid");
  await expect(page.locator(".panel-foot .status")).toHaveText(
    "Split equally - \u0e3f400 / person",
  );
  for (const mode of ["Equally", "Amounts", "Percent", "Shares"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await page
      .getByRole("checkbox", { name: "Exclude Tara", exact: true })
      .click();
    await expect(
      page.getByRole("checkbox", { name: "Include Tara", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("checkbox", { name: "Include Tara", exact: true })
      .click();
  }
  await page.getByRole("button", { name: "Shares", exact: true }).click();
  await input.fill("");
  await input.fill("taxi 900 by kabir without tara");
  await expect(page.locator(".panel-foot .status")).toHaveText("You owe ₹486");
  await input.press("Enter");
  await expect(page.locator("#overlay")).toBeEmpty();
  let state = await data(page);
  expect(state.groups.find((g) => g.id === id).expenses).toHaveLength(12);
  const exp = state.groups.find((g) => g.id === id).expenses.at(-1);
  expect(exp.title).toBe("taxi");
  expect(exp.shares.Tara).toBeUndefined();
  await page.goto("/g/" + id + "/e/" + exp.id);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.locator("#toast button").click();
  state = await data(page);
  expect(
    state.groups.find((g) => g.id === id).expenses.find((e) => e.id === exp.id)
      .deleted,
  ).not.toBe(true);
});
test("New-group picture matching and manual locks survive name changes; group creates", async ({
  page,
}) => {
  await page.goto("/groups/new");
  for (const [name, image] of [
    ["Kabir's birthday", "birthday"],
    ["Goa, March", "beach"],
    ["Flat 402", "home"],
  ]) {
    await page.locator("#group-name").fill(name);
    await expect(page.locator("#new-picture-preview img")).toHaveAttribute(
      "src",
      new RegExp("/" + image + "_?"),
    );
  }
  await page.locator("[data-action=new-pick][data-picture=wedding]").click();
  await page.locator("#group-name").fill("Goa, March");
  await expect(page.locator("#new-picture-preview img")).toHaveAttribute(
    "src",
    /wedding/,
  );
  await page.locator("#group-people").fill("Asha, Kabir");
  await page
    .getByRole("button", { name: "Create Goa, March", exact: true })
    .click();
  await expect(page.locator("#main h1")).toHaveText("Goa, March");
  const state = await data(page),
    g = state.groups.find((g) => g.name === "Goa, March");
  expect(g.picture).toBe("wedding");
  expect(g.pictureChosen).toBe(true);
  expect(g.members).toHaveLength(3);
});
test("Offline reload, three expenses queued, reconnect sends once with no duplicates", async ({
  page,
  context,
}) => {
  const id = await openGroup(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#main h1")).toHaveText("Krabi");
  for (let i = 0; i < 3; i++) {
    await page.goto("/g/" + id + "/add");
    await page.locator("[data-field=text]").fill("Offline meal ₹" + (100 + i));
    await page.locator("[data-field=text]").press("Enter");
    await expect(page.locator("#overlay")).toBeEmpty();
  }
  expect((await data(page)).queue).toHaveLength(3);
  await context.setOffline(false);
  await expect.poll(async () => (await data(page)).queue.length).toBe(0);
  const response = await page.request.get("/api/bootstrap"),
    g = (await response.json()).groups.find((g) => g.id === id);
  expect(g.expenses.filter((e) => e.title === "Offline meal")).toHaveLength(3);
});
test("Partial payment blocks overpay, records part, and can be undone", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.goto("/g/" + id + "/pay?from=You&to=Asha&amount=375800");
  await page.locator("#payment-amount").fill("4000");
  await page.getByRole("button", { name: "Mark as paid", exact: true }).click();
  await expect(page.locator("#payment-error")).toContainText("₹3,758");
  await page.locator("#payment-amount").fill("1000");
  await page.getByRole("button", { name: "Mark as paid", exact: true }).click();
  await expect(page.locator("#overlay")).toBeEmpty();
  let g = (await data(page)).groups.find((g) => g.id === id);
  expect(g.payments.at(-1).amount).toBe(100000);
  await page.goto("/g/" + id + "/payments");
  await page.locator("[data-action=undo-payment]").first().click();
  g = (await data(page)).groups.find((g) => g.id === id);
  expect(g.payments.at(-1).deleted).toBe(true);
});
test("Responsive frames and both themes have no horizontal overflow or layout movement", async ({
  page,
}) => {
  test.setTimeout(180000);
  const id = await openGroup(page);
  for (const width of [320, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const route of [
      "/",
      "/g/" + id,
      "/g/" + id + "/settle",
      "/groups/new",
      "/groups",
    ]) {
      await page.goto(route, { waitUntil: "domcontentloaded" });
      await expect(page.locator("#main h1:visible")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => {
          document.documentElement.dataset.theme = "dark";
          return (
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth + 1
          );
        }),
        `dark overflow at ${width}: ${route}`,
      ).toBe(true);
      const before = await page.locator("#main").boundingBox();
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
      const after = await page.locator("#main").boundingBox();
      expect(after).toEqual(before);
      expect(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <=
            document.documentElement.clientWidth + 1,
        ),
        `light overflow at ${width}: ${route}`,
      ).toBe(true);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      expect(overflow, `overflow at ${width}: ${route}`).toBe(false);
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "dark";
      });
    }
    if (width === 390 || width === 1440) {
      await page.goto("/g/" + id);
      await page.screenshot({
        path: `test-results/verified-group-${width}.png`,
        fullPage: false,
      });
    }
  }
});
test("Simultaneous edit conflict presents both versions and keeps selected one", async ({
  page,
}) => {
  const id = await openGroup(page);
  const g = (await data(page)).groups.find((g) => g.id === id);
  await page.goto("/g/" + id + "/e/flights/edit");
  const remote = structuredClone(g);
  remote.expenses[0].title = "Other person’s flights";
  const response = await page.request.post("/api/changes", {
    data: {
      id: crypto.randomUUID(),
      group: remote,
      baseVersion: g.version,
      action: "Edited flights",
    },
  });
  expect(response.ok()).toBe(true);
  await page.locator("[data-field=text]").fill("My flights ₹74400");
  await page.locator("[data-editor=save]").click();
  await expect(page.getByText("Two versions of this group")).toBeVisible();
  await page.getByRole("button", { name: "Keep theirs", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await data(page)).groups.find((g) => g.id === id).expenses[0].title,
    )
    .toBe("Other person’s flights");
});
test("Picture gallery selection persists and theme swaps the asset", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.goto("/g/" + id + "/picture");
  await page.locator("[data-action=picture-pick][data-picture=beach]").click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.locator(".group-hero .hero-image")).toHaveAttribute(
    "src",
    /beach-960.webp/,
  );
  await page.locator("[data-action=theme]").click();
  await expect(page.locator(".group-hero .hero-image")).toHaveAttribute(
    "src",
    /beach_day-960.webp/,
  );
  await page.reload();
  expect((await data(page)).groups.find((g) => g.id === id).pictureChosen).toBe(
    true,
  );
});

test("Several payers and percent splits conserve the exact amount", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.goto("/g/" + id + "/add");
  await page.locator("[data-field=text]").fill("Dinner ₹100");
  await page.getByRole("button", { name: "Percent", exact: true }).click();
  for (const [name, value] of [
    ["You", "20"],
    ["Asha", "20"],
    ["Kabir", "20"],
    ["Meera", "20"],
    ["Dev", "10"],
    ["Tara", "10"],
  ])
    await page.locator(`[data-field=value][data-name="${name}"]`).fill(value);
  await page.locator("summary").click();
  await page.getByRole("checkbox", { name: "Several people paid" }).check();
  await page.locator("[data-field=payValue][data-name=You]").fill("60");
  await page.locator("[data-field=payValue][data-name=Asha]").fill("40");
  await expect(page.locator("[data-editor=save]")).toBeEnabled();
  await page.locator("[data-editor=save]").click();
  await expect(page.locator("#overlay")).toBeEmpty();
  const e = (await data(page)).groups.find((g) => g.id === id).expenses.at(-1);
  expect(e.payers).toEqual({ You: 6000, Asha: 4000 });
  expect(e.shares).toEqual({
    You: 2000,
    Asha: 2000,
    Kabir: 2000,
    Meera: 2000,
    Dev: 1000,
    Tara: 1000,
  });
});
test("Monthly bills create once in the selected month and closed months keep their record", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".side-groups a").first()).toBeVisible();
  const state = await data(page),
    id = state.groups.find((g) => g.kind === "home").id;
  await page.goto("/g/" + id);
  await page.locator("#month-select").evaluate((el) => {
    el.value = "2027-01";
  });
  await page.locator("#month-select").dispatchEvent("change");
  await page
    .getByRole("button", { name: "Add monthly bills", exact: true })
    .click();
  let g = (await data(page)).groups.find((g) => g.id === id);
  expect(g.expenses.filter((e) => e.date.startsWith("2027-01"))).toHaveLength(
    3,
  );
  await page
    .getByRole("button", { name: "Add monthly bills", exact: true })
    .click();
  g = (await data(page)).groups.find((g) => g.id === id);
  expect(g.expenses.filter((e) => e.date.startsWith("2027-01"))).toHaveLength(
    3,
  );
  await page.getByRole("button", { name: "Close month", exact: true }).click();
  expect(
    (await data(page)).groups.find((g) => g.id === id).closedMonths,
  ).toContain("2027-01");
});
test("Photo upload strips metadata and image export produces a real PNG", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.goto("/g/" + id + "/picture/photo");
  const { default: sharp } = await import("sharp");
  const image = await sharp({
    create: { width: 1000, height: 700, channels: 3, background: "#0C1817" },
  })
    .jpeg()
    .withMetadata()
    .toBuffer();
  await page.locator("#photo-file").setInputFiles({
    name: "holiday.jpg",
    mimeType: "image/jpeg",
    buffer: image,
  });
  await expect(page.locator("#save-photo")).toBeEnabled();
  await page.locator("#save-photo").click();
  await expect(page.locator("#overlay")).toBeEmpty();
  const g = (await data(page)).groups.find((g) => g.id === id),
    saved = Buffer.from(g.photo.split(",")[1], "base64"),
    metadata = await sharp(saved).metadata();
  expect(metadata.exif).toBeUndefined();
  expect(metadata.width).toBe(1200);
  await page.goto("/g/" + id + "/share");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Image", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("Krabi-summary.png");
  const exported = await sharp(await download.path()).metadata();
  expect(exported.width).toBe(1080);
  expect(exported.height).toBe(1350);
});
test("Keyboard Escape preserves the expense draft and moves back one page", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.keyboard.press("n");
  await expect(page.locator("[data-field=text]")).toBeVisible();
  await page.locator("[data-field=text]").fill("Draft lunch ₹1500");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(new RegExp("/g/" + id + "$"));
  await page.keyboard.press("n");
  await expect(page.locator("[data-field=text]")).toHaveValue(
    "Draft lunch ₹1500",
  );
  await page.keyboard.press("Tab");
  expect(
    await page.evaluate(
      () => document.activeElement.closest("[role=dialog]") !== null,
    ),
  ).toBe(true);
});

test("UPI return requires confirmation and retains a partial payment amount", async ({
  page,
}) => {
  const id = await openGroup(page);
  await page.evaluate(
    (id) =>
      sessionStorage.setItem(
        "upi-pending",
        JSON.stringify({
          groupId: id,
          from: "You",
          to: "Asha",
          amount: 100000,
        }),
      ),
    id,
  );
  await page.goto("/g/" + id + "/pay?from=You&to=Asha&amount=375800");
  await expect(page.locator("#payment-amount")).toHaveValue("1000.00");
  let g = (await data(page)).groups.find((g) => g.id === id);
  expect(g.payments).toHaveLength(3);
  await page.getByRole("button", { name: "Yes, paid", exact: true }).click();
  await expect(page.locator("#overlay")).toBeEmpty();
  g = (await data(page)).groups.find((g) => g.id === id);
  expect(g.payments.at(-1).amount).toBe(100000);
});

test("A revoked public summary is rejected on an in-app revisit", async ({
  page,
  browser,
}) => {
  const id = await openGroup(page);
  const r = await page.request.post("/api/share", {
    data: { groupId: id, type: "summary", expenses: false, people: true },
  });
  expect(r.ok()).toBe(true);
  const { code } = await r.json(),
    context = await browser.newContext(),
    guest = await context.newPage();
  await guest.goto("http://127.0.0.1:3100/s/" + code);
  await expect(guest.locator("#main h1")).toHaveText("Krabi");
  await page.request.post("/api/share", {
    data: { groupId: id, type: "summary", disable: true },
  });
  await guest.locator("a.logo").click();
  await expect(guest.locator(".sidebar")).toBeVisible();
  await guest.evaluate((code) => {
    const a = document.createElement("a");
    a.href = "/s/" + code;
    document.body.append(a);
    a.click();
  }, code);
  await expect(guest.locator("#main h1")).toHaveText("This link is off");
  await context.close();
});
