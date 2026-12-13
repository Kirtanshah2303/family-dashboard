# Family money dashboard

A read-only page that shows the numbers from the finance planner Excel file: bank balance, this month's money, budget vs actual, goals, emergency fund, net worth, retirement and the to-do list. It works on any phone or computer and opens only with a password.

- **Dashboard:** https://kirtanshah2303.github.io/family-dashboard/
- **Update page:** https://kirtanshah2303.github.io/family-dashboard/update.html

---

## How it keeps the numbers private

- The numbers live in one file, `data.enc`. It is locked with the password (AES-256 encryption). Without the password it is scrambled text.
- The page unlocks it inside your own browser. The password is never sent anywhere.
- The Excel file **never** goes to GitHub. The update page reads it on your device and only gives you the locked file.
- This repository has a safety list (`.gitignore`) that blocks Excel and CSV files, but still: **only ever upload `data.enc`.**

---

## First time only

### 1. Make sure the website is switched on

Open **Settings → Pages** in this repository. It should say "Your site is live at https://kirtanshah2303.github.io/family-dashboard/".

Free GitHub accounts can only publish **public** repositories. If Pages says you need to upgrade or make the repository public:

1. Go to **Settings → General**, scroll to the bottom (**Danger Zone**), click **Change visibility → Make public**, and confirm.
2. Go back to **Settings → Pages**. Under **Branch**, pick **main** and **/ (root)**, and press **Save**.
3. Wait 1 to 2 minutes and refresh the page.

Making it public is safe here because only the locked `data.enc` is ever stored in it.

### 2. Choose a password

- Use **four random words**, like `mango-bicycle-river-lamp`. At least 10 characters.
- Write it down somewhere safe. **Nobody can recover it**, not even GitHub. (If it is lost, you just make a new `data.enc` with a new password. No data is lost.)
- Don't reuse your bank, email or GitHub password.

### 3. Put your numbers in

Follow **"Updating the numbers"** below. The dashboard shows "No data has been uploaded yet" until you do this once.

### 4. Set it up on phones (yours, your dad's)

1. Open https://kirtanshah2303.github.io/family-dashboard/ in the phone's browser.
2. Type the password and tick **Remember on this device**, then press **Open**.
3. Add it to the home screen so it opens like an app:
   - **iPhone (Safari):** Share button → **Add to Home Screen**.
   - **Android (Chrome):** ⋮ menu → **Add to Home screen**.

---

## Updating the numbers (about 2 minutes, whenever you like)

1. Update the Excel planner as usual (paste the phone export, change Quick Inputs) and **save it**.
2. Open the **update page**: https://kirtanshah2303.github.io/family-dashboard/update.html
3. **Pick your Excel file.** The page shows your bank balance and net worth so you can check it read the right file.
4. **Type the password twice** (the same one as before) and press **Make data.enc**. A small file called `data.enc` downloads.
5. Press **Open GitHub upload page** (or open this repository and click **Add file → Upload files**).
6. Drag `data.enc` onto the page and press the green **Commit changes** button. It replaces the old one.
7. Wait about a minute, then refresh the dashboard. "Updated …" at the bottom shows when the file was made.

This also works from a phone: open the update page in the browser, pick the Excel from Files, Drive or OneDrive, then upload on github.com (sign in first).

---

## Good to know

| Situation | What to do |
|---|---|
| Change the password | Make a new `data.enc` with the new password and upload it. The old password stops working at once. Tell your dad the new one. |
| Forgot the password | Make a new `data.enc` with a new password. Nothing is lost. |
| "That password didn't work" | Check caps and spaces. If you changed it recently, use the new one. |
| "Couldn't read that file" on the update page | Open the Excel file, save it once, and try again. |
| Dashboard still shows old numbers | Wait a minute and refresh. Check the **Actions** tab: the latest "pages build" should have a green tick. |
| Lost a phone with the password remembered | Change the password (above). |
| Hide the numbers on a shared device | Press **Lock** at the top right of the dashboard. |

The dashboard only reads. To change any number, change the Excel file and update.

---

## What's in this repository

| File | What it does |
|---|---|
| `index.html` | The dashboard. |
| `update.html` | Turns the Excel file into the locked `data.enc`, on your device. |
| `data.enc` | Your locked numbers (appears after your first update). |
| `js/extract.js` | Finds the numbers in the Excel file by their labels. |
| `js/crypto.js` | Locks and unlocks the data (AES-256-GCM, key from the password via PBKDF2-SHA256, 600,000 rounds). |
| `js/app.js`, `css/style.css` | Draws the dashboard. |
| `js/xlsx.mini.min.js` | SheetJS 0.18.5, reads Excel files in the browser. |

If the planner's sheets or labels are renamed in a future version, `js/extract.js` may need the new label names.
