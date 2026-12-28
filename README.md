# GitHub README Emoji Map

<a href="https://baylak-egypt.github.io/img.html?img=%E2%9A%92%EF%B8%8F"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-tools.gif" alt="⚒️" height="38" /></a>
<a href="https://baylak-egypt.github.io/img.html?img=%F0%9F%9A%80"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-rocket.gif" alt="🚀" height="38" /></a>
<a href="https://baylak-egypt.github.io/img.html?img=%F0%9F%99%82"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-smile.gif" alt="🙂" height="38" /></a>
<a href="https://baylak-egypt.github.io/img.html?img=%F0%9F%8E%AD"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-edvard-munch.gif" alt="🎭" height="38" /></a>
<a href="https://baylak-egypt.github.io/img.html?img=%E2%9A%99%EF%B8%8F"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-setting.gif" alt="⚙️" height="38" /></a>
<a href="https://baylak-egypt.github.io/img.html?img=%E2%9A%A1"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-thunder.gif" alt="⚡" height="38" /></a>
<a href="https://baylak-egypt.github.io/img.html?img=%E2%9A%BD"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/Fun%20Bouncing%20Sticker%20by%20Studio%20Neuhaus.gif" alt="⚽" height="38" /></a>



Use ready-made animated icons in your GitHub README via `?img=key` (or open them through `img.html`).


## Quick Usage
```markdown
[![ball](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-ball.gif)](https://baylak-egypt.github.io/img.html?img=⚽)
```
### OR

```markdown

<a href="https://baylak-egypt.github.io/img.html?img=%E2%9A%BD"><img src="https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/Fun%20Bouncing%20Sticker%20by%20Studio%20Neuhaus.gif" alt="⚽" height="38" /></a>
```



---

### SOURCECODE PROJECT AND HOW USE

Lightweight Google Apps Script web app that serves images and GIFs to GitHub READMEs via `?img=key` and includes a bilingual (`EN / AR`) admin panel backed by Google Sheets, automatic `Images` and `Stats` sheet creation, and per-key view tracking.

## Admin Panel Preview

<p align="center">
  <img width="1296" height="581" alt="Admin Panel Preview 1" src="https://github.com/user-attachments/assets/12b81cdf-c863-408c-b8ba-5fc18a5fa40d" />
</p>

<p align="center">
  <img width="1296" height="581" alt="Admin Panel Preview 2" src="https://github.com/user-attachments/assets/122c7aa9-49fd-478b-a747-67861b9df040" />
</p>

## One-Time Admin Registration (Captcha & 3 Actions)

On first deployment, opening the Web App URL presents a one-time math captcha. After solving it, the panel reveals your private `?admin=` link along with **3 action buttons**: **Copy Link**, **Save .txt**, and **Go to Admin**.

| Captcha Screen | After Solving (3 Action Buttons) |
| :---: | :---: |
| <img width="447" height="175" alt="Captcha Screen" src="https://github.com/user-attachments/assets/47097254-531b-4b08-bfaf-c4a275aa00d2" /> | <img width="464" height="295" alt="After Solving With 3 Buttons" src="https://github.com/user-attachments/assets/99f83564-bceb-4454-a284-efafce6b66df" /> |

## Features

* **Key-based Image Proxy (`?img=key`):** Serves direct image/GIF URLs or Google Drive file IDs with caching.

* **Bilingual Admin Panel (`EN / AR`):** Add, edit in-place, delete, preview thumbnails, copy Raw Links or README Markdown, clear cache, and rotate the admin token hash.

* **Auto-Provisioned Sheets:** Automatically creates `Images` (with a starter example) and `Stats` (for view counts) on first run.

* **One-Time Admin Claim:** First visit to an unclaimed deployment requires a math check to generate the secret `?admin=` link.

## How to Use (الاستخدام)

1. **Open your admin panel:** Visit your private `YOUR_WEB_APP_URL?admin=YOUR_HASH` link.

2. **Add or update an entry:** Enter a `key` (for example `wave`), choose `url` or `drive`, paste the URL or file ID, and save.

3. **Copy & embed in your README:** Use **Copy Link** to grab either the **Raw Link** or the **README Icon** snippet:

```
[![wave](YOUR_WEB_APP_URL?img=wave)](YOUR_WEB_APP_URL?img=wave)

```

4. **Track views:** Requests hitting `?img=key` increment the counter in `Stats` and appear in the **Views** column of the admin table.

## Self-Hosting & Setup (نقل الكود وتشغيله عندك)

1. **Create a Google Sheet:** Create a new spreadsheet and copy its `SHEET_ID` from the URL.

2. **Create the Apps Script project:** Open [Google Apps Script](https://script.google.com), paste your script code, and update `SHEET_ID`.

3. **Deploy as Web App:**

   * Click **Deploy > New deployment > Web app**.

   * Set **Execute as:** `Me`.

   * Set **Who has access:** `Anyone`.

4. **Claim admin access:** Open the deployed Web App URL once, solve the math verification, and save your `?admin=` URL and `.txt` backup privately.

5. **Update after code edits:** Whenever you modify the script, use **Deploy > Manage deployments > Edit > New version > Deploy**.

## Notes & Security

* Never commit your `?admin=` URL or hash to a public repository; use **Rotate Hash** if it is ever exposed.

* Click **Clear Cache** after manual edits made directly inside Google Sheets.

* GitHub's image proxy (Camo) caches README images, so live view increments may lag behind immediate page refreshes.

## Author & Support

Made By **BayLak - egypt**

* [Crypto Support](https://baylak-egypt.github.io/crypto.html#donate)

* [PayPal](https://www.paypal.com/paypalme/mohmmedahmed301)
