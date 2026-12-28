# Obama Eats daily archive

Run from the repository root on macOS with Python 3.9+, Node and ffmpeg on PATH.

```sh
npm ci
python3 -m venv .social-venv
.social-venv/bin/pip install -r socials/requirements.txt
.social-venv/bin/python socials/test_daily.py
.social-venv/bin/python socials/daily.py
node socials/test-buffer.mjs
.social-venv/bin/python socials/daily.py 2026-12-28 --check
.social-venv/bin/python socials/install.py
```

The LaunchAgent runs at 09:00 local time while logged in. The editorial date uses Asia/Hong_Kong. Check ~/Library/Logs/com.obamaeats.daily.log for the last result. Stop with `launchctl bootout gui/$(id -u)/com.obamaeats.daily`. Remove the installed plist from ~/Library/LaunchAgents to prevent loading at the next login.

## Review

Keep socials/queue backed up. Its dated folders double as the local history of prepared meals. Each holds the archive entry, copy, media, integrity hashes and any Buffer receipts. Reruns verify existing work and reuse the same bundle. The picker cycles through reviewed restaurant and food stops in stories.json that are marked open in meals.json. An exact month and day match gets the “On this day” cover and opening line, even for a repeat. The picker holds back upcoming anniversaries for seven days when alternatives exist. Otherwise it prefers unused meals, then the least recently featured. Check the reader’s calendar date before scheduling a throwback. If it slips, save it for next year or regenerate for the new date without the anniversary wording. Each caption opens with a story, lists one emoji per food line under “The order was:”, then gives a separate location or question. Review source notes and current opening information before adding a stop. It excludes likely meals, approximate dates, stand-ins and images outside the supported credit rules. The archive's menu notes can describe usual dishes. They do not establish what someone ate. The fact check compares the bundle to the repository, without independently verifying the reporting or licensing.

The four stills also make a silent 24-second Short. Reddit copy stays manual. No TikTok channel is used.

## Weekly plan

Prepare ten X drafts each week. Keep the seven daily photos. Add a three-stop city guide on Tuesday, an archive story on Thursday and a question or game on Saturday. Each extra gets its own receipt. Space them out in Buffer. The other platforms keep the daily meal format.

Use one specific detail that someone might repeat to a friend. For a return visit, compare the orders. For a city guide, give three real choices and ask a local which to try first. For a birthday or quiz, make it easy to share a personal result. Rotate the link with the invitation. Keep emoji on food lines only. Compare reposts per impression and link clicks by format after four weeks.

## Buffer

The daily job saves X drafts for review in buffer-draft mode. For a local run, set mode to dry-run before running daily.py. Connect @ObamaEats_com and enter its X channel ID and organization ID in config.json. The daily job reads the dedicated API key from the macOS Keychain entry ObamaEats-Buffer-API for support@obamaeats.com. OBAMAEATS_BUFFER_API_KEY overrides it for testing. The generic BUFFER_API_KEY is ignored. Instagram stays local until its ID is set and instagramEnabled is true. YouTube stays local until you connect its channel, set its ID and switch youtubeEnabled to true. Keep credentials outside the repository. Use buffer-draft for review, then auto for future queue additions. Buffer controls public posting times. Existing draft receipts block automatic resubmission, so publish reviewed drafts within Buffer. If a receipt says pending, reconcile the post in Buffer before retrying. A change to the source record or any generated asset stops submission.

## Profiles

Use Obama Eats as the display name with @ObamaEats_com on X and @obamaeatsarchive on Instagram. Use avatar.png across channels, x-banner.png on X and youtube-banner.png on YouTube.

**X and Instagram**

Eat where the 44th president ate. Look up your birthday or find a meal nearby. Independent archive, 2009–2017. No affiliation with Barack Obama.

**YouTube**

Eat where the 44th president ate. Explore the diners, state dinners and local favorites of Barack Obama’s presidency, one meal at a time. Find the original reporting and look up your birthday at https://obamaeats.com. An independent project with no affiliation with Barack Obama.
