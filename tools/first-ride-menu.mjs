// Browser smoke for the real AETHER release. Build first with npm run build.
import assert from "node:assert/strict";
import { preview } from "vite";
import { launchChromium } from "./browser-launch.mjs";
import { newRun, saveJSON } from "./run-output.mjs";

const dir = newRun("first-ride-menu");
const software = process.env.PW_SOFTWARE_WEBGL === "1";
const variant = process.env.AETHER_MENU_VARIANT || "both";
const outDir = process.env.AETHER_UI_BUILD_DIR || "dist";
assert.ok(
  ["both", "desktop", "touch"].includes(variant),
  "Invalid AETHER_MENU_VARIANT",
);
const timeLimit = software ? 150000 : 55000;
const touchSize = (process.env.AETHER_MENU_TOUCH_VIEWPORT || "390x844").match(
  /^(\d{3,4})x(\d{3,4})$/,
);
assert.ok(
  touchSize && Number(touchSize[1]) >= 320 && Number(touchSize[2]) >= 480,
  "Invalid AETHER_MENU_TOUCH_VIEWPORT",
);
const touchViewport = {
  width: Number(touchSize[1]),
  height: Number(touchSize[2]),
};
// Preserve every legacy Full Settings data-key, including Advanced options.
const legacyOptions = [
  "handling",
  "manual",
  "assist",
  "abs",
  "traction",
  "style",
  "cruise",
  "camera",
  "fov",
  "speedFov",
  "reducedMotion",
  "distance",
  "height",
  "quality",
  "scale",
  "dynamic",
  "minScale",
  "film",
  "blur",
  "shadow",
  "density",
  "limit",
  "flash",
  "stats",
  "mute",
  "voice",
  "engine",
  "exhaust",
  "wind",
  "ambient",
  "rain",
  "music",
  "ui",
  "fpsCorner",
  "fpsStyle",
  "fpsSize",
  "fpsColor",
  "hud",
  "mph",
  "touch",
];
const report = {
  production: true,
  software,
  seedRidePreferences: false,
  results: {},
  errors: [],
};
const server = await preview({
  build: { outDir },
  preview: { host: "127.0.0.1", port: 0 },
});
const origin = server.resolvedUrls.local[0];
let browser;
try {
  browser = await launchChromium();
  for (const touch of variant === "both"
    ? [false, true]
    : [variant === "touch"]) {
    const machine = touch ? "touch" : "desktop";
    const viewport = touch
      ? touchViewport
      : software
        ? { width: 900, height: 580 }
        : { width: 1280, height: 800 };
    const result = { viewport, actions: [], captured: [], settingsKeys: [] };
    report.results[machine] = result;
    const page = await browser.newPage({
      viewport,
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const start = performance.now();
    const pass = (label) => {
      const ms = Math.round(performance.now() - start);
      result.actions.push({ label, ms });
      console.log(machine, ms + " ms", label);
    };
    page.setDefaultTimeout(timeLimit);
    page.on("pageerror", (err) =>
      report.errors.push(machine + " " + err.message),
    );
    page.on("console", (msg) => {
      if (msg.type() === "error")
        report.errors.push(machine + " " + msg.text());
    });
    page.on("response", (response) => {
      if (response.status() >= 400)
        report.errors.push(
          machine + " " + response.status() + " " + response.url(),
        );
    });
    if (software)
      await page.addInitScript(() => {
        // Rendering/audio only: don't preselect a world, bike, input, or save.
        if (localStorage.getItem("aether-1")) return;
        localStorage.setItem(
          "aether-1",
          JSON.stringify({
            quality: 0,
            density: 0.15,
            scale: 0.4,
            shadow: 0,
            dynamic: false,
            film: false,
            mute: true,
            limit: 24,
            blur: 0,
          }),
        );
      });
    const ui = page.locator("#ui");
    const button = (action) => ui.locator('[data-do="' + action + '"]').last();
    const pref = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("aether-1") || "null"),
      );
    const saved = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("ride") || "null"));
    const section = (name) => page.locator("#ui." + name);
    const mode = (name) => section(name).waitFor({ state: "visible" });
    const press = (key) => page.keyboard.press(key);
    const openerFocused = (action) =>
      page.waitForFunction(
        (action) => document.activeElement?.getAttribute("data-do") === action,
        action,
      );
    async function hit(target) {
      await target.waitFor({ state: "visible" });
      if (!software) return touch ? target.tap() : target.click();
      // Still send genuine browser pointer input. Avoid the software GPU's
      // actionability-frame wait, and verify the real hit target before sending.
      const { x, y, reachable, label } = await target.evaluate((node) => {
        node.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: "instant",
        });
        const r = node.getBoundingClientRect();
        const x = (Math.max(r.left, 0) + Math.min(r.right, innerWidth)) / 2;
        const y = (Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2;
        return {
          x,
          y,
          reachable:
            r.width > 0 &&
            r.height > 0 &&
            !node.matches(":disabled") &&
            node.contains(document.elementFromPoint(x, y)),
          label: node.getAttribute("data-do") || node.textContent,
        };
      });
      assert.ok(reachable, "No pointer hit target: " + label);
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    }
    const click = (action) => hit(button(action));
    async function responsive(label, expected) {
      await mode(expected);
      const exceedsWidth = await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth + 1,
      );
      assert.equal(
        exceedsWidth,
        false,
        label + " overflows the screen horizontally",
      );
    }
    async function screenshot(name) {
      if (process.env.AETHER_SKIP_MENU_CAPTURE === "1") return;
      const file = machine + "-" + name + ".jpg";
      try {
        await ui.locator("img").evaluateAll(async (imgs) => {
          for (const image of imgs) image.loading = "eager";
          await Promise.all(imgs.map((image) => image.decode()));
        });
        await page.screenshot({
          path: dir + file,
          quality: 92,
          timeout: 12000,
        });
        result.captured.push(file);
      } catch (err) {
        (result.captureLimitations ??= []).push(
          name + ": " + err.message.split("\n")[0],
        );
      }
    }
    try {
      await page.goto(origin);
      await page.locator("#loading").waitFor({ state: "detached" });
      assert.equal(
        await page.evaluate(() => typeof window.aether),
        "undefined",
        "Expected production build",
      );
      await responsive("First ride home", "menu");
      pass("Production loader clears and the first ride menu is visible");
      assert.equal(await button("resume").count(), 0);
      assert.equal(await saved(), null, "Expected a genuinely fresh ride slot");
      assert.match(await button("world-onroad").textContent(), /On\s+Road/i);
      assert.match(await button("world-offroad").textContent(), /Off\s+Road/i);
      await click("world-onroad");
      await mode("world");
      assert.equal(
        (await ui.locator("[data-world-title]").textContent()).trim(),
        "Endless Journey",
      );
      assert.equal(
        await saved(),
        null,
        "Viewing the default On Road route must not start a ride",
      );
      await click("world-ride");
      await mode("ride");
      assert.equal(await section("world").count(), 0);
      await page.waitForFunction(
        () =>
          document.querySelector("#ui.ride #place")?.textContent &&
          Number(document.querySelector("#ui.ride #speed")?.textContent) > 0,
      );
      result.defaultRide = {
        biome: (await saved()).c.biome,
        bike: (await saved()).c.bike,
        place: await page.locator("#place").textContent(),
        speedKmh: Number(await page.locator("#speed").textContent()),
      };
      assert.equal(result.defaultRide.biome, 10, "Default Endless Journey");
      assert.equal(result.defaultRide.bike, 0, "Default Vortex R1000");
      pass(
        "On Road shows the default route; one confirmation starts the live default ride",
      );

      await click("quick");
      await responsive("Ride Setup", "quick");
      assert.match(await section("quick").textContent(), /Ride Setup/i);
      assert.match(await button("back").textContent(), /Done/i);
      const cam = button("quick-camera-1");
      assert.ok(await cam.isVisible());
      await hit(cam);
      assert.equal((await pref()).camera, 1);
      const weather = button("quick-weather-3");
      if (await weather.count()) await hit(weather);
      else await ui.locator('select[data-key="weather"]').selectOption("3");
      assert.equal((await pref()).weather, 3);
      await click("auto");
      await screenshot("ride-setup");
      await click("back");
      await mode("ride");
      if (!touch) await openerFocused("quick");
      await page.waitForFunction(() =>
        document.querySelector("#ui.ride #auto")?.classList.contains("enabled"),
      );
      pass(
        "Quick Setup changes camera, weather and auto-ride; Done returns to ride",
      );

      await click("pause");
      await responsive("Paused ride", "pause");
      assert.match(await button("back").last().textContent(), /Resume/i);
      await screenshot("pause");
      await click("quick");
      await mode("quick");
      assert.match(await button("back").textContent(), /Done/i);
      await click("settings");
      await mode("settings");
      const tabs = await ui
        .locator('button[data-do^="tab"]')
        .evaluateAll((nodes) =>
          nodes.map((node) => ({
            action: node.getAttribute("data-do"),
            text: node.textContent.trim(),
          })),
        );
      assert.ok(tabs.length >= 4, "Expected categorized settings");
      assert.equal(new Set(tabs.map((tab) => tab.text)).size, tabs.length);
      const keys = new Set();
      for (const { action } of tabs) {
        await click(action);
        const expand = ui.locator("details:not([open]) > summary:visible");
        while (await expand.count()) await hit(expand.first());
        const found = await ui
          .locator("[data-key]:visible")
          .evaluateAll((fields) =>
            fields.map((field) => field.getAttribute("data-key")),
          );
        for (const key of found) keys.add(key);
      }
      result.categories = tabs.map((tab) => tab.text);
      result.settingsKeys = [...keys].sort();
      const missing = legacyOptions.filter((key) => !keys.has(key));
      assert.deepEqual(missing, [], "Legacy options not reachable");
      const mph = ui.locator('[data-key="mph"]');
      if (!(await mph.isVisible())) {
        for (const { action } of tabs) {
          await click(action);
          if (await mph.isVisible()) break;
        }
      }
      assert.ok(await mph.isVisible(), "Speed units control");
      const beforeMph = (await pref()).mph;
      await hit(mph.locator("xpath=ancestor::label[1]").first());
      assert.equal((await pref()).mph, !beforeMph);
      await screenshot("settings");
      if (touch) await click("back");
      else await press("Escape");
      await mode("quick");
      if (!touch) await openerFocused("settings");
      pass(
        "All 40 legacy settings reachable, MPH change persisted and closing Settings returned to Quick Setup",
      );

      if (touch) {
        await page.setViewportSize({ width: 844, height: 390 });
        await responsive("Landscape Quick Setup", "quick");
        await click("back");
        await responsive("Landscape Pause", "pause");
        const resume = section("pause").getByRole("button", {
          name: "Resume Ride",
          exact: true,
        });
        await hit(resume);
        await mode("ride");
        await page.setViewportSize(viewport);
        await click("pause");
        await mode("pause");
        pass(
          "Touch landscape Done and Resume reachable; portrait Pause remains usable",
        );
      } else {
        await press("Escape");
        await mode("pause");
        await openerFocused("quick");
        await section("pause")
          .getByRole("button", { name: "Resume Ride", exact: true })
          .focus();
        await press("Enter");
        await mode("ride");
        await click("pause");
        await mode("pause");
        pass(
          "Escape returns to exact Pause opener; keyboard Enter on Resume goes back to ride",
        );
      }

      await click("menu");
      await responsive("Returning rider home", "menu");
      assert.match(await button("resume").textContent(), /Continue/i);
      assert.match(
        (await button("resume").getAttribute("title")) || "",
        /Endless Journey/,
      );
      assert.match(await button("world-onroad").textContent(), /On\s+Road/i);
      assert.match(await button("world-offroad").textContent(), /Off\s+Road/i);
      const beforeNewRide = await saved();
      await click("world-onroad");
      await mode("world");
      if (touch) await click("back");
      else await press("Escape");
      await mode("menu");
      if (!touch) await openerFocused("world-onroad");
      assert.deepEqual(await saved(), beforeNewRide);
      pass(
        "Returning Continue and the mode entries remain distinct; cancelling On Road preserves the save",
      );
      await click("resume");
      await mode("ride");
      const resumed = await saved();
      assert.equal(resumed.c.seed, beforeNewRide.c.seed);
      assert.equal(resumed.c.biome, beforeNewRide.c.biome);
      assert.equal(resumed.c.bike, beforeNewRide.c.bike);
      assert.ok(resumed.m.s >= beforeNewRide.m.s - 1);
      await page.waitForFunction(
        () => document.querySelector("#ui.ride #place")?.textContent,
      );
      pass(
        "Continue restores the saved motorcycle, seed and station in the live HUD",
      );
    } catch (err) {
      result.failure = err.message;
      throw err;
    } finally {
      await page.close();
    }
  }
  assert.deepEqual(report.errors, []);
} finally {
  saveJSON(dir + "results.json", report);
  await browser?.close();
  await server.close();
}
