import { esc, button, icon, avatar, link } from "./ui.mjs";
import { currencies, format, decimal } from "./money.mjs";
import { balances, simplify } from "./engine.mjs";
import { PICTURES, pictureFor, groupPicture } from "./pictures.mjs";
import { picture, activeExpenses, self } from "./views.mjs";
export function newGroupPage(d, theme) {
  const match = pictureFor(d.name, d.kind),
    id = groupPicture(d),
    current = PICTURES.find((p) => p.id === id);
  return `<div class="plain-page form-page"><h1>New group</h1><div class="new-layout"><section><div class="tabs" style="margin:0 0 30px">${[
    ["trip", "Trip"],
    ["home", "Flat / Home"],
    ["evening", "Event"],
  ]
    .map(
      ([k, l]) =>
        `<button data-action="new-kind" data-kind="${k}" class="${d.kind === k ? "active" : ""}">${l}</button>`,
    )
    .join(
      "",
    )}</div><form id="new-group-form"><div class="field"><label for="group-name">Group name</label><input id="group-name" name="name" placeholder="" value="${esc(d.name)}" maxlength="140" required autocomplete="off"></div><div class="field"><label for="group-people">People</label><div class="people-autocomplete"><input id="group-people" name="people" placeholder="" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="people-suggestions" value="${esc(d.people || "")}"><div id="people-suggestions" class="people-options" role="listbox" aria-label="Previously used people" hidden></div></div><small>Press Space to add a comma between names. Press Enter to finish the list.</small><button type="button" class="btn mobile-people-done" data-action="finish-mobile-people">Done adding people</button></div><div class="field"><label for="group-currency">Settle in</label><select id="group-currency" name="currency">${Object.keys(
    currencies,
  )
    .map((c) => `<option ${c === d.currency ? "selected" : ""}>${c}</option>`)
    .join(
      "",
    )}</select></div><div class="row"><div class="field grow"><label for="starts-on">${d.kind === "home" ? "First month" : "Starts on"}</label><input id="starts-on" name="start" type="${d.kind === "home" ? "month" : "date"}" value="${esc(d.start || "")}"></div>${d.kind === "trip" ? `<div class="field grow"><label for="ends-on">Ends on</label><input id="ends-on" type="date" name="end" value="${esc(d.end || "")}"></div>` : ""}</div><button class="btn primary wide" id="create-group" ${d.name.trim() ? "" : "disabled"}>Create ${esc(d.name.trim() || "group")}</button><p class="muted" style="font-size:14px;margin-top:16px">People and dates can be changed later. Nobody needs an account.</p></form></section><section class="preview-column"><div class="preview" id="new-picture-preview"><img src="${d.photo || "/images/" + id + (theme === "light" ? "_day" : "") + ".jpg"}" alt="${esc(current?.label || "Group picture")}"><h2>${esc(d.name || "Your group")}</h2></div><div class="row between" style="margin-top:20px"><div><p id="picture-label">${esc(current?.label || "Picture")}</p><small id="picture-reason">${d.pictureChosen ? "You chose this. It won’t change if you edit the name." : match.matched ? "Picked from the name." : "No match for this name, so this is a general picture."}</small></div>${button("Change", "new-picture")}</div><div class="thumbnails">${[
    match.id,
    ...PICTURES.map((p) => p.id),
  ]
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 5)
    .map(
      (id) =>
        `<button class="picture-button ${id === groupPicture(d) ? "active" : ""}" data-action="new-pick" data-picture="${id}" aria-label="Choose ${id}"><img src="/images/${id}${theme === "light" ? "_day" : ""}.jpg" width="80" height="82" alt="" loading="lazy"></button>`,
    )
    .join("")}</div></section></div></div>`;
}
export function picturePanel(g, theme, tab = "Away", chosen = g.picture) {
  return `<div class="panel-body stack"><div class="preview"><img src="${g.photo && chosen === "photo" ? g.photo : "/images/" + chosen + (theme === "light" ? "_day" : "") + ".jpg"}" alt=""><h2>${esc(g.name)}</h2></div><div class="tabs picture-tabs" style="margin-top:0">${["Away", "Getting there", "Together", "Every week"].map((t) => `<button data-action="picture-tab" data-tab="${t}" class="${tab === t ? "active" : ""}">${t}</button>`).join("")}</div><div class="picture-grid">${PICTURES.filter(
    (p) => p.group === tab,
  )
    .map(
      (p) =>
        `<button class="picture-button ${chosen === p.id ? "active" : ""}" data-action="picture-pick" data-picture="${p.id}" aria-pressed="${chosen === p.id}"><img src="/images/${p.id}${theme === "light" ? "_day" : ""}.jpg" width="160" height="115" alt="" loading="lazy"><span>${p.label}</span></button>`,
    )
    .join(
      "",
    )}</div>${button("Use your own photo", "photo")}${button("Use picture from name", "picture-auto")}</div><footer class="panel-foot"><span class="status muted">Once chosen, the picture stays yours.</span>${button("Done", "picture-save", true)}</footer>`;
}
export function expenseDetail(g, e) {
  const me = self(g),
    amount = format(e.amount, e.currency),
    effect = (e.payers[me] || 0) - (e.shares[me] || 0);
  return `<div class="panel-body stack"><div class="expense-big"><span class="symbol">${esc(currencies[e.currency].symbol)}</span>${esc(amount.replace(currencies[e.currency].symbol, ""))}</div><p class="muted">${format(e.settled, g.currency)} · ${esc(e.category)}, ${esc(e.date)}</p><section><h3 style="margin-bottom:16px">Paid by</h3>${Object.entries(
    e.payers,
  )
    .map(
      ([n, a], i) =>
        `<div class="split-row">${avatar(n, i)}<span class="grow">${esc(n)}</span><strong>${format(a, g.currency)}</strong></div>`,
    )
    .join(
      "",
    )}</section><section><h3 style="margin-bottom:16px">Split ${e.mode === "Equally" ? "equally" : "by " + e.mode.toLowerCase()}</h3>${Object.entries(
    e.shares,
  )
    .map(
      ([n, a], i) =>
        `<div class="split-row">${avatar(n, i)}<span class="grow">${esc(n)}</span><span>${format(a, g.currency)}</span></div>`,
    )
    .join(
      "",
    )}</section>${e.note ? `<p>${esc(e.note)}</p>` : ""}<p class="muted">${e.repeats ? "Repeats every month. " : ""}${e.rateEstimate ? "About this amount. The saved rate needs confirmation." : ""}</p></div><footer class="panel-foot"><span class="status ${effect < 0 ? "negative" : "positive"}">You ${effect < 0 ? "owe" : "lent"} ${format(Math.abs(effect), g.currency)}</span>${button("Delete", "delete-expense", false, `data-id="${e.id}"`)}${button("Edit", "edit-expense", true, `data-id="${e.id}"`)}</footer>`;
}
export function payPanel(g, p, pending = false) {
  const member = g.members.find((m) => m.name === p.to);
  return `<div class="panel-body stack"><p class="muted">${esc(p.from)} pays ${esc(p.to)}</p><div class="expense-big">${format(p.amount, g.currency)}</div><p>${pending ? "Your UPI app didn’t tell us. Check it before you answer." : "You can pay all of it, or just part."}</p><div class="field"><label for="payment-amount">Amount in ${g.currency}</label><input id="payment-amount" inputmode="decimal" value="${decimal(p.amount, g.currency)}" aria-describedby="payment-error"></div><div class="field"><label for="payment-method">How</label><select id="payment-method"><option ${member?.upi ? "" : "selected"}>Cash</option><option ${member?.upi ? "selected" : ""}>UPI</option><option>Bank transfer</option><option>Other</option></select></div>${member?.upi ? `<p class="muted">${esc(p.to)}’s UPI ID</p><div class="row"><code class="grow">${esc(member.upi)}</code>${button("Copy", "copy-upi", false, `data-upi="${esc(member.upi)}"`)}</div>${g.currency === "INR" && matchMedia("(pointer:coarse)").matches ? button("Pay with UPI", "upi", true) : '<p class="muted">Copy the UPI ID to pay from your phone.</p>'}` : '<p class="muted">No UPI ID yet. You can record a cash payment, or ask for their UPI ID.</p>'}<p id="payment-error" class="negative" role="alert"></p><p class="muted">A payment is recorded only when you confirm it. TripSplit never holds money.</p></div><footer class="panel-foot"><span class="status">${pending ? "Confirm your payment" : "Record a payment"}</span>${button(pending ? "No, not yet" : "Cancel", "close")}${button(pending ? "Yes, paid" : "Mark as paid", "record-payment", true)}</footer>`;
}
export function shareText(g) {
  const b = balances(g),
    p = simplify(b.net);
  return `${g.name}${g.dates ? ", " + g.dates : ""}\n${format(b.total, g.currency)} between ${g.members.length}\n\n${p.map((x) => `${x.from} pays ${x.to} ${format(x.amount, g.currency)}`).join("\n") || "All settled. Nobody owes anything."}\n\nThat settles everything.\nTripSplit`;
}
export function sharePanel(g) {
  const b = balances(g),
    plan = simplify(b.net);
  return `<div class="panel-body stack"><div class="share-card" id="share-card"><h2>${esc(g.name)}</h2><p class="muted">${format(b.total, g.currency)} between ${g.members.length}</p>${plan.map((p) => `<div class="payment-row"><span class="grow">${esc(p.from)} pays ${esc(p.to)}</span><strong>${format(p.amount, g.currency)}</strong></div>`).join("") || "<p>All settled</p>"}<footer>TripSplit</footer></div><label class="row"><input type="checkbox" id="share-expenses">Every expense</label><label class="row"><input type="checkbox" id="share-people" checked>Who spent what</label><p class="muted">People with the link can look, not change. Notes, receipts, emails and UPI IDs stay private.</p><div class="row" style="flex-wrap:wrap">${button("Image", "share-image")}${button("Story", "share-story")}${button("PDF", "share-pdf")}${button("Text", "share-text")}</div><div id="share-link-result" class="muted"></div></div><footer class="panel-foot"><span class="status">Read-only summary</span>${button("Switch link off", "disable-summary")}${button("Copy link", "share-link", true)}</footer>`;
}
export function optionsPanel(g) {
  const owner = !g.myRole || g.myRole === "owner";
  return `<div class="panel-body stack"><div class="field"><label for="option-name">Group name</label><input id="option-name" value="${esc(g.name)}" maxlength="140" ${owner ? "" : "disabled"}></div><div class="field"><label for="option-dates">Dates</label><input id="option-dates" value="${esc(g.dates || "")}" ${owner ? "" : "disabled"}></div>${button("Change the picture", "picture")}<label class="row"><span class="grow">Members can add and edit</span><input id="members-edit" type="checkbox" ${g.membersCanEdit !== false ? "checked" : ""} ${owner ? "" : "disabled"}></label><label class="row"><span class="grow">Weekly reminders</span><input id="group-reminders" type="checkbox" ${g.reminders ? "checked" : ""} ${owner ? "" : "disabled"}></label><div class="setting-row"><span class="grow">Settling currency · ${g.currency}</span>${button("Change", "change-currency", false, owner ? "" : "disabled")}</div>${button("Download CSV", "csv")}${button(g.archived ? "Reopen group" : "Archive " + esc(g.name), "archive")}${button("Manage invite link", "invite", false, owner ? "" : "disabled")}${button("Switch invite off", "disable-invite", false, owner ? "" : "disabled")}${owner ? `<details class="desktop-group-delete"><summary class="danger">Delete group</summary><p style="margin:16px 0">All ${activeExpenses(g).length} expenses go, for everyone in ${esc(g.name)}. Archive instead to keep the record.</p>${button("Delete for everyone", "delete-group", false, 'class="danger"')}</details><div class="mobile-group-delete">${button("Delete group", "open-delete-group")}<section class="mobile-delete-confirm" aria-label="Confirm group deletion" hidden><p>All ${activeExpenses(g).length} expenses will be deleted for everyone in ${esc(g.name)}. Archive instead to keep the record.</p><div class="row">${button("Cancel", "cancel-delete-group")}${button("Delete for everyone", "delete-group")}</div></section></div>` : '<p class="muted">Only the owner can change group options.</p>'}</div><footer class="panel-foot"><span class="status muted">Changes affect everyone.</span>${button("Save changes", "save-options", true, owner ? "" : "disabled")}</footer>`;
}
export function settingsPage(profile, canInstall = false) {
  return `<div class="plain-page"><div class="settings-profile-header"><button class="profile-photo-button" type="button" data-action="profile-photo" aria-label="Add or change your profile photo">${
    profile.photo
      ? `<img src="${esc(profile.photo)}" alt="Your profile photo">`
      : `<span>${esc(
          profile.name
            .trim()
            .split(/\s+/)
            .map((n) => n[0])
            .slice(0, 2)
            .join("")
            .toUpperCase(),
        )}</span>`
  }</button><input id="profile-photo-file" type="file" accept="image/jpeg,image/png,image/webp" hidden><div><h1>${esc(profile.name)}</h1><small>Click your photo to change it</small></div></div><section class="settings-section"><h2>You</h2><form id="profile-form"><label class="setting-row"><span class="grow">Name</span><input name="name" aria-label="Your name" value="${esc(profile.name)}" required maxlength="80"></label><label class="setting-row"><span class="grow">UPI ID<small>So friends can pay you in one tap</small></span><input name="upi" aria-label="Your UPI ID" placeholder="name@bank" value="${esc(profile.upi || "")}"></label><div class="setting-row"><span class="grow">Save your details</span><button class="btn">Save</button></div></form></section><section class="settings-section"><h2>App</h2><div class="setting-row"><span class="grow">Theme</span><div class="segmented">${[
    ["light", "Light"],
    ["dark", "Dark"],
    ["system", "Same as device"],
  ]
    .map(
      ([v, l]) =>
        `<button data-action="set-theme" data-theme="${v}" class="${profile.theme === v ? "active" : ""}">${l}</button>`,
    )
    .join(
      "",
    )}</div></div><label class="setting-row"><span class="grow">Usual currency<small>For new groups</small></span><select id="usual-currency">${Object.keys(
    currencies,
  )
    .map(
      (c) =>
        `<option ${c === (profile.currency || "INR") ? "selected" : ""}>${c}</option>`,
    )
    .join(
      "",
    )}</select></label>${canInstall ? `<div class="setting-row" id="install-setting"><span class="grow">Install TripSplit<small>Works offline from your home screen</small></span>${button("Install", "install")}</div>` : ""}</section><section class="settings-section"><h2>Your data</h2><div class="setting-row"><span class="grow">Download your data<small>Choose CSV or JSON</small></span><div class="download-menu"><button class="btn" data-action="download-menu" aria-expanded="false" aria-controls="download-options">Download</button><div id="download-options" class="download-options" hidden><button type="button" data-action="csv-all">CSV</button><button type="button" data-action="download-all">JSON</button></div></div></div><div class="setting-row"><span class="grow">Sign out<small>Your account and groups will be saved for your next sign-in.</small></span>${button("Sign out", "signout")}</div><div class="setting-row"><span class="grow">Delete account<small>Permanently remove your account and owned groups.</small></span>${button("Delete account", "delete-account", false, "data-danger")}</div></section></div>`;
}
