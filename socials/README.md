# Obama Eats daily archive

Run from the repository root on macOS with Python 3.9+, Node and ffmpeg on PATH.

```sh
npm ci
python3 -m venv .social-venv
.social-venv/bin/pip install -r socials/requirements.txt
.social-venv/bin/python socials/test_daily.py
.social-venv/bin/python socials/daily.py
node socials/test-buffer.mjs
node socials/test-refill.mjs
.social-venv/bin/python socials/daily.py 2026-12-28 --check
.social-venv/bin/python socials/install.py
```

The LaunchAgent runs daily at 9 am Mac local time while logged in. rolling.py prepares today plus the next seven full dates in America/New_York, with two more reserve days while X refill is enabled. Meals use 1 pm Eastern and additional X drafts use 7 pm Eastern. Buffer receives UTC instants with daylight saving applied. Approve in Social Desk to preserve the chosen time. It blocks elapsed slots. Direct changes in Buffer bypass this guard. No failed or expired post gets moved to tomorrow automatically.

The monitor checks actual Buffer statuses from yesterday through the horizon. It sends a local macOS notification when issues change and writes queue/health.json for Social Desk. Notifications depend on the Mac being awake, logged in and allowing notifications. Check the dashboard if a notification is missed. A stale check is flagged after 30 hours. Check ~/Library/Logs/com.obamaeats.daily.log for the last result. Stop with `launchctl bootout gui/$(id -u)/com.obamaeats.daily`. Remove the installed plist from ~/Library/LaunchAgents to prevent loading at the next login.

## Review

Keep socials/queue backed up. Its dated folders double as the local history of prepared meals. Each holds the archive entry, copy, media, integrity hashes and any Buffer receipts. Reruns verify existing work and reuse the same bundle. The picker cycles through reviewed restaurant and food stops in stories.json that are marked open in meals.json. An exact month and day match gets the “On this day” cover and opening line, even for a repeat. The picker holds back upcoming anniversaries for seven days when alternatives exist. Otherwise it prefers unused meals, then the least recently featured. Check the reader’s calendar date before scheduling a throwback. If it slips, save it for next year or regenerate for the new date without the anniversary wording. Instagram keeps the illustrated order and location. X uses the standalone stories below. Review source notes and current opening information before adding a stop. It excludes likely meals, approximate dates, stand-ins and images outside the supported credit rules. The archive's menu notes can describe usual dishes. They do not establish what someone ate. The fact check compares the bundle to the repository, without independently verifying the reporting or licensing.

The four stills also make a silent 24-second Short. Reddit copy stays manual. No TikTok channel is used.

## X writing standard

Write the tweet as a short story someone could retell. Start with an odd detail, a decision or a scene. Finish the thought in the post itself. The person who ordered a single cheeseburger among nine hot dogs is more interesting than the address. Keep jokes in the narrator’s voice. Preserve qualifiers and never invent dialogue, motives, diners or prices.

Write a complete `tweet` and `alternate` for every reviewed meal in stories.json. Keep the graphic’s tagline off the tweet. Give itemised dishes one matching emoji each. Leave room for an anniversary line and any verified mention. Use a different angle on repeat appearances. Include a link when it gives the reader something to do, such as planning a trip, checking a statistic or playing the game. Avoid generic engagement questions.

## Weekly plan

From January 1, 2027, schedule two X posts per US day. Monday and Friday evenings add local questions. Tuesday and Saturday meal selection gives priority to venues with reviewed X handles after anniversary checks and a 14-day repeat cooldown. Social Desk offers a tagged version when the venue still links to its handle. Approve tag authorizes that exact caption and slot for the next refill. Without approval the original untagged caption goes out.

Prepare 14 X drafts each week. Keep the seven daily photos. Add a three-stop city guide on Tuesday, an archive story on Thursday and a question or game on Saturday. Wednesday and Sunday rotate reader questions and recommendations. occasions.py overrides the evening slot on holidays and event days. Annual themes include birthdays, anniversaries, food days, election season and a year-end archive recap. The recap uses archive statistics, not reader analytics. Recheck the one-off sports and hot dog dates each year. For 2027 the Super Bowl and Valentine’s Day share February 14, with wings at lunch and date nights in the evening. Each extra gets its own receipt. The other platforms keep the daily meal format.

Use one specific detail that someone might repeat to a friend. For a return visit, compare the orders. For a city guide, give three real choices and ask a local which to try first. For a birthday or quiz, make it easy to share a personal result. Rotate the link with the invitation. Keep emoji on food lines only. Compare reposts per impression and link clicks by format after four weeks.

## Buffer

The daily job saves X drafts for review in buffer-draft mode. For a local run, set mode to dry-run before running daily.py. Connect @ObamaEatsDotCom and enter its X channel ID and organization ID in config.json. The daily job reads the dedicated API key from the macOS Keychain entry ObamaEats-Buffer-API for support@obamaeats.com. OBAMAEATS_BUFFER_API_KEY overrides it for testing. The generic BUFFER_API_KEY is ignored. Instagram stays local until its ID is set and instagramEnabled is true. YouTube stays local until you connect its channel, set its ID and switch youtubeEnabled to true. Keep credentials outside the repository. Use buffer-draft for review, then auto for future queue additions. Custom times apply in either mode. Existing draft receipts block automatic resubmission, so publish reviewed drafts within Buffer. If a receipt says pending, reconcile the post in Buffer before retrying. A change to the source record or any generated asset stops submission.

## Automatic X refill

Keep mode at buffer-draft and refillX true. The daily job creates drafts in advance and schedules the earliest eligible ones up to ten active X posts. It uses the original US slot and edits the existing draft in place. Only new X receipts with a refill record are eligible. Rejected, native, expired and manually changed posts are skipped. Automatic posts omit mentions unless the exact tag suggestion was approved. Set refillX false to pause refilling without cancelling scheduled posts. Use Social Desk to reject a waiting draft. A scheduled post must be cancelled directly in Buffer. Leave the receipt in place to prevent duplicate submission.

## Venue mentions

Only reviewed Buffer drafts get mentions. The base copy stays untagged. At submission, mentions.py requires a matching venue and city, a manually reviewed handle for that platform and an exact HTTPS profile link on the venue’s own site. A missing or unreachable link leaves the caption alone. Check the live profile before approving. Never assume an account still belongs to a chef or represents the right branch. Keep the original restaurant name on the card. One tag at most per meal, only with approval on X.

## Profiles

Use Obama Eats as the display name with @ObamaEatsDotCom on X and @obamaeatsarchive on Instagram. Use avatar.png across channels, x-banner.png on X and youtube-banner.png on YouTube.

**X and Instagram**

Eat where the 44th president ate. Look up your birthday or find a meal nearby. Independent archive, 2009–2017. No affiliation with Barack Obama.

**YouTube**

Eat where the 44th president ate. Explore the diners, state dinners and local favorites of Barack Obama’s presidency, one meal at a time. Find the original reporting and look up your birthday at https://obamaeats.com. An independent project with no affiliation with Barack Obama.

## Calendar references

Check the [federal holiday calendar](https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/), [NFL](https://www.nfl.com/news/super-bowl-lxi-event-info-overview), [NCAA](https://www.ncaa.com/news/basketball-men/article/2026-05-07/2027-march-madness-mens-ncaa-tournament-schedule-dates), [MLB](https://www.mlb.com/all-star), [US Foods](https://www.usfoods.com/tools-tips-and-ideas/articles-and-publications/articles/let-food-holidays-work-for-you.html) and [National Hot Dog Day](https://nationaltoday.com/national-hot-dog-day/) when updating dates. The March restaurant feature uses [Zingerman’s opening month](https://www.zingermansdeli.com/about-us/story-of-our-deli/). The archive is the source of the meal details.

## Posts scheduled directly on X

After verifying the post in X’s scheduled list, record the matching Buffer draft ID and UTC dueAt in queue/native-x.json as a JSON object mapping IDs to timestamps. Social Desk locks those drafts and shows the planned time. Buffer cannot confirm delivery on X for them. Manage these posts directly on X and keep the matching drafts unscheduled in Buffer.
