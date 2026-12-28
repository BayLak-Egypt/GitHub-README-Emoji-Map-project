[![ball](https://script.google.com/macros/s/AKfycbwjvHA15jH50ivo699SipkXggGG8m2RU_FmVoNn62Audmr9a6lju2ZyQpou3IMpOAusAg/exec?img=ball)](https://script.google.com/macros/s/AKfycbwjvHA15jH50ivo699SipkXggGG8m2RU_FmVoNn62Audmr9a6lju2ZyQpou3IMpOAusAg/exec?img=ball)

# GitHub README Emoji Map

Lightweight Google Apps Script web app that serves images and GIFs to GitHub READMEs via `?img=key` and includes a bilingual (`EN / AR`) admin panel backed by Google Sheets.

## Quick Setup (3 Steps)

1. **Create the Sheet & Code**
   - Open Google Apps Script and paste `main.gs` (make sure `SHEET_ID` and `SHEET_NAME` match your spreadsheet).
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
