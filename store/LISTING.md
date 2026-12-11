# Chrome Web Store submission sheet

Everything to paste into the Developer Dashboard (https://chrome.google.com/webstore/devconsole), tab by tab.

Files in this folder:

| Upload field | File |
| --- | --- |
| Package | `toxic-tweet-blocker-1.0.0.zip` |
| Store icon (128×128) | `store-icon-128.png` |
| Screenshots (1280×800, upload in this order) | `screenshots/1-feed-and-popup.png`, `2-blocked-posts.png`, `3-test-the-filter.png`, `4-settings.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |
| Marquee promo tile (1400×560) | `promo-marquee-1400x560.png` |

---

## Store listing tab

**Title** comes from the package (manifest), so it's already set:
> Toxic Tweet Blocker – Filter Hate, Racism & Rage Bait on X (Twitter)

**Summary** also comes from the package:
> Twitter filter that blocks toxic tweets, hate speech, racist replies and rage bait on X. See every blocked post. Private, on-device.

**Description** (paste everything between the lines)

---
Toxic Tweet Blocker is a Twitter filter that automatically hides toxic tweets, hate speech, racist replies, harassment and rage bait on X (formerly Twitter), so your timeline is about what you actually came for.

Tired of doom-scrolling through outrage, insults and slurs? As you scroll, the extension checks every post and reply on x.com and twitter.com and quietly blocks the toxic ones. Everything runs on your own device. There's no account, no server and no data collection.

WHAT IT BLOCKS
• Hate speech and racism: racial, ethnic, homophobic and transphobic slurs, dehumanizing language and hate-group codes
• Harassment and threats: insults, "kys", pile-ons and hostile replies aimed at people
• Rage bait: outrage farming, "they don't want you to know", us-vs-them takes and ALL-CAPS shouting
• Negativity: posts loaded with contempt and doom
• Profanity: an optional extra signal

FEATURES
✓ Blocked counter: see how many toxic tweets were hidden today and in total, right on the toolbar icon
✓ See blocked tweets: a searchable list of every hidden post and reply, with the exact reason it was flagged
✓ Three filter strengths: Relaxed, Balanced or Strict
✓ Collapse, blur or completely remove blocked tweets, with a one-click "Show" button to reveal any of them
✓ Mute your own words and phrases, and allowlist words and accounts you never want filtered
✓ "Test the filter": paste any text to see how it scores
✓ Works on the home timeline, replies, threads, profiles and search
✓ Light and dark mode

HOW IT WORKS
Each tweet is scored on your device against patterns for hate, harassment, rage bait, negativity and profanity. Tweets that score above your chosen strength are hidden, and you can always see what was hidden and why. It filters English text. Images and videos aren't analyzed.

PRIVATE BY DESIGN
All filtering happens locally in your browser. Your blocked-tweet history is stored only on your computer, and you can turn it off, export it or delete it at any time. The extension only runs on x.com and twitter.com and makes no network requests.

Toxic Tweet Blocker is an independent project and is not affiliated with, endorsed by or sponsored by X Corp.
---

**Category:** Social Networking (under Lifestyle). Use Well-being if Social Networking isn't offered.
**Language:** English
**Mature content:** No

**Homepage URL:** https://attreyabhatt.github.io/toxic-tweet-blocker/
**Support URL:** https://github.com/attreyabhatt/toxic-tweet-blocker/issues
**Official URL:** leave as None. It needs a domain verified in Google Search Console, which github.io doesn't give you.

---

## Privacy tab

**Single purpose description**
> Hides toxic, hateful and rage-bait posts and replies on X (Twitter), and shows the user how many were hidden and what they were.

**Permission justification: storage**
> Saves the user's filter settings, blocked-post counters and the list of blocked posts locally on the device so they can review what was hidden.

**Permission justification: alarms**
> Refreshes the "blocked today" counter on the toolbar badge after midnight.

**Permission justification: host permissions (x.com, twitter.com)**
> The content script reads the text of posts on x.com and twitter.com to decide, on the device, whether to hide them. No page content is sent anywhere.

**Are you using remote code?** No, I am not using remote code.

**Data usage**
- Tick **Website content**. The extension reads post text and stores the text of blocked posts locally. This is the conservative choice. Since the data never leaves the device, some developers tick nothing, but declaring it avoids a rejection for under-disclosure.
- Tick all three certifications (not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending).
- **Privacy policy URL:** https://attreyabhatt.github.io/toxic-tweet-blocker/privacy.html

---

## Distribution tab

- **Payments:** Free
- **Visibility:** Public
- **Regions:** All regions

Then click **Submit for review**. A first review usually takes a few days. Extensions that read site content sometimes take longer.

---

## Getting found after launch (search ranking)

- The Web Store ranks largely on installs, active users, ratings and review count. Ask early users for a rating; the first 10–20 reviews matter most.
- Keep the title and summary as they are. Changing them often can reset momentum.
- Once the listing is live, swap the homepage's "Install for Chrome" button (in `docs/index.html`) to the Web Store link.
- Link the store page from the GitHub README, Reddit communities about Twitter/X or online safety, and Product Hunt. Outside links help both Google and Web Store ranking.
- Answer every review in the dashboard. Reply rate shows on the listing.
- Don't add keyword lists to the description. The Web Store's spam policy rejects or demotes listings with them.
