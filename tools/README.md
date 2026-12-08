# Remaking the demo pages

The demo pages are still copies of the real CRM's screens. To refresh them after the CRM changes:

1. **Back up the CRM's local test database**, then fill it with the sample company. Stop the CRM's local server first.

   ```
   node tools/seed-demo.cjs "<path to the CRM checkout>" --wipe-local
   ```

   This writes only to the `.wrangler` folder of that checkout (the local test database). It never touches the live CRM.
   It prints the id of the job the demo opens (OK-412).

2. **Start the CRM locally** and start the receiver:

   ```
   node tools/capture-server.cjs
   ```

3. **Capture each screen.** In the browser tab showing the local CRM, at a desktop width, with the December
   decorations switched off, run this on each screen once it has finished loading:

   ```js
   await (await fetch('http://localhost:5192/snippet.js')).text().then(eval); await capture('<name>')
   ```

   | name | screen |
   | --- | --- |
   | `dashboard` | `/workspace/dashboard` (also run `await captureStyles()` here) |
   | `jobs` | `/jobs` |
   | `job` | `/jobs/<id of OK-412>` |
   | `job-activity` | `/jobs/<id>?tab=activity` |
   | `job-worksheet` | `/jobs/<id>?tab=work-order` |
   | `production` | `/workspace/production` |
   | `production-calendar` | the same page after pressing Roof Calendar |

   The captures land in `tools/raw/`, which is not committed.

4. **Build and check.**

   ```
   node tools/logo/make-logo.cjs
   node tools/build.cjs
   node tools/serve.cjs
   ```

   The first line makes the Xpert CRM logo and icons in `img/` from `tools/raw/logo/claimxperts-logo.png` (the X and
   the letters "pert" are cut from it, "CRM" is drawn beside them); it is only needed when the logo changes.
   The build gives every screen the demo's name (Xpert CRM, Xpert Roofing), logo and blue colour, and stops if a page
   still holds the real company's name or anything from the computer it was captured on (its address, its sign-in
   name, or an email address that is not a made-up one). Open http://localhost:5193 and click through before publishing.

5. **Put the CRM's local test database back** from the backup.

## The video tour

`video/xpert-crm-walkthrough.mp4` is the same demo as a 90-second film (the "Watch the Video" button, or any demo
address ending in `#video`). After the pages change, make it again:

```
node tools/video/make-video.cjs
```

It needs only Node and the Chrome on this computer. It clicks through the demo in a hidden Chrome window, saves the
frames, and `tools/video/encode.html` writes the .mp4 with the pointer and captions drawn on. The result lands in
`tools/raw/video/`; copy it to `video/xpert-crm-walkthrough.mp4`. `STILLS=1` then remakes `preview.jpg` and `video/poster.jpg`. The captions are the `CAPTIONS` list at the top of
`make-video.cjs`. `DRY=1` checks the click path without saving pictures; `ENCODE_ONLY=1` records again from saved frames.

Publishing is a push to `main`: GitHub Pages serves the repository as it is.
