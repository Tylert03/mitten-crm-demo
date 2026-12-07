# Mitten CRM demo

A look at Mitten CRM for roofing companies. Live at https://tylert03.github.io/mitten-crm-demo/

The pages are the CRM's real screens, captured as still pages and filled with a made-up company. Every customer,
address, phone number and claim number is invented. Nothing is saved and nothing is sent anywhere.

What opens in the demo:

- Dashboard
- Job Pipeline
- One job file (Overview, Activity, Contract Worksheet)
- Production (Trade Board, Roof Calendar)

Everything else in the menus shows a short card on what it does and a "Request a Walkthrough" button. That is on
purpose: the demo shows enough to see how the CRM works, and the rest is shown live.

## Files

- `index.html`, `jobs.html`, `job*.html`, `production*.html`: the captured screens. Made by `tools/build.cjs`; do not edit by hand.
- `css/crm.css`: the CRM's own styles, as captured. `css/demo.css` and `demo.js`: the tour bar, the locked-feature cards and the links between pages.
- `tools/`: how the pages are made. See `tools/README.md`.
