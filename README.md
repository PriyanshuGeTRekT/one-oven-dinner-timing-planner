<div align="center">

<img src="docs/icon.png" width="96" alt="OvenJam icon">

# OvenJam

**One oven dinner timing planner: drag your dishes like blocks and see every start time**

Four dishes, one oven, everything ready at seven. OvenJam works backwards from dinner and shows clashes while you drag.

**[Open OvenJam](https://priyanshugetrekt.github.io/one-oven-dinner-timing-planner/)** · [How to use it](#quick-start) · [FAQ](#faq) · [Report a bug](https://github.com/PriyanshuGeTRekT/one-oven-dinner-timing-planner/issues/new)

[![Tests](https://img.shields.io/github/actions/workflow/status/PriyanshuGeTRekT/one-oven-dinner-timing-planner/test.yml?branch=main&style=flat-square&label=tests)](https://github.com/PriyanshuGeTRekT/one-oven-dinner-timing-planner/actions/workflows/test.yml)
[![Stars](https://img.shields.io/github/stars/PriyanshuGeTRekT/one-oven-dinner-timing-planner?style=flat-square&color=d94209)](https://github.com/PriyanshuGeTRekT/one-oven-dinner-timing-planner/stargazers)
[![License: MIT](https://img.shields.io/github/license/PriyanshuGeTRekT/one-oven-dinner-timing-planner?style=flat-square&color=d94209)](LICENSE)
![Runs in the browser](https://img.shields.io/badge/runs%20in-the%20browser-d94209?style=flat-square)
![No install](https://img.shields.io/badge/-no%20install-d94209?style=flat-square)
![Nothing uploaded](https://img.shields.io/badge/-nothing%20uploaded-d94209?style=flat-square)

<a href="https://priyanshugetrekt.github.io/one-oven-dinner-timing-planner/"><img src="docs/banner.png" width="100%" alt="OvenJam: one oven dinner timing planner"></a>

</div>

## Why

A big meal needs several dishes at different temperatures and times, and there is one oven. A paper timetable works until one dish changes, then you do all the sums again. OvenJam shows the oven as a window with shelves and the dishes as blocks. Move one, and you see at once what goes in when, what clashes, and what to move instead.

## What you get

- **Works backwards from dinner** - type when you want to eat; every dish gets a time to go in and a time to come out, rest time included.
- **Clashes in plain words, live** - two dishes in the same spot, two dishes that need different heat, no time to change the temperature, a dish that would miss dinner.
- **Un-jam it** - suggests the smallest change that fits, often moving just one dish, and only with the numbers you typed.
- **Honest when it cannot work** - says that a menu does not fit, why, and which single change would make it fit.
- **Counts preheating and heat changes** - set how long your own oven takes.
- **Cook mode** - the next step in big letters, a countdown and a chime. When you run late, tap +5, +10 or +15 minutes and the rest moves. Left it by mistake? Open it again and go on where you were.
- **Fridge sheet** - a printable list with times, shelves and boxes to tick. `Ctrl+P` prints it too.
- **Celsius and Fahrenheit, 24-hour and am/pm** - saved on your device, with a link to open the same menu on your phone.

## Open it

| Where | How |
|---|---|
| Phone, tablet, laptop or PC | **[Open OvenJam](https://priyanshugetrekt.github.io/one-oven-dinner-timing-planner/)**. There is nothing to install and no account |
| Your own copy | Download this repo and open `index.html`, see [Run it yourself](#run-it-yourself) |

## Screenshots

| | |
|---|---|
| <img src="docs/main.png" alt="Sunday roast example: everything fits" width="420"> | <img src="docs/clash.png" alt="The puzzle example with clashes and a suggestion" width="420"> |
| Sunday roast example: everything fits | Clashes, the reasons, and what to move |
| <img src="docs/cook.png" alt="Cook mode" width="420"> | <img src="docs/sheet.png" alt="Fridge sheet" width="420"> |
| Cook mode with countdown and running-late buttons | The fridge sheet, ready to print |
| <img src="docs/phone.png" alt="On a phone the time runs down" width="220"> | <img src="docs/phone-cook.png" alt="Cook mode on a phone" width="220"> |
| On a phone the time runs down | Cook mode on a phone |

The menus in the pictures are examples with made-up numbers. They are not recipes.

## Quick start

1. Open the example closest to your meal, or press **Empty the oven** and add your own dishes.
2. For each dish type what your recipe says: oven heat, minutes, rest, how much shelf it needs, and how far the heat may drift (*Also fine from / to*).
3. Set **Dinner at** and **I can start from**.
4. Press **Pack the oven**, or drag the blocks. Left is earlier. Up and down is the shelf. On a phone, time runs down and shelves are side by side.
5. Red stripes? The paper slip says why. Press **Un-jam it** or fix it by hand.
6. On the day, open **Cook mode**. Try a **Practice run** first: a minute passes every second.

Keys: arrow keys move a block by 5 minutes or one shelf · `Shift` + arrow 15 minutes · `P` pin · `Enter` edit · `Delete` remove · `Ctrl+Z` undo

## How it works

The planner ([js/engine.js](js/engine.js), no dependencies) starts at dinner time and tries the orders in which the dishes can come out, each as late as possible. Two dishes may share the oven when their heat ranges overlap; otherwise it leaves the minutes the oven needs to get hotter or cooler. Every shelf has a left and a right half, and a tall dish can take two shelves. A second step then works out what to set the dial to and when.

**Running late:** dishes that are not in yet, and dinner, move by the minutes you tap. A dish that is already in keeps its time, unless you say that this dish needs longer.

## What it does not know

All times and temperatures come from you and your recipes. OvenJam only does the clock maths. **It does not know whether food is cooked or safe to eat**, and it does not change cooking times when dishes share the oven or when the oven runs a little hotter or cooler than one of them likes. Check your food the way your recipe tells you.

## FAQ

**How do I cook two things at different temperatures in one oven?**
If both recipes allow a shared temperature, type that as the range and OvenJam lets them share. If not, it puts them one after the other and counts the minutes for changing the heat.

**How long before dinner should I turn on the oven?**
The first line of the plan tells you: it is the first dish's start minus your preheating time (15 minutes unless you change it).

**Why does it say my menu will not fit?**
Even the tightest order needs more time or space than you have. The slip names the dishes that cannot share and offers single changes. Each offer was calculated before it is shown.

**Does it work without internet?**
After downloading the repo, yes. The page asks no server for anything.

## Troubleshooting

| Problem | What to do |
|---|---|
| No chime in cook mode | Keep the page open and the screen on, and tap once on the page. Browsers stop pages in the background, so do not use it as your only timer. |
| A dish is said to wait too long | Raise *Can wait*, or let its heat range overlap with the dish that blocks it. |
| Times look too tight | Open the oven settings (slider symbol) and enter how long your oven takes to preheat and to change heat. |

## Limits

- One oven, one heat at a time, up to 4 shelves and 12 dishes. Hob, microwave and grill steps are not planned.
- Blocks move in 5 minute steps.
- With about nine dishes or more it may stop before trying every order. It then says so and offers to keep looking.

## What has been tested

- **Engine:** all example menus in both units, 300 random menus checked minute by minute by a separate checker (no overlaps, every dish inside its heat range, ready by dinner), and 60 small menus where "impossible" was compared with trying every possible start.
- **Page:** an automatic test in Chrome on Windows at computer size (1440 x 900) and phone sizes (390 x 844 and 360 x 740): dragging, keyboard, undo, saving, units, cook mode, running late, plans that cross midnight, fridge sheet and printing.
- **Not tested yet:** real phones and tablets, Safari, Firefox, screen readers, and printing on a real printer.

## Privacy

Your menu stays in this browser (local storage). Nothing is uploaded, there is no account and no tracking. A copied link contains the menu itself, so whoever has the link can read the dish names.

## Run it yourself

It is plain HTML, CSS and JavaScript with no build step. Open `index.html`, or:

```bash
git clone https://github.com/PriyanshuGeTRekT/one-oven-dinner-timing-planner.git
cd one-oven-dinner-timing-planner
npx serve .
```

Tests:

```bash
node test/engine.test.js
npm i --no-save playwright-core && node test/browser.test.js   # needs Google Chrome
```

## Credits

Fonts, stored in this repo under the SIL Open Font License: [Bagel Fat One](https://github.com/JAMO-TYPEFACE/BagelFat) and [Rubik](https://github.com/googlefonts/rubik). Pictures and sounds were made for OvenJam. Details: [docs/CREDITS.md](docs/CREDITS.md).

## More free tools by PriyanshuGeTRekT

| Tool | What it does |
|---|---|
| [SofaShuffle](https://github.com/PriyanshuGeTRekT/furniture-arrangement-generator-room-layout) | Furniture arrangement generator: layouts that really fit |
| [LateMirror](https://github.com/PriyanshuGeTRekT/delayed-mirror-video-delay-app) | Free video delay app |
| [NegaPeek](https://github.com/PriyanshuGeTRekT/view-old-film-negatives-with-phone) | View old film negatives with your phone |
| [SoundFlip](https://github.com/PriyanshuGeTRekT/SoundFlip) | Switch audio output (headset ↔ speakers) with one hotkey (Windows) |
| [PingPulse](https://github.com/PriyanshuGeTRekT/PingPulse) | Live ping, jitter & packet-loss monitor: is it your Wi-Fi or your ISP? (Windows) |
| [ShortsCut](https://github.com/PriyanshuGeTRekT/ShortsCut) | Turn horizontal videos into 9:16 Shorts, TikToks & Reels (Windows) |
| [MonitorPin](https://github.com/PriyanshuGeTRekT/open-app-on-specific-monitor-windows) | Make any app always open on the monitor you choose (Windows) |
| [DingDetective](https://github.com/PriyanshuGeTRekT/find-usb-device-disconnect-sound-windows) | Find the device behind the random USB disconnect sound (Windows) |
| [SleepWhenDone](https://github.com/PriyanshuGeTRekT/shutdown-pc-when-download-finishes) | Shut down or sleep when a download or program finishes (Windows) |
| [MicLock](https://github.com/PriyanshuGeTRekT/lock-microphone-volume-windows) | Lock your microphone volume so apps can't change it (Windows) |
| [EarGuard](https://github.com/PriyanshuGeTRekT/windows-max-volume-limiter-headphones) | Set a max volume limit per headphone or speaker (Windows) |
| [CursorCage](https://github.com/PriyanshuGeTRekT/lock-mouse-to-monitor-while-gaming) | Lock your mouse to one monitor while gaming (Windows) |
| [SleepSleuth](https://github.com/PriyanshuGeTRekT/why-wont-my-pc-sleep-windows) | Find out why your PC won't sleep and what woke it (Windows) |
| [WinClicker](https://github.com/PriyanshuGeTRekT/WinClicker) | Auto clicker, key presser and macro recorder that works in the background (Windows) |
| [Brightness Tray](https://github.com/PriyanshuGeTRekT/Universal-Monitor-Brightness-control) | Brightness slider for every monitor (Windows) |
| [Solstice](https://github.com/PriyanshuGeTRekT/solstice-pc-game-streaming-sunshine-moonlight) | One-click PC game streaming to a ROG Ally / handheld (Windows) |
| [Claude Profile Switcher](https://github.com/PriyanshuGeTRekT/Claude-Code-Desktop-Switcher) | Several Claude desktop accounts at once (unofficial) (Win · Mac · Linux) |
| [AgentDeck](https://github.com/PriyanshuGeTRekT/AI-harness-Character-creator) | One GUI to configure your AI coding agents (Win · Mac · Linux) |
| [Clash Rekt Bot](https://github.com/PriyanshuGeTRekT/Clashofclans-REKTBOT) | Free Clash of Clans farming bot (Win · Mac · Linux) |
| [Warden](https://github.com/PriyanshuGeTRekT/warden-mac-safety-check-scam-shield) | Safety check + tech-support scam shield (macOS) |
| [Hearth](https://github.com/PriyanshuGeTRekT/hearth-simple-mac-for-seniors) | Simple big-button Mac for seniors (macOS) |
| [Mulligan](https://github.com/PriyanshuGeTRekT/mulligan-undo-deleted-files-mac) | Undo deleted files on Mac (macOS) |
| [MacMate](https://github.com/PriyanshuGeTRekT/macmate-macos-all-in-one-tool) | All-in-one menu bar app (macOS) |
| [LaneFuse](https://github.com/PriyanshuGeTRekT/use-wifi-and-ethernet-at-the-same-time) | Use Wi-Fi, Ethernet and phone data at the same time (Windows, macOS, Linux) |

Videos on the [GET REKT YouTube channel](https://www.youtube.com/channel/UCMAALSgiUMjkYTxhzrQhMsg).

## Contributing

Bug reports, ideas and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE) © 2026 PriyanshuGeTRekT
