# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.browser.mjs >> Live expense parser previews, exclusion works in every mode, Enter adds, delete and Undo restore
- Location: tests\app.browser.mjs:54:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Include Tara', exact: true })

```

# Page snapshot

```yaml
- generic [active] [ref=f2e1]:
  - link "Skip to content" [ref=f2e2] [cursor=pointer]:
    - /url: "#main"
  - generic [ref=f2e3]:
    - complementary [ref=f2e4]:
      - link "TripSplit" [ref=f2e5] [cursor=pointer]:
        - /url: /
      - link "Search" [ref=f2e6] [cursor=pointer]:
        - /url: /search
      - navigation "Main navigation" [ref=f2e10]:
        - link "Home" [ref=f2e11] [cursor=pointer]:
          - /url: /
        - link "Groups" [ref=f2e15] [cursor=pointer]:
          - /url: /groups
        - link "Activity" [ref=f2e19] [cursor=pointer]:
          - /url: /activity
      - paragraph [ref=f2e23]: Your groups
      - navigation "Your groups" [ref=f2e24]:
        - link "Krabi" [ref=f2e25] [cursor=pointer]:
          - /url: /g/krabi-6c03a8a6
        - link "Flat 402" [ref=f2e27] [cursor=pointer]:
          - /url: /g/flat-402-db5ed31c
        - link "Football" [ref=f2e29] [cursor=pointer]:
          - /url: /g/football-c02937e1
        - link "Ladakh" [ref=f2e31] [cursor=pointer]:
          - /url: /g/ladakh-acb07196
        - link "New group" [ref=f2e33] [cursor=pointer]:
          - /url: /groups/new
      - generic [ref=f2e37]:
        - link "Guest" [ref=f2e38] [cursor=pointer]:
          - /url: /settings
          - generic [aria-hidden] [ref=f2e39]: "Y"
        - button "Switch theme" [ref=f2e41] [cursor=pointer]
    - main [ref=f2e44]:
      - generic [ref=f2e45]:
        - generic [ref=f2e46]:
          - generic [ref=f2e47]:
            - heading "Krabi" [level=1] [ref=f2e48]
            - paragraph [ref=f2e49]: 19 to 26 December, 6 people
          - generic [ref=f2e50]:
            - link "Add expense" [ref=f2e51] [cursor=pointer]:
              - /url: ""
            - link "Share" [ref=f2e52] [cursor=pointer]:
              - /url: /g/krabi-6c03a8a6/share
            - link "Group options" [ref=f2e53] [cursor=pointer]:
              - /url: /g/krabi-6c03a8a6/options
        - navigation "Group navigation" [ref=f2e55]:
          - link "Expenses" [ref=f2e56] [cursor=pointer]:
            - /url: /g/krabi-6c03a8a6
          - link "Balances" [ref=f2e57] [cursor=pointer]:
            - /url: /g/krabi-6c03a8a6/balances
          - link "Settle up" [ref=f2e58] [cursor=pointer]:
            - /url: /g/krabi-6c03a8a6/settle
          - link "People" [ref=f2e59] [cursor=pointer]:
            - /url: /g/krabi-6c03a8a6/people
      - generic [ref=f2e60]:
        - region "At a glance" [ref=f2e61]:
          - generic [ref=f2e62]:
            - paragraph [ref=f2e63]: Total spent
            - generic [ref=f2e64]: ₹2,11,020
            - generic [ref=f2e65]: 11 expenses
          - generic [ref=f2e66]:
            - paragraph [ref=f2e67]: Your share
            - generic [ref=f2e68]: ₹39,391
            - generic [ref=f2e69]: 19% of the total
          - generic [ref=f2e70]:
            - paragraph [ref=f2e71]: You paid
            - generic [ref=f2e72]: ₹35,633
            - generic [ref=f2e73]: After ₹3,747 back
          - generic [ref=f2e74]:
            - paragraph [ref=f2e75]: You owe
            - generic [ref=f2e76]: ₹3,758
            - generic [ref=f2e77]: To Asha
        - generic [ref=f2e78]:
          - generic [ref=f2e79]:
            - generic [ref=f2e80]:
              - searchbox "Search expenses" [ref=f2e81]
              - combobox "Filter by payer" [ref=f2e82]:
                - option "Paid by anyone" [selected]
                - option "You"
                - option "Asha"
                - option "Kabir"
                - option "Meera"
                - option "Dev"
                - option "Tara"
              - combobox "Filter by category" [ref=f2e83]:
                - option "All categories" [selected]
                - option "Travel"
                - option "Stay"
                - option "Transport"
                - option "Activities"
                - option "Food"
                - option "Groceries"
              - combobox "Sort expenses" [ref=f2e84]:
                - option "Newest first" [selected]
                - option "Oldest first"
            - table [ref=f2e86]:
              - rowgroup [ref=f2e87]:
                - row [ref=f2e88]:
                  - columnheader "Date" [ref=f2e89]
                  - columnheader "Expense" [ref=f2e90]
                  - columnheader "Paid by" [ref=f2e91]
                  - columnheader "Amount" [ref=f2e92]
                  - columnheader "Your part" [ref=f2e93]
              - rowgroup [ref=f2e94]:
                - row [ref=f2e95]:
                  - cell "24 Dec" [ref=f2e96]
                  - cell [ref=f2e97]:
                    - link "Massage for two Activities" [ref=f2e98] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/massage
                      - generic [ref=f2e102]:
                        - text: Massage for two
                        - generic [ref=f2e103]: Activities
                  - cell "You" [ref=f2e104]:
                    - generic [ref=f2e105]:
                      - generic [aria-hidden] [ref=f2e106]: "Y"
                      - generic [ref=f2e107]: You
                  - cell "₹3,240 ฿1,200" [ref=f2e108]:
                    - text: ₹3,240
                    - generic [ref=f2e109]: ฿1,200
                  - cell "you lent ₹1,620" [ref=f2e110]
                - row [ref=f2e111]:
                  - cell "24 Dec" [ref=f2e112]
                  - cell [ref=f2e113]:
                    - link "Kayaks for the morning Activities" [ref=f2e114] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/kayak
                      - generic [ref=f2e118]:
                        - text: Kayaks for the morning
                        - generic [ref=f2e119]: Activities
                  - cell "Dev" [ref=f2e120]:
                    - generic [ref=f2e121]:
                      - generic [aria-hidden] [ref=f2e122]: De
                      - generic [ref=f2e123]: Dev
                  - cell "₹4,050 ฿1,500" [ref=f2e124]:
                    - text: ₹4,050
                    - generic [ref=f2e125]: ฿1,500
                  - cell "you owe ₹675" [ref=f2e126]
                - row [ref=f2e127]:
                  - cell "23 Dec" [ref=f2e128]
                  - cell [ref=f2e129]:
                    - link "Dinner by the pier Food" [ref=f2e130] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/pier
                      - generic [ref=f2e134]:
                        - text: Dinner by the pier
                        - generic [ref=f2e135]: Food
                  - cell "Kabir and Asha" [ref=f2e136]:
                    - generic [ref=f2e137]:
                      - generic [aria-hidden] [ref=f2e138]: Ka
                      - generic [ref=f2e139]: Kabir and Asha
                  - cell "₹13,500 ฿5,000" [ref=f2e140]:
                    - text: ₹13,500
                    - generic [ref=f2e141]: ฿5,000
                  - cell "you owe ₹2,700" [ref=f2e142]
                - row [ref=f2e143]:
                  - cell "23 Dec" [ref=f2e144]
                  - cell [ref=f2e145]:
                    - link "Meera paid you back Payment" [ref=f2e146] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/payments
                      - generic [ref=f2e150]:
                        - text: Meera paid you back
                        - generic [ref=f2e151]: Payment
                  - cell "Meera" [ref=f2e152]:
                    - generic [aria-hidden] [ref=f2e153]: Me
                    - text: Meera
                  - cell "₹3,747" [ref=f2e154]
                  - cell "to you" [ref=f2e155]
                - row [ref=f2e156]:
                  - cell "22 Dec" [ref=f2e157]
                  - cell [ref=f2e158]:
                    - link "Breakfast groceries Groceries" [ref=f2e159] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/groc
                      - generic [ref=f2e163]:
                        - text: Breakfast groceries
                        - generic [ref=f2e164]: Groceries
                  - cell "Tara" [ref=f2e165]:
                    - generic [ref=f2e166]:
                      - generic [aria-hidden] [ref=f2e167]: Ta
                      - generic [ref=f2e168]: Tara
                  - cell "₹2,700 ฿1,000" [ref=f2e169]:
                    - text: ₹2,700
                    - generic [ref=f2e170]: ฿1,000
                  - cell "you owe ₹450" [ref=f2e171]
                - row [ref=f2e172]:
                  - cell "22 Dec" [ref=f2e173]
                  - cell [ref=f2e174]:
                    - link "Climbing at Railay Activities" [ref=f2e175] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/climb
                      - generic [ref=f2e179]:
                        - text: Climbing at Railay
                        - generic [ref=f2e180]: Activities
                  - cell "Asha" [ref=f2e181]:
                    - generic [ref=f2e182]:
                      - generic [aria-hidden] [ref=f2e183]: As
                      - generic [ref=f2e184]: Asha
                  - cell "₹12,150 ฿4,500" [ref=f2e185]:
                    - text: ₹12,150
                    - generic [ref=f2e186]: ฿4,500
                  - cell "you owe ₹4,050" [ref=f2e187]
                - row [ref=f2e188]:
                  - cell "22 Dec" [ref=f2e189]
                  - cell [ref=f2e190]:
                    - link "Tara paid Kabir back Payment" [ref=f2e191] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/payments
                      - generic [ref=f2e195]:
                        - text: Tara paid Kabir back
                        - generic [ref=f2e196]: Payment
                  - cell "Tara" [ref=f2e197]:
                    - generic [aria-hidden] [ref=f2e198]: Ta
                    - text: Tara
                  - cell "₹5,000" [ref=f2e199]
                  - cell "to Kabir" [ref=f2e200]
                - row [ref=f2e201]:
                  - cell "21 Dec" [ref=f2e202]
                  - cell [ref=f2e203]:
                    - link "Scooters, two days Transport" [ref=f2e204] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/scoot
                      - generic [ref=f2e208]:
                        - text: Scooters, two days
                        - generic [ref=f2e209]: Transport
                  - cell "Dev" [ref=f2e210]:
                    - generic [ref=f2e211]:
                      - generic [aria-hidden] [ref=f2e212]: De
                      - generic [ref=f2e213]: Dev
                  - cell "₹5,400 ฿2,000" [ref=f2e214]:
                    - text: ₹5,400
                    - generic [ref=f2e215]: ฿2,000
                  - cell "you owe ₹1,350" [ref=f2e216]
                - row [ref=f2e217]:
                  - cell "21 Dec" [ref=f2e218]
                  - cell [ref=f2e219]:
                    - link "Dev paid Asha back Payment" [ref=f2e220] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/payments
                      - generic [ref=f2e224]:
                        - text: Dev paid Asha back
                        - generic [ref=f2e225]: Payment
                  - cell "Dev" [ref=f2e226]:
                    - generic [aria-hidden] [ref=f2e227]: De
                    - text: Dev
                  - cell "₹8,000" [ref=f2e228]
                  - cell "to Asha" [ref=f2e229]
                - row [ref=f2e230]:
                  - cell "20 Dec" [ref=f2e231]
                  - cell [ref=f2e232]:
                    - link "Night market dinner Food" [ref=f2e233] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/market
                      - generic [ref=f2e237]:
                        - text: Night market dinner
                        - generic [ref=f2e238]: Food
                  - cell "You" [ref=f2e239]:
                    - generic [ref=f2e240]:
                      - generic [aria-hidden] [ref=f2e241]: "Y"
                      - generic [ref=f2e242]: You
                  - cell "₹6,480 ฿2,400" [ref=f2e243]:
                    - text: ₹6,480
                    - generic [ref=f2e244]: ฿2,400
                  - cell "you lent ₹5,184" [ref=f2e245]
                - row [ref=f2e246]:
                  - cell "20 Dec" [ref=f2e247]
                  - cell [ref=f2e248]:
                    - link "Four islands boat Activities" [ref=f2e249] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/boat
                      - generic [ref=f2e253]:
                        - text: Four islands boat
                        - generic [ref=f2e254]: Activities
                  - cell "Meera" [ref=f2e255]:
                    - generic [ref=f2e256]:
                      - generic [aria-hidden] [ref=f2e257]: Me
                      - generic [ref=f2e258]: Meera
                  - cell "₹19,440 ฿7,200" [ref=f2e259]:
                    - text: ₹19,440
                    - generic [ref=f2e260]: ฿7,200
                  - cell "you owe ₹3,240" [ref=f2e261]
                - row [ref=f2e262]:
                  - cell "19 Dec" [ref=f2e263]
                  - cell [ref=f2e264]:
                    - link "Airport van Transport" [ref=f2e265] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/van
                      - generic [ref=f2e269]:
                        - text: Airport van
                        - generic [ref=f2e270]: Transport
                  - cell "You" [ref=f2e271]:
                    - generic [ref=f2e272]:
                      - generic [aria-hidden] [ref=f2e273]: "Y"
                      - generic [ref=f2e274]: You
                  - cell "₹4,860 ฿1,800" [ref=f2e275]:
                    - text: ₹4,860
                    - generic [ref=f2e276]: ฿1,800
                  - cell "you lent ₹4,050" [ref=f2e277]
                - row [ref=f2e278]:
                  - cell "19 Dec" [ref=f2e279]
                  - cell [ref=f2e280]:
                    - link "Villa, seven nights Stay" [ref=f2e281] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/villa
                      - generic [ref=f2e285]:
                        - text: Villa, seven nights
                        - generic [ref=f2e286]: Stay
                  - cell "Kabir" [ref=f2e287]:
                    - generic [ref=f2e288]:
                      - generic [aria-hidden] [ref=f2e289]: Ka
                      - generic [ref=f2e290]: Kabir
                  - cell "₹64,800 ฿24,000" [ref=f2e291]:
                    - text: ₹64,800
                    - generic [ref=f2e292]: ฿24,000
                  - cell "you owe ₹10,800" [ref=f2e293]
                - row [ref=f2e294]:
                  - cell "19 Dec" [ref=f2e295]
                  - cell [ref=f2e296]:
                    - link "Flights to Krabi Travel" [ref=f2e297] [cursor=pointer]:
                      - /url: /g/krabi-6c03a8a6/e/flights
                      - generic [ref=f2e301]:
                        - text: Flights to Krabi
                        - generic [ref=f2e302]: Travel
                  - cell "Asha and You" [ref=f2e303]:
                    - generic [ref=f2e304]:
                      - generic [aria-hidden] [ref=f2e305]: As
                      - generic [ref=f2e306]: Asha and You
                  - cell "₹74,400 In INR" [ref=f2e307]:
                    - text: ₹74,400
                    - generic [ref=f2e308]: In INR
                  - cell "you lent ₹12,400" [ref=f2e309]
          - complementary [ref=f2e310]:
            - heading "Balances" [level=2] [ref=f2e311]
            - generic [ref=f2e312]:
              - generic [ref=f2e314]:
                - generic [aria-hidden] [ref=f2e315]: Ka
                - link "Kabir" [ref=f2e316] [cursor=pointer]:
                  - /url: /g/krabi-6c03a8a6/balances/Kabir
                - generic [ref=f2e317]: gets back
                - generic [ref=f2e318]: ₹34,179
              - generic [ref=f2e322]:
                - generic [aria-hidden] [ref=f2e323]: As
                - link "Asha" [ref=f2e324] [cursor=pointer]:
                  - /url: /g/krabi-6c03a8a6/balances/Asha
                - generic [ref=f2e325]: gets back
                - generic [ref=f2e326]: ₹22,729
              - generic [ref=f2e330]:
                - generic [aria-hidden] [ref=f2e331]: "Y"
                - link "You" [ref=f2e332] [cursor=pointer]:
                  - /url: /g/krabi-6c03a8a6/balances/You
                - generic [ref=f2e333]: owes
                - generic [ref=f2e334]: ₹3,758
              - generic [ref=f2e338]:
                - generic [aria-hidden] [ref=f2e339]: Me
                - link "Meera" [ref=f2e340] [cursor=pointer]:
                  - /url: /g/krabi-6c03a8a6/balances/Meera
                - generic [ref=f2e341]: owes
                - generic [ref=f2e342]: ₹12,154
              - generic [ref=f2e346]:
                - generic [aria-hidden] [ref=f2e347]: De
                - link "Dev" [ref=f2e348] [cursor=pointer]:
                  - /url: /g/krabi-6c03a8a6/balances/Dev
                - generic [ref=f2e349]: owes
                - generic [ref=f2e350]: ₹18,971
              - generic [ref=f2e354]:
                - generic [aria-hidden] [ref=f2e355]: Ta
                - link "Tara" [ref=f2e356] [cursor=pointer]:
                  - /url: /g/krabi-6c03a8a6/balances/Tara
                - generic [ref=f2e357]: owes
                - generic [ref=f2e358]: ₹22,025
            - link "Settle up in 4 payments" [ref=f2e361] [cursor=pointer]:
              - /url: /g/krabi-6c03a8a6/settle
            - generic [ref=f2e362]:
              - heading "Spending by category" [level=2] [ref=f2e363]
              - generic [ref=f2e364]:
                - generic [ref=f2e365]: Travel
                - progressbar "Travel spending" [ref=f2e366]
                - strong [ref=f2e367]: ₹74,400
              - generic [ref=f2e368]:
                - generic [ref=f2e369]: Stay
                - progressbar "Stay spending" [ref=f2e370]
                - strong [ref=f2e371]: ₹64,800
              - generic [ref=f2e372]:
                - generic [ref=f2e373]: Activities
                - progressbar "Activities spending" [ref=f2e374]
                - strong [ref=f2e375]: ₹38,880
              - generic [ref=f2e376]:
                - generic [ref=f2e377]: Food
                - progressbar "Food spending" [ref=f2e378]
                - strong [ref=f2e379]: ₹19,980
              - generic [ref=f2e380]:
                - generic [ref=f2e381]: Transport
                - progressbar "Transport spending" [ref=f2e382]
                - strong [ref=f2e383]: ₹10,260
              - generic [ref=f2e384]:
                - generic [ref=f2e385]: Groceries
                - progressbar "Groceries spending" [ref=f2e386]
                - strong [ref=f2e387]: ₹2,700
  - dialog "Dinner" [ref=f2e389]:
    - banner [ref=f2e390]:
      - heading "Dinner" [level=2] [ref=f2e391]
      - button "Close" [ref=f2e392] [cursor=pointer]
    - generic [ref=f2e395]:
      - generic [ref=f2e396]:
        - generic [ref=f2e397]: Describe the expense
        - textbox "Describe the expense" [ref=f2e398]:
          - /placeholder: ""
          - text: Dinner 2400, Asha paid
      - generic [ref=f2e399]:
        - generic [ref=f2e400]: ฿2,400
        - generic [ref=f2e401]: Enter a rateFood
      - generic [ref=f2e402]:
        - generic [ref=f2e403]:
          - generic [ref=f2e404]: Paid by
          - combobox "Paid by" [ref=f2e405]:
            - option "You"
            - option "Asha" [selected]
            - option "Kabir"
            - option "Meera"
            - option "Dev"
            - option "Tara"
        - generic [ref=f2e406]:
          - generic [ref=f2e407]: Date
          - button "Date" [ref=f2e409] [cursor=pointer]:
            - generic [ref=f2e410]: 2026-12-26
        - generic [ref=f2e413]:
          - generic [ref=f2e414]: Currency
          - combobox "Currency" [ref=f2e415]:
            - option "INR"
            - option "THB" [selected]
            - option "USD"
            - option "EUR"
            - option "GBP"
            - option "JPY"
            - option "KWD"
            - option "BHD"
            - option "SGD"
            - option "MYR"
      - generic [ref=f2e416]:
        - generic [ref=f2e417]: 1 THB in INR
        - textbox "Exchange rate" [ref=f2e418]:
          - /placeholder: Rate
          - text: "2.70"
      - generic [ref=f2e419]:
        - group "How to split" [ref=f2e420]:
          - button "Equally" [ref=f2e421] [cursor=pointer]
          - button "Amounts" [pressed] [ref=f2e422] [cursor=pointer]
          - button "Percent" [ref=f2e423] [cursor=pointer]
          - button "Shares" [ref=f2e424] [cursor=pointer]
        - generic [ref=f2e425]:
          - checkbox "Exclude You" [checked] [ref=f2e426] [cursor=pointer]:
            - generic [aria-hidden] [ref=f2e430]: "Y"
            - text: You
          - textbox "You Amounts" [ref=f2e431]:
            - /placeholder: "0"
            - text: "400.00"
        - generic [ref=f2e432]:
          - checkbox "Exclude Asha" [checked] [ref=f2e433] [cursor=pointer]:
            - generic [aria-hidden] [ref=f2e437]: As
            - text: Asha
          - textbox "Asha Amounts" [ref=f2e438]:
            - /placeholder: "0"
            - text: "400.00"
        - generic [ref=f2e439]:
          - checkbox "Exclude Kabir" [checked] [ref=f2e440] [cursor=pointer]:
            - generic [aria-hidden] [ref=f2e444]: Ka
            - text: Kabir
          - textbox "Kabir Amounts" [ref=f2e445]:
            - /placeholder: "0"
            - text: "400.00"
        - generic [ref=f2e446]:
          - checkbox "Exclude Meera" [checked] [ref=f2e447] [cursor=pointer]:
            - generic [aria-hidden] [ref=f2e451]: Me
            - text: Meera
          - textbox "Meera Amounts" [ref=f2e452]:
            - /placeholder: "0"
            - text: "400.00"
        - generic [ref=f2e453]:
          - checkbox "Exclude Dev" [checked] [ref=f2e454] [cursor=pointer]:
            - generic [aria-hidden] [ref=f2e458]: De
            - text: Dev
          - textbox "Dev Amounts" [ref=f2e459]:
            - /placeholder: "0"
            - text: "400.00"
        - generic [ref=f2e460]:
          - checkbox "Include Tara" [ref=f2e461] [cursor=pointer]:
            - generic [aria-hidden] [ref=f2e463]: Ta
            - text: Tara
          - generic [ref=f2e464]: Excluded
      - button "Give the rest to Dev" [ref=f2e465] [cursor=pointer]
      - group [ref=f2e466]:
        - generic "Details · note, category, several payers" [ref=f2e467] [cursor=pointer]
        - option "Food" [selected]
        - option "Transport"
        - option "Travel"
        - option "Stay"
        - option "Groceries"
        - option "Activities"
        - option "Other"
    - contentinfo [ref=f2e468]:
      - generic [ref=f2e469]: "Still to split: ฿400"
      - button "Add expense" [disabled] [ref=f2e470]
  - status
```

# Test source

```ts
  1   | ﻿import { test, expect } from "@playwright/test";
  2   | test.beforeEach(async ({ page }) => {
  3   |   await page.addInitScript(
  4   |     () => (
  5   |       localStorage.setItem("tripsplit-guest", "1"),
  6   |       localStorage.setItem("tripsplit-demo", "1")
  7   |     ),
  8   |   );
  9   | });
  10  | const groupId = (page) =>
  11  |   page.evaluate(
  12  |     () =>
  13  |       JSON.parse(localStorage.getItem("tripsplit-v1")).groups.find(
  14  |         (g) => g.name === "Krabi",
  15  |       ).id,
  16  |   );
  17  | async function openGroup(page) {
  18  |   await page.goto("/");
  19  |   await expect(page.locator(".side-groups a").first()).toBeVisible();
  20  |   const id = await groupId(page);
  21  |   await page.goto("/g/" + id);
  22  |   await expect(page.locator("#main h1")).toHaveText("Krabi");
  23  |   return id;
  24  | }
  25  | async function data(page) {
  26  |   return page.evaluate(() => JSON.parse(localStorage.getItem("tripsplit-v1")));
  27  | }
  28  | test("Home and group show exact reference totals; every main route opens", async ({
  29  |   page,
  30  | }) => {
  31  |   const errors = [];
  32  |   page.on("pageerror", (e) => errors.push(e.message));
  33  |   const id = await openGroup(page);
  34  |   for (const [route, title] of [
  35  |     ["balances", "Krabi"],
  36  |     ["settle", "Krabi"],
  37  |     ["payments", "Krabi"],
  38  |     ["people", "Krabi"],
  39  |     ["", "Krabi"],
  40  |   ]) {
  41  |     await page.goto("/g/" + id + (route ? "/" + route : ""));
  42  |     await expect(page.locator("#main h1")).toHaveText(title);
  43  |   }
  44  |   for (const route of ["/groups", "/activity", "/settings", "/groups/new"]) {
  45  |     await page.goto(route);
  46  |     await expect(page.locator("#main")).toBeVisible();
  47  |   }
  48  |   await page.goto("/g/" + id + "/settle");
  49  |   await expect(page.getByText("4 payments to settle the group")).toBeVisible();
  50  |   await page.getByRole("link", { name: "Direct", exact: true }).click();
  51  |   await expect(page.getByText("15 individual debts")).toBeVisible();
  52  |   expect(errors).toEqual([]);
  53  | });
  54  | test("Live expense parser previews, exclusion works in every mode, Enter adds, delete and Undo restore", async ({
  55  |   page,
  56  | }) => {
  57  |   const id = await openGroup(page);
  58  |   await page.goto("/g/" + id + "/add");
  59  |   const input = page.locator("[data-field=text]");
  60  |   await input.fill("Dinner 2400, Asha paid");
  61  |   await expect(page.locator(".panel-foot .status")).toHaveText(
  62  |     "Split equally - \u0e3f400 / person",
  63  |   );
  64  |   for (const mode of ["Amounts", "Percent", "Shares"]) {
  65  |     await page.getByRole("button", { name: mode, exact: true }).click();
  66  |     await page
  67  |       .getByRole("checkbox", { name: "Exclude Tara", exact: true })
  68  |       .click();
  69  |     await expect(
  70  |       page.getByRole("checkbox", { name: "Include Tara", exact: true }),
  71  |     ).toBeVisible();
  72  |     await page
  73  |       .getByRole("button", { name: "Include Tara", exact: true })
> 74  |       .click();
      |        ^ Error: locator.click: Test timeout of 30000ms exceeded.
  75  |   }
  76  |   await page.getByRole("button", { name: "Shares", exact: true }).click();
  77  |   await input.fill("");
  78  |   await input.fill("taxi 900 by kabir without tara");
  79  |   await expect(page.locator(".panel-foot .status")).toHaveText("You owe ₹486");
  80  |   await input.press("Enter");
  81  |   await expect(page.locator("#overlay")).toBeEmpty();
  82  |   let state = await data(page);
  83  |   expect(state.groups.find((g) => g.id === id).expenses).toHaveLength(12);
  84  |   const exp = state.groups.find((g) => g.id === id).expenses.at(-1);
  85  |   expect(exp.title).toBe("taxi");
  86  |   expect(exp.shares.Tara).toBeUndefined();
  87  |   await page.goto("/g/" + id + "/e/" + exp.id);
  88  |   await page.getByRole("button", { name: "Delete", exact: true }).click();
  89  |   await page.locator("#toast button").click();
  90  |   state = await data(page);
  91  |   expect(
  92  |     state.groups.find((g) => g.id === id).expenses.find((e) => e.id === exp.id)
  93  |       .deleted,
  94  |   ).not.toBe(true);
  95  | });
  96  | test("New-group picture matching and manual locks survive name changes; group creates", async ({
  97  |   page,
  98  | }) => {
  99  |   await page.goto("/groups/new");
  100 |   for (const [name, image] of [
  101 |     ["Kabir's birthday", "birthday"],
  102 |     ["Goa, March", "beach"],
  103 |     ["Flat 402", "home"],
  104 |   ]) {
  105 |     await page.locator("#group-name").fill(name);
  106 |     await expect(page.locator("#new-picture-preview img")).toHaveAttribute(
  107 |       "src",
  108 |       new RegExp("/" + image + "_?"),
  109 |     );
  110 |   }
  111 |   await page.locator("[data-action=new-pick][data-picture=wedding]").click();
  112 |   await page.locator("#group-name").fill("Goa, March");
  113 |   await expect(page.locator("#new-picture-preview img")).toHaveAttribute(
  114 |     "src",
  115 |     /wedding/,
  116 |   );
  117 |   await page.locator("#group-people").fill("Asha, Kabir");
  118 |   await page
  119 |     .getByRole("button", { name: "Create Goa, March", exact: true })
  120 |     .click();
  121 |   await expect(page.locator("#main h1")).toHaveText("Goa, March");
  122 |   const state = await data(page),
  123 |     g = state.groups.find((g) => g.name === "Goa, March");
  124 |   expect(g.picture).toBe("wedding");
  125 |   expect(g.pictureChosen).toBe(true);
  126 |   expect(g.members).toHaveLength(3);
  127 | });
  128 | test("Offline reload, three expenses queued, reconnect sends once with no duplicates", async ({
  129 |   page,
  130 |   context,
  131 | }) => {
  132 |   const id = await openGroup(page);
  133 |   await page.evaluate(() => navigator.serviceWorker.ready);
  134 |   await expect
  135 |     .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
  136 |     .toBe(true);
  137 |   await context.setOffline(true);
  138 |   await page.reload();
  139 |   await expect(page.locator("#main h1")).toHaveText("Krabi");
  140 |   for (let i = 0; i < 3; i++) {
  141 |     await page.goto("/g/" + id + "/add");
  142 |     await page.locator("[data-field=text]").fill("Offline meal ₹" + (100 + i));
  143 |     await page.locator("[data-field=text]").press("Enter");
  144 |     await expect(page.locator("#overlay")).toBeEmpty();
  145 |   }
  146 |   expect((await data(page)).queue).toHaveLength(3);
  147 |   await context.setOffline(false);
  148 |   await expect.poll(async () => (await data(page)).queue.length).toBe(0);
  149 |   const response = await page.request.get("/api/bootstrap"),
  150 |     g = (await response.json()).groups.find((g) => g.id === id);
  151 |   expect(g.expenses.filter((e) => e.title === "Offline meal")).toHaveLength(3);
  152 | });
  153 | test("Partial payment blocks overpay, records part, and can be undone", async ({
  154 |   page,
  155 | }) => {
  156 |   const id = await openGroup(page);
  157 |   await page.goto("/g/" + id + "/pay?from=You&to=Asha&amount=375800");
  158 |   await page.locator("#payment-amount").fill("4000");
  159 |   await page.getByRole("button", { name: "Mark as paid", exact: true }).click();
  160 |   await expect(page.locator("#payment-error")).toContainText("₹3,758");
  161 |   await page.locator("#payment-amount").fill("1000");
  162 |   await page.getByRole("button", { name: "Mark as paid", exact: true }).click();
  163 |   await expect(page.locator("#overlay")).toBeEmpty();
  164 |   let g = (await data(page)).groups.find((g) => g.id === id);
  165 |   expect(g.payments.at(-1).amount).toBe(100000);
  166 |   await page.goto("/g/" + id + "/payments");
  167 |   await page.locator("[data-action=undo-payment]").first().click();
  168 |   g = (await data(page)).groups.find((g) => g.id === id);
  169 |   expect(g.payments.at(-1).deleted).toBe(true);
  170 | });
  171 | test("Responsive frames and both themes have no horizontal overflow or layout movement", async ({
  172 |   page,
  173 | }) => {
  174 |   const id = await openGroup(page);
```