# TripSplit: build plan for Codex

24 December 2026

Build TripSplit, a web app that splits shared costs for trips, homes and evenings out, and works out who pays whom. Every screen is already designed. Match the pictures.

This replaces the earlier version of this folder. There is now one layout for both themes, a compact working layout on every page, and a library of pictures chosen from the group's name.

## What is in this folder

| Folder | What it is |
| --- | --- |
| `screens/` | One picture of every design at twice its size, numbered. The visual target. |
| `html/` | Each design as a page that opens in any browser. Read exact sizes, colours and wording from here. |
| `images/` | 29 pictures, each in a dark and a light version, ready to ship. `birthday.jpg` is for the dark theme, `birthday_day.jpg` for the light one. |
| `fonts/` | Cormorant Garamond and Figtree, both SIL Open Font License. |
| `logo/` | App icon and favicon as SVG. |
| `reference/settle.js` | Working code for splitting, balances and the fewest payments, with a test case. |
| `reference/pictures.js` | The list of pictures, the words that choose each one, and the working code that matches a group's name. |
| `tokens.css` | Colours for the light and dark themes as CSS variables. |
| `Screen list.md` | Every picture, its source page, its route and its size. |

If this plan and a picture disagree on looks, the picture wins. On behaviour, this plan wins.

The `html/` pages are for reading, not for copying into the app. `runtime.js` only makes ten of them interactive.

**Try these first.** They behave the way the app must, and each has a `Dark` twin: `AddLive.html`, `Settle.html`, `NewGroup.html` (type a name and watch the picture change), `Picture.html`, `PPicture.html`.

---

## 1. The product

### What it must do well

1. Add an expense in under 10 seconds.
2. Show, in one glance, what you owe or are owed.
3. Settle a group in the fewest payments.
4. Work with no signal.
5. Never force a friend to sign up.

### Decisions made

| Topic | Decision | Why |
| --- | --- | --- |
| Adding an expense | One line you type like a message: "Dinner 2400, Asha paid". Everything else has a default. | This is the fastest path to the 10-second goal. |
| Leaving people out | Tap a person to leave them out, in every split mode. It is not a separate mode. | One rule to learn, not two. |
| Split modes | Equally, Amounts, Percent, Shares. | Shares covers couples and families. |
| Several payers | "Paid by" opens a list with an amount beside each payer. | Keeps the common case, one payer, to one tap. |
| Kinds of group | A trip, A home, One evening. The kind only sets defaults. | A trip has dates, a home has months, an evening has one day. |
| Homes | Repeating bills, a month switcher and "Close December". | Flatmates pay the same bills every month. |
| Friends without the app | Add them by name. When they open the invite link they pick their name and take over its history. | Nobody has to sign up, and nothing is entered twice. |
| Accounts | Optional. The app works on one device without one. Signing in adds sync. | Removes the first reason to give up. |
| Paying | "Pay with UPI" opens the person's UPI app with the amount filled in. TripSplit never holds money and never links a bank. | Fast to use, with no payment risk for us. |
| Pictures | Every group gets a picture that fits what it is, chosen from its name. Anyone who can edit the group can pick another or use their own photo. | People find a group faster by its picture, and the app looks cared for without any work. |

### Added to the original brief

Repeating bills, taking over a name, UPI hand-off, search, activity, reminders, group pictures, spending by category, undo everywhere, CSV download.

### Left out of version 1 on purpose

Reading receipts automatically, splitting a bill item by item, budgets, reports beyond the one category list, comments, chat, ads, bank linking, and any social feed. Do not add them.

---

## 2. Rules that must be exactly right

### Money

- Store money as whole numbers in the smallest unit (paise, satang). Never use floating-point numbers for money.
- Respect each currency's decimals: rupee 2, yen 0, dinar 3.
- Show decimals only when they are not zero.
- Group digits by the settling currency's custom: ₹2,11,020 but $211,020.
- Use a true minus sign (−).
- Never add different currencies together. If someone has groups in rupees and euros, Home shows a line for each.

### Splitting

- The shares must always add up to the exact total.
- For Equally, Percent and Shares: round each share down, then hand out the leftover units one at a time in the order people joined the group. The same input always gives the same result.
- Amounts must add up to the total. Percent must add up to 100. If not, say how much is left and keep "Add expense" unavailable. Offer "Give the rest to…".
- At least one person must share an expense. The payer does not have to be one of them.
- With several payers, their amounts must add up to the total.

### Currency

- A group settles in one currency. An expense can be in any currency.
- Save the rate on the expense, on the day it is added. Later rate changes never alter old expenses.
- Anyone who can edit can type their own rate.
- Offline, use the last known rate and mark the amount "About". Update it once when back online, and record the change in Activity.
- Changing a group's settling currency needs a rate for every expense. Show what will change before saving.

### Balances

`balance = what you paid − your share + payments you made − payments you received`

- Above zero: you get back. Below zero: you owe. The balances in a group always add up to zero. Check this after every write.
- Calculate balances from the expenses and payments. Do not store them as facts that could drift.

### Fewest payments

Use `reference/settle.js`.

1. Take everyone whose balance is not zero.
2. Up to 14 people: search exactly. Divide them into as many groups as possible that each add up to zero, then clear each group with one payment fewer than its size. This is the true minimum.
3. More than 14 people: match the largest debt with the largest credit, repeatedly. This is quick and never needs more than one payment fewer than the number of people, but it may not be the true minimum. Do not claim "fewest possible" for those groups.
4. The result must be the same for everyone who looks, so break ties by the order people joined.

**Direct view** shows each pair's own debts, netted within the pair. In Krabi that is 15 debts, against 4 payments when simplified.

Simplifying can ask someone to pay a person they never shared a bill with. That is expected. The Direct view explains it.

### Payments

- A payment can be full or part. Part payments leave the rest owed.
- Block a payment above the amount owed, and suggest the right amount.
- Record who, whom, how much, how, when, and who recorded it.
- Every payment can be undone from Past payments.
- **UPI:** build a standard UPI link with the payee's UPI ID, name, amount and a note. On return, always ask the person to confirm the payment. Never mark it paid by yourself. If the payee has no UPI ID, or the device is not a phone, show the UPI ID to copy or a QR code. If there is no UPI ID, choose Cash by default.

### Changes and history

- Edits recalculate at once.
- Deleting shows "Undo" for 8 seconds, and can be reversed from Activity for 30 days.
- Activity records who changed what, with before and after when a share changes.
- A person with any expense or payment cannot be removed. Offer "Leave out of new expenses".
- Deleting a group needs its owner, and explains that it affects everyone.

### Who can do what

| | Owner | Member | Link, no account | Shared summary |
| --- | --- | --- | --- | --- |
| See expenses and balances | Yes | Yes | Yes | Only what was switched on |
| Add and edit expenses | Yes | Yes, unless turned off | Yes, unless turned off | No |
| Record payments | Yes | Yes | Their own | No |
| Change group options, links | Yes | No | No | No |
| Delete the group | Yes | No | No | No |

- Check every rule on the server, not only in the page.
- Invite and summary links use long random codes. The owner can replace or switch them off, and the old one stops at once.
- Shared summaries ask search engines not to index them, and never show emails or UPI IDs.
- Notes and receipts are off by default when sharing.

### Offline

- The app opens and works with no signal: read, add, edit, record a payment.
- Save changes on the device first, then send them in order. Give each change its own ID so a repeat never makes a duplicate.
- Show the bar in design `StatesWrong` with the number waiting.
- If two people changed the same expense, ask which to keep. Never drop either one silently.

---

## 3. Typing an expense

Try `AddLive.html`. The line is read again on every key press.

| Typed | Result |
| --- | --- |
| `Dinner 2400, Asha paid` | Dinner, 2,400 in the group's last-used currency, Asha paid, everyone shares |
| `taxi 900 by kabir without tara` | Taxi, 900, Kabir paid, everyone but Tara |
| `lunch ₹1500` | Lunch, 1,500 rupees, you paid |

- Match names in the group, ignoring capitals. If a name matches two people, ask.
- Guess the category from the title. The person can change it.
- Anything set by hand wins over the guess until the line is cleared.
- Defaults: today, the last payer, the last currency used in this group, the group's usual split.
- Enter adds the expense. Escape closes, and keeps the draft.
- The footer always says what it means for you: "You owe ₹1,080" or "You lend ₹4,000".

---

## 4. The look

This is a working product first. It should look expensive because it is exact: clear structure, careful type, generous spacing, nothing decorative that does not help.

**One layout, two themes.** Light and dark are the same screens with the same positions and sizes. Only the colours and the picture file change. Never build a second layout for a theme. Dark is the lead look; follow the device's setting by default.

Every page follows the same pattern:

1. **Left sidebar**, 240 wide and always visible: the name, search, then Home, Groups and Activity, then your open groups with their small pictures, "New group", and your account at the bottom. Highlight the page or group you are in. There is no top bar. If there are many groups, only the list of groups scrolls. Before the first group exists, show "New group" alone.
2. **Header**: title, one line of facts, main actions on the right. Group pages and Home have a picture behind this header only, about 280 high, fading into the page. All four tabs of a group share the same header, so nothing moves when you change tab.
3. **Figures**: a row of four numbers, on Home, Expenses and home groups.
4. **Content**: tables and lists, with a narrower column on the right for balances or things to do.

Pictures fill the screen only where there is no work to do: sign-in, joining, first use, "All settled" on a phone, and "Page not found".

### Colour

Use `tokens.css`. No other colours in the interface.

| Name | Light | Dark | Used for |
| --- | --- | --- | --- |
| ground | #FBFAF7 | #0C1817 | Page |
| sheet | #FBFAF7 | #111F1D | Side panels, menus |
| sunken | #F2F0E9 | #091211 | Quiet fills |
| hover | #F4F2EB | #142422 | Row hover |
| line | #DAD7CD | #2B3936 | Hairlines |
| control | #868C85 | #77827C | Field lines, outline buttons |
| ink | #17201D | #F4EDE0 | Text |
| text-2 | #56605B | #C3C6BD | Second text |
| text-3 | #646D67 | #A2A9A1 | Third text, placeholders |
| button | #123F33 | #F4EDE0 | The main button |
| button-text | #FFFFFF | #0C1817 | On the main button |
| button-hover | #0B2E25 | #FFFFFF | |
| brass | #7A5C2C | #E0BF8F | New items, your ribbon in the light theme |
| positive | #1D6847 | #93D3AA | Coming to you |
| negative | #A03A26 | #F2A48F | Yours to pay, errors, delete |
| focus | #2F62C8 | #8FB6FF | Keyboard ring |

Never rely on red and green alone. The words "owe", "get back" and "lent" always appear with the amount.

Text and buttons that sit on a picture use their own values, so they stay readable:

| Name | Light | Dark |
| --- | --- | --- |
| Text on a picture | #26332F | #EFEADF |
| Veil over the picture | rgba(251,250,247, x) | rgba(12,24,23, x) |
| Outline button fill | rgba(255,255,255,.62) | rgba(10,22,22,.55) |
| Add box fill | rgba(255,255,255,.82) | rgba(10,22,22,.74) |

The veil on a header has two layers. Left to right: x is .72 light or .66 dark at the left edge, .30 at 38%, 0 at 62%. Top to bottom: .46 at the top, .32 at 34%, 0 at 58%, then the page colour at 100%.

People have soft tints from one family. You are the solid one. Someone not on the app has a dashed ring.

### Type

- **Cormorant Garamond** for page titles, group names, section headings and the few headline figures.
- **Figtree** for everything else, including every amount in a list or table. Numbers people compare must be easy to scan.
- Turn on lining and tabular figures everywhere, including inside inputs: `font-feature-settings: 'lnum' 1, 'tnum' 1`. Without this, Cormorant shows old-style numbers.
- Cormorant has ₹ but not every currency sign. For a single large amount, draw the sign separately in Figtree Light at 40% of the size, aligned to the top.

| Use | Desktop | Phone |
| --- | --- | --- |
| Home headline | 72, Cormorant 500 | 60 |
| Group name | 64, Cormorant 500 | 60 |
| Page title | 63, Cormorant 500 | 43 |
| Amount in a panel | 61, Cormorant 500 | 55 to 60 |
| Section heading | 31 to 35, Cormorant 600 | 29 |
| Figure in the row of four | 37, Cormorant 500 | 19, Figtree 600 |
| Amount in a list or table | 16 to 17, Figtree 600 | 16 |
| Row title | 16, Figtree 500 | 17 |
| Text | 16, Figtree 400 | 16 |
| Small text, table headings | 14 to 15 | 13 to 15 |

In the dark theme large Cormorant may drop to weight 400 where the design shows it.

### Space and shape

- Desktop side margin 48 inside the content area, 64 on pages without a sidebar. Phone side margin 24.
- Corners: 6 on buttons, fields and small pictures, 8 on cards. People and switches are round.
- Hairlines separate rows and sections. The only cards are the groups on Home. Only panels, menus and messages have a shadow.
- Table rows are 60 high. Section gaps 32 to 56.
- Buttons are 40 to 44 high on a page and 54 at the foot of a panel. On a phone every touch target is at least 44 × 44.

### Pictures

- There are 27 to choose from, plus a letter used only for sign-in emails and a sunrise version of the sea for "All settled". See design `Scenes`.
- Each has a dark-theme file and a light-theme file of the same drawing. Swap the file with the theme.
- **Choosing.** Use `reference/pictures.js`. It reads the group's name: "Kabir's birthday in Goa" gets the birthday picture, "Goa, March" the beach, "Thursday football" the pitch, "Flat 402" the home. An occasion beats a place, and a place beats a general word.
- **No match.** Use the home picture for a home, the dinner table for one evening, and the jetty for a trip. Say so: "No match for this name, so this is a general picture."
- **Changing.** Anyone who can edit the group can open `Picture`, from New group, Group options or the group menu. Once someone chooses, stop changing it when the name changes.
- **Own photo.** JPG, PNG or HEIC up to 20 MB. Let them drag and zoom inside the real header shape, with the name on top. Remove location and camera details before saving. Use the same photo in both themes under that theme's veil. Everyone in the group sees it.
- **When a group is settled**, the sea picture changes to its sunrise version. Other pictures stay the same.
- The top 40% of every picture is calm on purpose, because the title sits there. Keep that rule for any picture you add.
- Serve WebP or AVIF at 480, 960 and 1600 wide. Load the header picture early and the small ones only when they are near the screen. Reserve their space so nothing jumps.

### Motion

| What | Time | How |
| --- | --- | --- |
| Hover, press | 180 ms | Colour only |
| Side panel | 280 ms in, 200 ms out | Slides from the right, `cubic-bezier(.2,.7,.2,1)` |
| Phone sheet | 280 ms in, 200 ms out | Slides from the bottom |
| Simplified ↔ Direct | 1,000 ms | A line sweeps across: one drawing is wiped away as the other appears. `cubic-bezier(.6,0,.2,1)` |
| Payment marked paid | 500 ms | Its ribbon fades to 12% |
| All settled | 1,400 ms | The sunrise picture fades in |

Nothing bounces, and nothing moves by itself. With reduced motion on, swap every movement for an instant change.

### Words

Sentence case. Plain and short. Say what happens: "Mark as paid", "Create Ladakh", "Delete for everyone". Use the exact words in the designs.

---

## 5. Screens

`Screen list.md` has every picture. The routes:

| Route | Design |
| --- | --- |
| `/` | Main, FirstRun when there are no groups |
| `/groups` | Archive |
| `/groups/new` | NewGroup |
| `/g/:id` | Group, or Flat for a home |
| `/g/:id/balances`, `/balances/:person` | Balances |
| `/g/:id/settle`, `?view=direct` | Settle, Direct |
| `/g/:id/payments` | Payments |
| `/g/:id/people` | People |
| `/g/:id/picture`, `/picture/photo` | Picture, OwnPhoto |
| `/g/:id/e/:expense` | Expense, over the group |
| `/activity`, `/settings` | Activity, Settings |
| `/signin`, `/signin/sent` | SignIn, CheckMail |
| `/j/:code` | Join |
| `/s/:code` | PublicSummary |

Panels for adding, paying, sharing and options open over the current page and have their own address, so Back closes them.

### Between phone and desktop

- 1200 and up: as drawn, with the sidebar open.
- 768 to 1199: the sidebar shrinks to icons, 72 wide, with names on hover and focus. Two columns become one, with balances above the list. Side margin 40.
- Under 768: the phone designs, with the bar at the bottom in place of the sidebar. Panels become full screens, except the group menu, which is a bottom sheet.
- Check at 320, 390, 768, 1024, 1440 and 1920. Long group names shrink the title before they wrap to two lines.

### Keyboard

`N` new expense, `/` search, `Esc` close, `Enter` add. Turn letter shortcuts off while someone is typing.

---

## 6. States

Designed in `StatesEmpty`, `StatesWrong` and `NotFound`: new trip, all settled, loading, no activity, no results, only you, no signal, two edits at once, failed load, UPI with no answer, split that doesn't add up, missing rate, delete with undo, delete a group, link switched off.

- Show loading shapes only after 300 ms.
- Never lose what someone typed, whatever fails.

---

## 7. Suggested data

| Table | Main fields |
| --- | --- |
| users | id, name, email, tint, photo, upi_id, usual_currency |
| groups | id, name, kind, starts_on, ends_on, currency, picture, picture_chosen (yes once someone picks), photo, photo_position, usual_split, simplify, members_can_edit, reminders, archived_at |
| members | id, group_id, user_id (empty for name only), name, role, joined_order, active |
| expenses | id, group_id, title, category, note, spent_on, currency, amount, rate, rate_is_estimate, amount_settled, split_mode, repeats, version, created_by, deleted_at |
| expense_payers | expense_id, member_id, amount |
| expense_shares | expense_id, member_id, input_value, amount_settled |
| receipts | id, expense_id, file |
| payments | id, group_id, from_member, to_member, amount, method, paid_on, recorded_by, deleted_at |
| links | id, group_id, type (invite or summary), code, options, disabled_at |
| activity | id, group_id, member_id, action, target, before, after, at |

Every change carries an ID made on the device. The server ignores an ID it has already seen.

---

## 8. Build order

Finish and check each step before the next. After each screen, put the live page beside its picture at the same size and theme, and note the differences.

1. **Base.** Tokens, fonts, both themes, the parts in `Parts`, page frame, phone bar.
2. **Numbers.** Splitting, rates, balances and fewest payments, with tests. No screens yet.
3. **Groups and expenses.** Home, new group, choosing and changing the picture, group, add, edit, delete, undo.
4. **Balances and settling.** Balances, Simplified and Direct, paying in full and part, past payments, All settled.
5. **People and links.** Invites, taking over a name, roles, sign-in.
6. **Offline.** Local storage, sending queue, two-edits screen, install.
7. **Sharing.** Summary page, image, story, PDF, chat text, link preview, emails.
8. **Homes.** Repeating bills, months, closing a month.
9. **The rest.** Activity, search, settings, reminders, CSV.
10. **Finish.** All states, both themes, all sizes, keyboard, screen reader, speed.

---

## 9. Checks before calling it done

**Numbers.** Enter the Krabi trip from `reference/settle.js` and get exactly this:

| Person | Paid | Share | Balance |
| --- | --- | --- | --- |
| You | ₹39,380 | ₹39,391 | −₹3,758 |
| Asha | ₹67,150 | ₹36,421 | +₹22,729 |
| Kabir | ₹72,900 | ₹33,721 | +₹34,179 |
| Meera | ₹19,440 | ₹35,341 | −₹12,154 |
| Dev | ₹9,450 | ₹36,421 | −₹18,971 |
| Tara | ₹2,700 | ₹29,725 | −₹22,025 |

Total ₹2,11,020. Direct: 15 debts. Simplified: Tara pays Kabir ₹22,025, Dev pays Asha ₹18,971, Meera pays Kabir ₹12,154, You pay Asha ₹3,758.

- A owes B ₹500 and B owes C ₹500 becomes one payment: A pays C ₹500.
- ₹100 between three people is 33.34, 33.33, 33.33.
- 1,000 random groups: balances add up to zero, and the payments clear everyone.

**Use.**

- A person who has never seen the app adds an expense in under 10 seconds.
- Turn the network off, add three expenses, turn it on: three expenses, no copies.
- Two people edit the same expense offline: both see the choice.
- Typing "Kabir's birthday", "Goa, March" and "Flat 402" in New group shows the birthday, beach and home pictures. After choosing another picture, typing does not change it.
- Switching theme changes no position or size on any screen.
- Someone with only a link cannot delete a group, even by calling the server directly.
- A switched-off link stops at once.

**Quality.**

- WCAG 2.2 AA. Text contrast at least 4.5 to 1, including over pictures and over people's own photos.
- Everything works by keyboard, with a visible ring.
- The settling drawing has a text list beside it that says the same thing.
- Works at 200% zoom and 320 px wide with no sideways scrolling.
- Largest item painted within 2.5 s on a mid-range phone on 4G. Layout shift under 0.1.

---

## 10. Still to be decided by the owner

- The web address. Designs show `[YOUR DOMAIN]`.
- Where exchange rates come from. `₹2.70` is a made-up example.
- Which service sends email.
- Where it is hosted and where data is kept. Names, emails and UPI IDs are personal data, so check privacy requirements with whoever owns compliance before real people use it.

All names, amounts and places in the designs are made up. Do not use real people's data while building.
