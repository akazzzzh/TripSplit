import { openStorage, readStorage, writeStorage } from "./storage.mjs";
import { seedGroups } from "./seed.mjs";
import { validateGroup, repriceExpense } from "./engine.mjs";
const KEY = "tripsplit-v1";
export const uid = () => crypto.randomUUID();
export class Store extends EventTarget {
  async init() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(KEY));
    } catch {}
    try {
      this.db = await openStorage();
      const backup = await readStorage(this.db);
      if (backup && (!saved || (backup.savedAt || 0) > (saved.savedAt || 0)))
        saved = backup;
    } catch {
      this.db = null;
    }
    this.data = saved || {
      groups: [],
      queue: [],
      activity: [],
      profile: { name: "Guest", theme: "dark", upi: "", tourCompleted: false },
    };
    this.syncing = false;
    if (!saved) {
      let remote = [];
      try {
        const r = await fetch("/api/bootstrap");
        if (r.ok) remote = (await r.json()).groups;
      } catch {}
      if (remote.length) this.data.groups = remote;
      else if (localStorage.getItem("tripsplit-demo") === "1") {
        const krabi = await fetch("/app/krabi.json").then((r) => r.json());
        this.data.groups = seedGroups(krabi).map((g) => ({
          ...g,
          id: g.id + "-" + uid().slice(0, 8),
          version: 1,
        }));
        this.data.queue = this.data.groups.map((g) => ({
          id: uid(),
          group: structuredClone(g),
          baseVersion: 0,
          action: "Created sample group",
          at: new Date().toISOString(),
        }));
      }
      this.persist();
    }
    window.addEventListener("online", () => this.sync());
    window.addEventListener("storage", (e) => {
      if (e.key === "tripsplit-account-reset") {
        this.suspended = true;
        this.db?.close();
        location.replace("/signin");
        return;
      }
      if (e.key === KEY && e.newValue && !this.syncing) {
        this.data = JSON.parse(e.newValue);
        this.dispatchEvent(new Event("change"));
      }
    });
    await this.sync();
    return this;
  }
  persist() {
    if (this.suspended) return;
    this.data.savedAt = Date.now();
    const snapshot = structuredClone(this.data);
    let mirrored = false;
    try {
      localStorage.setItem(KEY, JSON.stringify(snapshot));
      mirrored = true;
    } catch {
      if (!this.db)
        throw Error(
          "This device is out of storage. Download your data before making more changes.",
        );
    }
    this.durable = writeStorage(this.db, snapshot).catch((error) => {
      if (!mirrored) {
        this.lastError =
          "Could not save on this device. Keep this page open and download your data.";
        this.dispatchEvent(new Event("syncerror"));
        throw error;
      }
    });
  }
  get groups() {
    return this.data.groups.filter((g) => !g.deleted);
  }
  group(id) {
    return this.data.groups.find((g) => g.id === id);
  }
  save(group, action = "Updated group") {
    validateGroup(group);
    const old = structuredClone(this.group(group.id) || null),
      next = structuredClone(group);
    next.version = (old?.version || 0) + 1;
    const change = {
      id: uid(),
      group: next,
      baseVersion: old?.version || 0,
      action,
      at: new Date().toISOString(),
    };
    const i = this.data.groups.findIndex((g) => g.id === next.id);
    if (i < 0) this.data.groups.push(next);
    else this.data.groups[i] = next;
    this.data.queue.push(change);
    this.data.activity.unshift({
      id: change.id,
      groupId: next.id,
      action,
      at: change.at,
      before: old,
      after: structuredClone(next),
      actor: next.myName || "You",
    });
    this.data.activity = this.data.activity.filter(
      (a) => Date.now() - Date.parse(a.at) < 30 * 86400000,
    );
    this.persist();
    this.dispatchEvent(new Event("change"));
    this.sync();
    return old;
  }
  async sync() {
    if (this.suspended || this.syncing || !navigator.onLine || this.conflict)
      return;
    this.syncing = true;
    this.lastError = "";
    try {
      await this.durable;
      for (; this.data.queue.length;) {
        const c = this.data.queue[0],
          response = await fetch("/api/changes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(c),
          });
        const body = await response.json();
        if (response.status === 409) {
          this.conflict = { change: c, remote: body.group };
          this.dispatchEvent(new Event("conflict"));
          break;
        }
        if (!response.ok) {
          this.lastError = body.error;
          this.dispatchEvent(new Event("syncerror"));
          break;
        }
        this.data.queue.shift();
        this.persist();
      }
      if (!this.data.queue.length) {
        const r = await fetch("/api/bootstrap");
        if (!r.ok) throw Error("Could not sync");
        const latest = await r.json();
        const pending = new Set(this.data.queue.map((c) => c.group.id));
        this.data.groups = [
          ...latest.groups.filter((g) => !pending.has(g.id)),
          ...this.data.groups.filter(
            (g) =>
              pending.has(g.id) ||
              (g.deleted &&
                !latest.groups.some((remote) => remote.id === g.id)),
          ),
        ];
        if (latest.activity) {
          const known = new Set(this.data.activity.map((a) => a.id));
          this.data.activity.push(
            ...latest.activity.filter((a) => !known.has(a.id)),
          );
          this.data.activity.sort((a, b) => b.at.localeCompare(a.at));
        }
      }
      this.persist();
      await this.refreshRates();
    } catch {
      /* The durable queue is retried on reconnect. */
    } finally {
      this.syncing = false;
      this.dispatchEvent(new Event("sync"));
      if (this.rateChangesQueued) {
        this.rateChangesQueued = false;
        this.sync();
      }
    }
  }
  async refreshRates() {
    for (const original of this.groups) {
      const pending = original.expenses.filter(
        (e) => !e.deleted && e.rateEstimate,
      );
      if (!pending.length) continue;
      const g = structuredClone(original);
      let changed = false;
      for (const e of pending) {
        try {
          const response = await fetch(
            "/api/rates?from=" +
              encodeURIComponent(e.currency) +
              "&to=" +
              encodeURIComponent(g.currency),
          );
          if (!response.ok) continue;
          const { rate } = await response.json();
          g.expenses[g.expenses.findIndex((n) => n.id === e.id)] =
            repriceExpense(e, rate, g.currency);
          changed = true;
        } catch {}
      }
      if (changed && !this.data.queue.some((c) => c.group.id === g.id)) {
        this.save(g, "Updated saved exchange rates after reconnecting");
        this.rateChangesQueued = true;
      }
    }
  }
  resolve(keepMine) {
    const { change, remote } = this.conflict;
    const pending = this.data.queue.filter((c) => c.group.id === remote.id);
    this.data.queue = this.data.queue.filter((c) => c.group.id !== remote.id);
    this.data.groups[this.data.groups.findIndex((g) => g.id === remote.id)] =
      remote;
    this.conflict = null;
    if (keepMine)
      this.save(
        pending.at(-1)?.group || change.group,
        "Resolved simultaneous edits",
      );
    this.persist();
    this.dispatchEvent(new Event("change"));
    this.sync();
  }
  profile(p) {
    Object.assign(this.data.profile, p);
    this.persist();
    this.dispatchEvent(new Event("change"));
  }
}
