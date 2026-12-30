# Concrete Cost Estimator

A homeowner-facing ballpark estimator for concrete contractors. It asks about the project in 4 short steps, collects contact details, then shows a price **range** with a line-item breakdown. The lead and the full estimate are emailed to the contractor, sent to a lead dashboard, or both.

It's one HTML file (`index.html`) plus one settings file (`config.json`). Each contractor gets their own copy of `config.json`. Nobody edits the code.

The page draws the customer's own job as they answer: the lot, the slab to scale, a cutaway of the layers. The same idea runs through four more estimators in this repo: [fence, roof, septic and remodel](#fence-roof-septic-and-remodel-estimators).

```
index.html           the estimator (HTML, CSS and JS in one file)
config.json          business info, colors, service ZIPs, and every price
cost.html            price guide for search engines and AI assistants (generated, don't edit)
kit/                 shared look and drawing code. build-seo.mjs copies it into index.html
kit/stage.js, scenes.js, parts.js, three.js   the 3D scale models (loaded after the page; optional)
kit/rooms.js         the furnished rooms, loaded only by the remodel estimator
kit/builds.js        barns, shops, additions and golf rooms, loaded only when one is picked
kit/photos/          option photos and the large pictures, rendered from the same models by tools/photos.html
kit/photos/small/    phone-size copies of the same pictures
tools/build-seo.mjs  writes cost.html and the search details in index.html from config.json
fence/ roof/ septic/ remodel/   the other estimators, each with its own config.json
tools.html           one page showing all five, for sales calls (generated)
tools/build-trades.mjs  writes the pages in those folders and tools.html
embed-example.html   shows the estimator dropped into an existing website
tests/               node --test tests/*.mjs
```

> **Every price in `config.json` is a PLACEHOLDER.** They are set near published Northeast Ohio prices ([PRICES.md](PRICES.md)). Replace them all with the contractor's real numbers before going live.

---

## Editing `config.json` (for the contractor)

Open `config.json` in any text editor. Change the numbers, keep the punctuation. A missing comma or quote stops the page loading. If that happens, the page shows exactly what's wrong. Paste the file into [jsonlint.com](https://jsonlint.com) to find a typo quickly. Lines starting with `"_note"` are explanations and can be left alone.

| Section | What to change |
|---|---|
| `business` | Name, phone, email, website, address, license line. `logoUrl` is optional; use a link to a PNG or SVG, or leave it blank to show the name. `logoWithName: true` shows both. The Flaherty demos use one mark, recolored to each estimator by `tools/logo.py`. |
| `branding` | `primary` (buttons and headings), `primaryDark` (hover), `accent` (highlights). Use 6-digit hex codes like `#1e3a5f`. |
| `serviceArea.zips` | ZIP codes you serve. Requests from other ZIPs still come through, flagged as "outside service area". |
| `lead.endpoint` | Where leads go. See **Getting leads by email** below. Empty means demo mode. |
| `lead.hubEndpoint` | Optional. Also sends each lead to the lead dashboard. See **Sending leads to the dashboard** below. |
| `lead.smsConsentText` | Wording next to the box a homeowner ticks to get texts. Only shown when `hubEndpoint` is set. |
| `seo` | Service area name, typical job sizes and `indexable`. See **Search engines and AI assistants** below. |
| `lead.allowPhotos` | `true` lets homeowners attach up to `maxPhotos` photos. Set it to `false` if your form plan doesn't accept file uploads. |
| `lead.bookingUrl` | Optional scheduling link. Empty means "Book a free on-site estimate" emails you a visit request instead. |
| `projectTypes.*.basePerSqFt` | **Your installed cost per sq ft with a broom finish**, by thickness (`"4"`, `"5"`, `"6"`). `thicknessOptions` controls which thicknesses are offered, and `defaultThickness` picks the starting one. |
| `projectTypes.steps` | Priced per step, per foot of width (`pricePerStepPerFootWidth`). |
| `projectTypes.*.permit` | `fee` adds a permit line (passed through, no markup). `note` shows under the estimate. The apron includes a placeholder city permit. |
| `finishes` | `perSqFt` upcharge for each finish. `multiplier` scales the base concrete price instead if you prefer (1 = no change). |
| `tearOut` | Removal cost per sq ft for concrete and asphalt, plus `disposalPerSqFt`. |
| `reinforcement` | Fiber, wire mesh and rebar, per sq ft. |
| `base` | Gravel base and grading, per sq ft. |
| `access` | `surchargePct` (e.g. wheelbarrow-only adds 18%) or `flat` (e.g. $950 pump truck). |
| `addOns` | `type` is `perSqFt`, `perLinearFt` or `each`, and `price` is the price per unit. |
| `pricing` | `wasteFactorPct`, `overheadPct`, `profitPct`, `contingencyPct`, `minimumJob`; `range` (how far below and above the estimate the range goes, and what to round to); `seasonal` (cold-weather months and surcharge); `salesTax`. |

**How the math works**
- Concrete gets the waste factor.
- Every cost line is then multiplied by (1 + overhead) × (1 + profit) × (1 + contingency), so homeowners see all-in prices and never see your margin.
- Permits and tax are added at cost.
- If the total is below `minimumJob`, a "minimum job charge" line tops it up.
- The range is the total minus `range.lowPct` to plus `range.highPct`, rounded to `range.roundTo`.

**Cold weather (Nov–Mar by default).** If the homeowner picks "ASAP" during a cold month, or every month in their "1–3 months" window is cold, the surcharge becomes its own line. If only some of those months are cold, it raises only the top of the range. "Just researching" gets a note.

**Sales tax** is off by default. In Ohio, concrete work on a home is generally a real-property improvement: the contractor pays sales tax on materials and doesn't charge the homeowner. Ask your accountant before turning it on.

After editing, open the estimator and run through one project to check the numbers look right.

---

## Getting leads by email

1. Create a free form at [formspree.io](https://formspree.io), or another service that accepts form posts such as Basin or Getform.
2. Copy its endpoint URL (for example `https://formspree.io/f/abcdwxyz`) into `lead.endpoint`.
3. Submit a test estimate. The first submission may ask you to confirm your email.

Each lead email includes the homeowner's name, phone, email, address, ZIP (flagged if outside your area), timeline, every project choice, every line item, the range shown, a reference code, and the page it came from. Photos arrive as attachments.

**Photos need a plan that accepts file uploads.** Formspree's free plan doesn't. Either upgrade, or set `lead.allowPhotos` to `false`.

Nothing personal ever goes in the page URL: details are only sent by secure POST. A hidden honeypot field filters out simple spam bots.

**Demo mode.** With both `lead.endpoint` and `lead.hubEndpoint` empty, nothing is sent. A banner says so, and the results page has a "see the email the contractor would receive" section, which is handy for sales demos.

---

## Sending leads to the dashboard

The [intake portal](https://github.com/jamesrflaherty-bit/agency-intake-portal) can act as a lead dashboard. It alerts the contractor by email and text right away, sends the homeowner their range, follows up, asks for a review after the job, and emails a monthly report.

1. In the portal's config, add this estimator's address (for example `https://acme-estimator.netlify.app`) to `estimator.allowedOrigins`.
2. Here, set `lead.hubEndpoint` to `https://YOUR-HUB/api/estimator-lead`.
3. Submit a test estimate and check that it shows up in the dashboard.

You can use `endpoint`, `hubEndpoint`, or both. With both, the homeowner sees a success message if either one got the lead. Photos only go to `endpoint`, so the photo upload is hidden when `hubEndpoint` is used alone.

Homeowners only get texts if they tick the box. It starts unticked, and they can get their estimate without it.

---

## Search engines and AI assistants

Most AI assistants don't run JavaScript, so on its own the estimator looks blank to them. `tools/build-seo.mjs` writes plain HTML they can read: a short summary under the estimator, business details, and `cost.html`, a price guide priced by the same engine.

**Run it after any change to `config.json`**, then upload the changed files:
```
node tools/build-seo.mjs
```

- Set `seo.siteUrl` to the estimator's address, `seo.areaName` to the area served, and `seo.pricesAsOf` to the month you last checked your prices.
- `seo.examples` are the job sizes shown in the guide.
- Leave `seo.indexable` as `false` until the prices and business details are real. Until then the pages tell search engines to stay away, and the guide is labeled as a demo.
- The guide shows typical ranges without asking for contact details. If you'd rather keep all prices behind the form, set `seo.costGuide` to `false`, run the command again, and delete `cost.html`.
- These pages describe one business. If you host several contractors from one folder with `?config=`, only the one in `config.json` gets them. Give a contractor their own copy if they want to be found in search.

---

## Putting it on a website

The estimator needs to be **hosted somewhere**. Browsers won't let a page opened straight from your computer read `config.json`. Any static host works, for example:
- **Netlify Drop**: drag the folder onto app.netlify.com/drop.
- **GitHub Pages.**
- The contractor's own web host: upload the folder.

To preview locally, run `python3 -m http.server` in this folder and open http://localhost:8000.

### Option A: iframe (works everywhere)
```html
<iframe src="https://YOUR-HOST/estimator/" title="Concrete cost estimator"
        style="width:100%;min-height:1100px;border:0"></iframe>
```

### Option B: auto-resizing embed (recommended)
Paste this where the estimator should appear: a WordPress "Custom HTML" block, a Squarespace code block, or Wix "Embed code". It resizes to fit each step, so there are no inner scrollbars.
```html
<div id="concrete-estimator"></div>
<script>
(function () {
  var src = "https://YOUR-HOST/estimator/";
  var box = document.getElementById("concrete-estimator");
  var f = document.createElement("iframe");
  f.src = src; f.title = "Concrete cost estimator";
  f.style.cssText = "display:block;width:100%;min-height:720px;border:0";
  box.appendChild(f);
  window.addEventListener("message", function (e) {
    if (e.source !== f.contentWindow || !e.data || e.data.type !== "concrete-estimator") return;
    if (e.data.height) f.style.height = e.data.height + "px";
    if (e.data.scrollToTop) box.scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
</script>
```
See `embed-example.html` for a working page.

### Hosting several contractors from one place
Put each contractor's settings next to `index.html` as its own file, e.g. `acme.json`, and link to `index.html?config=acme.json`. Only same-folder `.json` filenames are allowed.

### No separate config file
If a host can't serve two files, paste the contents of `config.json` into the `<script id="estimator-config" type="application/json">` tag described near the bottom of `index.html`.

---

`pricing.tiers` is optional. It shows the same job from a local crew, a mid-size company and a big company, by multiplying the estimate. The numbers are rules of thumb, so set them yourself or delete the block to hide it.

## Fence, roof, septic and remodel estimators

Each folder is a full estimator with its own `config.json` (prices, colors, ZIPs, lead settings) and `trade.js` (questions, price rules, drawings). They share `kit/`, so **upload the trade's folder and `kit/` side by side**.

| Folder | What the customer sees | Main price settings |
|---|---|---|
| `fence/` | Their yard from above with each side measured, then the fence to scale | `prices.styles.*.perFoot` by height, gates, slope, removal |
| `roof/` | Their house at its real size, pitch and stories, then the roof layers | `prices.materials.*.perSquare`, tear-off, ice barrier, decking |
| `septic/` | Their system cut open: tank, sludge, buried lids, field | `prices.pump` by tank size, digging, hose, inspection, riser |
| `remodel/` | A house to pick a room from, then their kitchen, bathroom or basement, furnished. Also barns and shops, additions and golf simulators. Tapping cabinets, counters or the floor changes them | `prices.kitchen`, `bath`, `basement`, `barn`, `addition`, `golf`, `cabinets.*.perFoot`, `counters.*.perSqFt`, `floors.*.perSqFt` |

`lead`, `serviceArea`, `branding` and `pricing` work the same as the concrete estimator. Leave `lead.endpoint` and `lead.hubEndpoint` empty for demo mode. After changing a config, `trade.js` or anything in `kit/`, run both:

```
node tools/build-seo.mjs
node tools/build-trades.mjs
```

When embedded, the header and headline are left out, since the host page has its own. To embed one, use the snippet in Option B with the folder's address. **All prices are placeholders** and the pages tell search engines not to list them until `seo.indexable` is `true`.

## Pitching with the demo
- Rename `business.name` to the prospect's company and set `branding.primary` to their brand color. Then the demo looks like theirs.
- Walk through a replacement driveway with stamped + colored concrete and pump access. It shows off the line items.
- Show the demo email at the bottom of the results: "this is what lands in your inbox, with the lead already qualified."
- Then ask for their real numbers.

## Scale models

Next to the questions, customers see a 3D model of their own job. It loads after the page is ready to use (about 160 KB compressed, once). If a computer is too slow for 3D, is saving data, or the files are missing, the flat drawing shows instead and nothing else changes.

- Upload the whole `kit/` folder next to `index.html`. Without it the concrete estimator still works, with flat drawings.
- `kit/three.js` is a trimmed copy of three.js 0.180 (MIT license).
- The models are pictures only. They never affect a price or a lead.
