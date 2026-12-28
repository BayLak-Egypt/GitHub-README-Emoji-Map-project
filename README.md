[![⚒️](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-tools.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%E2%9A%92%EF%B8%8F)[![🚀](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-rocket.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%F0%9F%9A%80)[![🙂](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-smile.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%F0%9F%99%82)[![🎭](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-edvard-munch.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%F0%9F%8E%AD)[![⚙️](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-setting.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%E2%9A%99%EF%B8%8F)[![⚡](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-thunder.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%E2%9A%A1)[![⚽](https://raw.githubusercontent.com/BayLak-Egypt/baylak-egypt.github.io/refs/heads/main/img/icons8-ball.gif)](https://script.google.com/macros/s/AKfycbz_slFtosDWxEeI4xLb2uk3cs0hjqe73Ij5v5Ky41T7spoyG2N-LpI1TPhe0SRHvn3f/exec?img=%E2%9A%BD)

# GitHub README Emoji Map
<img width="1296" height="581" alt="image" src="https://github.com/user-attachments/assets/12b81cdf-c863-408c-b8ba-5fc18a5fa40d" />


<img width="1296" height="581" alt="image" src="https://github.com/user-attachments/assets/122c7aa9-49fd-478b-a747-67861b9df040" />


Lightweight Google Apps Script web app that serves images and GIFs to GitHub READMEs via `?img=key` and includes a bilingual (`EN / AR`) admin panel backed by Google Sheets.

## Quick Setup (3 Steps)

1. **Create the Sheet & Code**
   - Open Google Apps Script and paste `main.gs` (make sure `SHEET_ID` match your spreadsheet).
2. **Deploy as Web App**
   - Click **Deploy > New deployment > Web app**.
   - Set **Execute as:** `Me`, **Who has access:** `Anyone`.
3. **Register & Manage**
   - Open your Web App URL once to complete the one-time math check and get your `?admin=` link.
   - Add or edit keys in the panel, then click **Copy Link** to copy either the **Raw Link** or the **README Icon** Markdown.

## Usage in README

```markdown
[![wave](YOUR_WEB_APP_URL?img=wave)](YOUR_WEB_APP_URL?img=wave)
```

## Notes

- Editing a row updates it in place; `ID` reflects the actual sheet row number.
- Click **Clear Cache** after manual edits made directly inside Google Sheets.
- Never publish your secret `?admin=` URL inside a public repository.

## Author & Support

Made By **BayLak - egypt**

- [Crypto Support](https://baylak-egypt.github.io/crypto.html#donate)
- [PayPal](https://www.paypal.com/paypalme/mohmmedahmed301)
