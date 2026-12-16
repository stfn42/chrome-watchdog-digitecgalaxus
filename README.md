# Marketplace Watchdog for Digitec/Galaxus

![build](https://github.com/stfn42/chrome-watchdog-digitecgalaxus/actions/workflows/build.yml/badge.svg)

A small Chrome extension that adds a panel to product pages on digitec.ch and
galaxus.ch. It tells you who is actually selling the item, how the current price
compares to the shop's own recorded price history, and whether the delivery
estimate looks shaky.

![Marketplace Watchdog on a Galaxus product page](screenshot.png)

## Install

Install from the
[Chrome Web Store](https://chromewebstore.google.com/detail/fddbdljngpemobjllobmjggcdjjogccc).

Or load it from source:

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on Developer mode.
3. Click "Load unpacked" and select this folder.

Open any product page on digitec.ch or galaxus.ch and the panel appears under
the price. There is no build step to run it this way; the extension is plain
JavaScript with no dependencies.

## What it flags

- Whether the item is sold by Digitec/Galaxus directly or by a third-party
  marketplace seller.
- Price increases measured against the shop's own price history: the last
  recorded price, the 3-month median ("typical") price, the 30-day low, and the
  low across the whole recorded window.
- Delivery that is far out, open-ended, or quoted as a suspiciously wide date
  range.
- The combination of an inflated price and uncertain delivery, which tends to
  show up together on the worst listings.

Amber means "worth a look". Red means the increase or delay is large.

## FAQ

**What problem is this for?**
Marketplace listings on these sites sometimes sit at prices far above what the
product normally costs, occasionally paired with a vague, weeks-out delivery
date. The shops already publish the price history and delivery estimate; this
just puts them together and points it out.

**Where does the data come from?**
The page itself and the same price-history request the site makes for its own
price-trend chart. Nothing is sent to any third-party server, and it doesn't
track you.

**Does it work when I click between products without reloading?**
Yes. The sites are single-page apps, so the panel updates when you switch
products or offers.

**Which languages does it support?**
The four that the Swiss sites (digitec.ch, galaxus.ch) use. The panel follows
the language the page is shown in, not your browser's language, and falls back
to English for anything else.

| Language | Translation |
| --- | --- |
| 🇬🇧 English | Human-reviewed |
| 🇩🇪 German | Human-reviewed |
| 🇫🇷 French | AI-translated, not yet checked by a native speaker |
| 🇮🇹 Italian | AI-translated, not yet checked by a native speaker |

## Contributing

Issues and pull requests are welcome. All the logic lives in `content.js`;
`manifest.json` and `icons/` are the rest. To try a change, edit the files and
reload the extension from `chrome://extensions`.

## Releasing

Bump `version` in `manifest.json`, then push a matching tag:

```sh
git tag v0.1.1 && git push origin v0.1.1
```

CI runs the tests, attaches the ZIP to a GitHub release, and uploads it to the
Chrome Web Store, where it is submitted for review. It goes live once Google
approves it.

## Disclaimer

Best effort, no guarantees that this won't break. It relies on undocumented
internals of the Digitec/Galaxus website, so a redesign or backend change can
stop it working or make it show nothing. It is not affiliated with, endorsed by,
or connected to Digitec Galaxus AG.

## License

Apache 2.0. See [LICENSE](LICENSE).
