# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: app.browser.mjs >> Responsive frames and both themes have no horizontal overflow or layout movement
- Location: tests\app.browser.mjs:171:1

# Error details

```
Test timeout of 30000ms exceeded.
```

# Page snapshot

```yaml
- generic [active] [ref=f27e1]:
  - link "Skip to content" [ref=f27e2] [cursor=pointer]:
    - /url: "#main"
  - generic [ref=f27e3]:
    - complementary [ref=f27e4]:
      - link "TripSplit" [ref=f27e5] [cursor=pointer]:
        - /url: /
      - link "Search" [ref=f27e6] [cursor=pointer]:
        - /url: /search
      - navigation "Main navigation" [ref=f27e10]:
        - link "Home" [ref=f27e11] [cursor=pointer]:
          - /url: /
        - link "Groups" [ref=f27e15] [cursor=pointer]:
          - /url: /groups
        - link "Activity" [ref=f27e19] [cursor=pointer]:
          - /url: /activity
      - paragraph [ref=f27e23]: Your groups
      - navigation "Your groups" [ref=f27e24]:
        - link "Krabi" [ref=f27e25] [cursor=pointer]:
          - /url: /g/krabi-f2a682b8
        - link "Flat 402" [ref=f27e27] [cursor=pointer]:
          - /url: /g/flat-402-c33521ee
        - link "Football" [ref=f27e29] [cursor=pointer]:
          - /url: /g/football-f796aa8a
        - link "Ladakh" [ref=f27e31] [cursor=pointer]:
          - /url: /g/ladakh-7a5a084d
        - link "New group" [ref=f27e33] [cursor=pointer]:
          - /url: ""
      - generic [ref=f27e37]:
        - link "Guest" [ref=f27e38] [cursor=pointer]:
          - /url: /settings
          - generic [aria-hidden] [ref=f27e39]: "Y"
        - button "Switch theme" [ref=f27e41] [cursor=pointer]
    - main [ref=f27e44]:
      - generic [ref=f27e45]:
        - heading "New group" [level=1] [ref=f27e46]
        - generic [ref=f27e47]:
          - generic [ref=f27e48]:
            - generic [ref=f27e49]:
              - button "Trip" [ref=f27e50] [cursor=pointer]
              - button "Flat / Home" [ref=f27e51] [cursor=pointer]
              - button "Event" [ref=f27e52] [cursor=pointer]
            - generic [ref=f27e53]:
              - generic [ref=f27e54]:
                - generic [ref=f27e55]: Group name
                - textbox "Group name" [required] [ref=f27e56]:
                  - /placeholder: ""
              - generic [ref=f27e57]:
                - generic [ref=f27e58]: People
                - combobox "People" [ref=f27e60]
                - generic [ref=f27e61]: Press Space to add a comma between names. Press Enter to finish the list.
              - generic [ref=f27e62]:
                - generic [ref=f27e63]: Settle in
                - combobox "Settle in" [ref=f27e64]:
                  - option "INR" [selected]
                  - option "THB"
                  - option "USD"
                  - option "EUR"
                  - option "GBP"
                  - option "JPY"
                  - option "KWD"
                  - option "BHD"
                  - option "SGD"
                  - option "MYR"
              - generic [ref=f27e65]:
                - generic [ref=f27e66]:
                  - generic [ref=f27e67]: Starts on
                  - button "Starts on" [ref=f27e69] [cursor=pointer]:
                    - generic [ref=f27e70]: dd-mm-yyyy
                - generic [ref=f27e73]:
                  - generic [ref=f27e74]: Ends on
                  - button "Ends on" [ref=f27e76] [cursor=pointer]:
                    - generic [ref=f27e77]: dd-mm-yyyy
              - button "Create group" [disabled] [ref=f27e80]
              - paragraph [ref=f27e81]: People and dates can be changed later. Nobody needs an account.
          - generic [ref=f27e82]:
            - generic [ref=f27e83]:
              - img "Anything else" [ref=f27e84]
              - heading "Your group" [level=2] [ref=f27e85]
            - generic [ref=f27e86]:
              - generic [ref=f27e87]:
                - paragraph [ref=f27e88]: Anything else
                - text: No match for this name, so this is a general picture.
              - button "Change" [ref=f27e89] [cursor=pointer]
            - generic [ref=f27e90]:
              - button "Choose jetty" [ref=f27e91] [cursor=pointer]
              - button "Choose wedding" [ref=f27e92] [cursor=pointer]
              - button "Choose birthday" [ref=f27e93] [cursor=pointer]
              - button "Choose festival" [ref=f27e94] [cursor=pointer]
              - button "Choose gift" [ref=f27e95] [cursor=pointer]
  - status
```