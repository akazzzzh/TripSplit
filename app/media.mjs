import { download, esc } from "./ui.mjs";
import { shareText } from "./panels.mjs";
import { format, decimal } from "./money.mjs";
import { balances, simplify } from "./engine.mjs";
export function csv(groups) {
  const quote = (v) =>
    '"' +
    String(v ?? "")
      .replace(/^[=+@\t\r-]/, (v) => "'" + v)
      .replaceAll('"', '""') +
    '"';
  const rows = [
    [
      "Group",
      "Date",
      "Expense",
      "Currency",
      "Amount",
      "Settling currency",
      "Settled amount",
      "Paid by",
      "Shares",
      "Note",
    ],
  ];
  for (const g of groups)
    for (const e of g.expenses.filter((e) => !e.deleted))
      rows.push([
        g.name,
        e.date,
        e.title,
        e.currency,
        decimal(e.amount, e.currency),
        g.currency,
        decimal(e.settled, g.currency),
        Object.entries(e.payers)
          .map(([k, v]) => k + ": " + decimal(v, g.currency))
          .join("; "),
        Object.entries(e.shares)
          .map(([k, v]) => k + ": " + decimal(v, g.currency))
          .join("; "),
        e.note,
      ]);
  return "\ufeff" + rows.map((r) => r.map(quote).join(",")).join("\r\n");
}
export async function shareImage(g, story = false) {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = story ? 1920 : 1350;
  const c = canvas.getContext("2d"),
    style = getComputedStyle(document.documentElement),
    color = (n) => style.getPropertyValue(n).trim();
  c.fillStyle = color("--ground");
  c.fillRect(0, 0, canvas.width, canvas.height);
  const image = new Image();
  image.src =
    g.photo ||
    `/images/${g.picture || "jetty"}${document.documentElement.dataset.theme === "light" ? "_day" : ""}.jpg`;
  try {
    await image.decode();
    const scale = Math.max(1080 / image.width, 480 / image.height),
      w = image.width * scale,
      h = image.height * scale;
    c.drawImage(image, (1080 - w) / 2, (480 - h) / 2, w, h);
    const gradient = c.createLinearGradient(0, 0, 0, 500);
    gradient.addColorStop(0, "rgba(" + color("--veil") + ",.46)");
    gradient.addColorStop(0.5, "rgba(" + color("--veil") + ",.32)");
    gradient.addColorStop(1, color("--ground"));
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1080, 500);
  } catch {}
  c.fillStyle = color("--ink");
  c.font = '500 100px "Cormorant Garamond"';
  c.fillText(g.name.slice(0, 24), 70, 400, 940);
  c.font = "400 30px Figtree";
  c.fillStyle = color("--text-2");
  c.fillText(
    format(balances(g).total, g.currency) + " between " + g.members.length,
    70,
    470,
  );
  let y = 600;
  const plan = simplify(balances(g).net);
  c.font = "500 32px Figtree";
  for (const p of plan) {
    c.fillStyle = color("--ink");
    c.fillText(`${p.from} pays ${p.to}`, 70, y, 650);
    c.textAlign = "right";
    c.fillText(format(p.amount, g.currency), 1010, y);
    c.textAlign = "left";
    c.strokeStyle = color("--line");
    c.beginPath();
    c.moveTo(70, y + 35);
    c.lineTo(1010, y + 35);
    c.stroke();
    y += 110;
  }
  if (!plan.length) {
    c.fillStyle = color("--positive");
    c.fillText("All settled", 70, y);
  }
  c.font = '600 48px "Cormorant Garamond"';
  c.fillStyle = color("--ink");
  c.fillText("TripSplit", 70, canvas.height - 85);
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = g.name + (story ? "-story" : "-summary") + ".png";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export class PhotoCrop {
  constructor(host, name, onSave) {
    this.host = host;
    this.name = name;
    this.onSave = onSave;
    this.zoom = 1;
    this.x = 0;
    this.y = 0;
    this.image = null;
  }
  mount() {
    this.host.innerHTML = `<div class="panel-body stack"><p class="muted">Drag and zoom inside the header. Location and camera details are removed before saving.</p><label class="field">Choose a JPG, PNG or HEIC photo · up to 20 MB<input type="file" id="photo-file" accept="image/jpeg,image/png,image/heic,image/heif"></label><div class="crop-frame"><canvas width="1200" height="560" aria-label="Drag to position your photo"></canvas><h2>${esc(this.name)}</h2></div><label class="row photo-controls"><span>Zoom</span><input class="grow" type="range" min="1" max="4" step="0.01" value="1" id="photo-zoom"></label><p id="photo-error" class="negative" role="alert"></p></div><footer class="panel-foot"><span class="status muted">One photo for both themes.</span><button class="btn primary" id="save-photo" disabled>Use photo</button></footer>`;
    this.canvas = this.host.querySelector("canvas");
    this.host.querySelector("#photo-file").onchange = async (e) => {
      try {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 20 * 1024 * 1024)
          throw Error("Choose a photo smaller than 20 MB.");
        if (!/\.(jpe?g|png|heic|heif)$/i.test(file.name))
          throw Error("Choose a JPG, PNG or HEIC photo.");
        try {
          this.image = await createImageBitmap(file, {
            imageOrientation: "from-image",
          });
        } catch {
          throw Error(
            "This browser cannot decode this photo. Convert HEIC to JPG on your device and try again.",
          );
        }
        this.zoom = 1;
        this.x = 0;
        this.y = 0;
        this.draw();
        this.host.querySelector("#save-photo").disabled = false;
        this.host.querySelector("#photo-error").textContent = "";
      } catch (e) {
        this.host.querySelector("#photo-error").textContent = e.message;
      }
    };
    this.host.querySelector("#photo-zoom").oninput = (e) => {
      this.zoom = Number(e.target.value);
      this.draw();
    };
    let pointer;
    this.canvas.onpointerdown = (e) => {
      pointer = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture(e.pointerId);
    };
    this.canvas.onpointermove = (e) => {
      if (!pointer) return;
      const scale = 1200 / this.canvas.clientWidth;
      this.x += (e.clientX - pointer.x) * scale;
      this.y += (e.clientY - pointer.y) * scale;
      pointer = { x: e.clientX, y: e.clientY };
      this.draw();
    };
    this.canvas.onpointerup = () => (pointer = null);
    this.host.querySelector("#save-photo").onclick = () => {
      if (this.image) this.onSave(this.canvas.toDataURL("image/jpeg", 0.86));
    };
  }
  draw() {
    if (!this.image) return;
    const c = this.canvas.getContext("2d"),
      scale =
        Math.max(1200 / this.image.width, 560 / this.image.height) * this.zoom,
      w = this.image.width * scale,
      h = this.image.height * scale;
    this.x = Math.max(-(w - 1200) / 2, Math.min((w - 1200) / 2, this.x));
    this.y = Math.max(-(h - 560) / 2, Math.min((h - 560) / 2, this.y));
    c.clearRect(0, 0, 1200, 560);
    c.drawImage(
      this.image,
      (1200 - w) / 2 + this.x,
      (560 - h) / 2 + this.y,
      w,
      h,
    );
  }
}
