# nienie studio

[中文](README.md)

[Open nienie studio](https://blairlily2006-glitch.github.io/cuicui/) to make and squeeze a toy in your browser. Choose from 12 designs across desserts, fruit and animals, each with two variants. Color the parts, add decorations and brush on a wax shell.

The interface is in Chinese. [我的 DIY 作品](https://blairlily2006-glitch.github.io/cuicui/app/index.html#/collection) shows only your own creations in this browser on this site.

## Quick start

On the GitHub repository page, choose **Code → Download ZIP** and extract the whole archive. Don't run anything from inside the ZIP.

Start a local server as described below. Browsers may block JavaScript modules when you open `app/index.html` directly.

### Windows

Double-click **`start.bat`** in the project root. The game opens in your browser.

- Choose 「开始制作」 to make a toy or 「我的 DIY 作品」 to open your collection.
- Double-clicking `start.bat` again reopens the running game instead of starting a second server.
- If port 8765 is taken, the launcher tries the next ports and prints the new address.
- Close the launcher window to stop the server.

### macOS / Linux

Requires Python 3.7 or newer. From the project root, run:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory app
```

Then open <http://127.0.0.1:8765/>.

## How to play

- **Customize** individual parts, drag decorations onto the model, resize and rotate them, or undo and redo changes.
- **Brush on wax** and rotate the toy to reach its sides and back. Cover 80% of the body to cure the shell. Extra strokes can add thickness or change color. Each area counts once.
- **Save** a named toy before play or tap the heart during play. Open 「我的 DIY 作品」 to view, edit, recoat, squeeze, export a PNG or delete a toy. Your current finished but unsaved toy appears first. Save it before switching toys. Local and hosted copies have separate storage. Clearing site data removes your work.
- **Mouse / touch**: press and hold a toy to squeeze it.
- **Webcam gestures**: click the camera icon and allow access. Wait for tracking to load after the preview appears. Make a fist and open it to pick up the toy, aim your thumb where you want to squeeze, then close your hand slowly.

Video frames are processed locally in your browser and never uploaded. The runtime and model are bundled, so a local server works offline. Use HTTPS or a loopback address and grant camera access to both the browser and the site. Try a standalone browser if an embedded browser does not support camera access.

## Publish with GitHub Pages

The project is a static site, so GitHub Pages can host it as is. Friends can open the link on a phone and play with touch or the camera.

1. Go to **Settings → Pages** in the repository.
2. Under **Source**, choose **Deploy from a branch**, pick your branch and **/(root)**, then save.
3. After a minute or two the page shows a link like `https://<user>.github.io/<repo>/`.

The root `index.html` redirects to `app/`. [GitHub Pages docs](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Testing local changes on a phone

Put the phone and the computer on the same Wi-Fi. Mobile browsers only allow the camera over a trusted HTTPS connection, so you need a local certificate first.

1. Install [mkcert](https://github.com/FiloSottile/mkcert#installation) and find your computer's Wi-Fi IPv4 address. In `tools/mobile`, run (replace the example address with yours):

   ```sh
   mkcert -cert-file cert.pem -key-file key.pem 192.168.1.20
   ```

2. Run `mkcert -CAROOT` and install the public root certificate `rootCA.pem` from that folder on your test phone, then trust it. Keep the private key on your computer. [Mobile setup](https://github.com/FiloSottile/mkcert#mobile-devices)
3. In `tools/mobile`, run `python3 phone_server.py`, or double-click `tools/mobile/start-phone.bat` on Windows. Open the address it prints on your phone (port `8443` by default). Allow private-network access if your firewall asks.

Certificate files (`*.pem`) are excluded by `.gitignore`.

## Project structure

```text
.
├── start.bat                 One-click launcher for Windows
├── index.html                GitHub Pages entry, redirects to app/
├── app/                      The game itself (deploy this folder)
│   ├── index.html            Game page
│   ├── style.css
│   ├── gesture-debug.html    Standalone hand-tracking diagnostics page
│   ├── src/
│   │   ├── main.js           Squeeze scene, reset and main loop
│   │   ├── studio/           DIY designs, creation flow and collection
│   │   ├── feedback.js       Sound and vibration feedback
│   │   ├── framing.js        Camera framing
│   │   ├── input/            Mouse, touch, keyboard and webcam gestures
│   │   ├── physics/          Pressing, soft-body mesh, clay, wax shell and materials
│   │   └── toys/             Legacy models for standalone previews and tests
│   ├── previews/             Standalone single-file model previews (apple, osmanthus)
│   └── vendor/               Three.js, Lucide, MediaPipe and the hand landmark model
├── assets/                   Art and modeling sources (not loaded by the game)
│   ├── thumbnails/           Toy thumbnails
│   ├── apple/                Apple slice GLB and concept art
│   ├── osmanthus/            Osmanthus GLB and reference images
│   │   └── modeling/         Python modeling pipeline and preview-page sources
│   └── seal/                 Seal candy reference image
├── tools/
│   ├── local_server.ps1      Local server used by start.bat
│   └── mobile/               HTTPS server for testing on a phone
└── tests/                    Physics and model regression tests
```

## Development

### Changing toys

See [`app/src/studio/models.js`](app/src/studio/models.js) for DIY designs and variants, and [`app/src/studio/studio.js`](app/src/studio/studio.js) for the creation flow and collection.

To tune hand tracking, open [`app/gesture-debug.html`](app/gesture-debug.html) through the local server.

### Model previews

- [`app/previews/osmanthus.html`](app/previews/osmanthus.html): standalone osmanthus preview. Generated by the modeling script; don't edit it by hand.
- [`app/previews/apple-model.html`](app/previews/apple-model.html): a single-file apple preview you can download and open on its own.
- [`app/src/toys/apple/preview.html`](app/src/toys/apple/preview.html): the development version of the apple preview. It loads the game's source files directly, so a refresh shows the current model and materials.

### Updating the workbench

The site serves the committed `app/src/studio/workbench.js`. Run `npm ci` once, then `npm run build` after editing models, views, input or physics scripts. Commit the generated file with the sources. Use `npm run check:build` to check for stale output.

### Running tests

Requires Node.js (20 or newer recommended); there are no dependencies to install. From the project root:

```sh
npm test
```

or simply `node --test`. The tests cover the soft-body physics, apple stretching, tomato skin shards and the osmanthus model.

### Rebuilding the osmanthus model

`assets/osmanthus/osmanthus.glb` and `app/previews/osmanthus.html` are already built. Rebuild only after changing the modeling sources. From the project root:

```sh
python3 -m pip install -r assets/osmanthus/modeling/requirements.txt
python3 assets/osmanthus/modeling/build.py
```

- A rebuild updates both the GLB and the preview page.
- If you only changed shaders or preview logic, add `--viewer-only` to reuse the existing GLB.
- On Windows you can use `py -3` instead of `python3`.
- The model's label text needs a Chinese font. By default the script looks for the Windows Kaiti fonts (`STKAITI.TTF`, `simkai.ttf`). Otherwise set the `CUIPI_FONT` environment variable to the full path of a Chinese font file before running.

## License

Released under the [MIT License](LICENSE). Third-party components in `app/vendor/` keep their own licenses, listed below.

## Third-party components

- **Three.js r160 (0.160.0)** and RoomEnvironment, MIT License. [Bundled license](app/vendor/three-r160/LICENSE) · [Upstream](https://github.com/mrdoob/three.js/tree/r160)
- **Lucide** icons. [Bundled license](app/vendor/lucide/LICENSE)
- **MediaPipe Tasks Vision 0.10.14** and Hand Landmarker (float16, version 1) load from this site on demand under Apache License 2.0. [Runtime license](app/vendor/mediapipe-0.10.14/LICENSE) · [Model license](app/vendor/hand-landmarker/LICENSE) · [Model card](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full)
