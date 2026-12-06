<div align="center">

# 🏠 House Expenses

**A simple, private expense tracker for building a house.**
Log every taka spent on labour and materials, see where the money goes, and export reports.

[![Live site](https://img.shields.io/badge/Live-rahmanziaur.github.io%2Fhouse-2f6fdf?style=for-the-badge&logo=github)](https://rahmanziaur.github.io/house/)

![HTML](https://img.shields.io/badge/HTML-E34F26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white)
![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-222222?logo=githubpages&logoColor=white)
![No build step](https://img.shields.io/badge/build-none-lightgrey)

<img src="screenshots/dashboard.png" alt="Dashboard: add-expense form, CSV import, total spent and a pie chart with spending by category" width="820">

</div>

---

## 📋 Contents

- [Why](#-why)
- [Features](#-features)
- [Screenshots](#-screenshots)
- [How it works](#-how-it-works)
- [Setup](#-setup)
- [Install on Android](#-install-on-android)
- [Using the app](#-using-the-app)
- [CSV format](#-csv-format)
- [Security](#-security)
- [Project structure](#-project-structure)
- [Notes and limits](#-notes-and-limits)

---

## 💡 Why

Building a house in the village means many small payments: masons and helpers, bricks, rod, cement, sand, stone chips, tiles, transport…
Paper notes and chat messages get lost. This app keeps every expense in one place, available from any phone or computer, and shows at a glance how much has gone where.

## ✨ Features

| | Feature | Details |
|---|---|---|
| 🔐 | **Login** | Email and password via Supabase Auth. Sign-up is closed; only accounts the owner creates can log in. |
| ➕ | **Add expenses** | Date, category, amount (৳) and description. A minus amount records a refund. |
| 🏷️ | **Custom categories** | Built-in: Labour, Brick, Rod, Cement, Sand, Stone. Pick **Other** to name a new one (e.g. *Tiles*, *Electrical*); it is then listed for future entries. |
| ✏️ | **Edit and delete** | Edit any entry in place; delete one, or tick several and delete them together. |
| 📊 | **Summary and charts** | Total spent, amount and share per category, a pie chart and bars. |
| 🔎 | **Filter** | Show one or several categories at once, with item count and total. |
| 📄 | **Export PDF** | Print-ready report of the filtered list via the browser's *Save as PDF*. |
| 📗 | **Export Excel** | CSV file that opens in Excel, with ৳ and Bangla text intact and a total row. |
| 📥 | **Import CSV** | Add many expenses from a spreadsheet, with a preview, skipped-line report and duplicate warning. |
| 📱 | **Android app** | Install from Chrome to the home screen; opens full screen with its own icon and updates itself. |
| 🔢 | **Amount in Bangla words** | Typing `112304` shows **১ লক্ষ ১২ হাজার ৩ শত ৪ টাকা** under the field, so a missing or extra digit is easy to spot. |

## 🖼️ Screenshots

<table>
  <tr>
    <td width="50%"><b>Filter by several categories, select and delete</b><br><img src="screenshots/list.png" alt="Expenses list filtered to Labour and Brick, one row selected, Delete selected button"></td>
    <td width="50%"><b>Import from CSV with preview</b><br><img src="screenshots/import.png" alt="CSV import preview: 4 expenses ready to add, 1 line skipped for an invalid date"></td>
  </tr>
  <tr>
    <td><b>Edit an expense</b><br><img src="screenshots/edit.png" alt="Edit expense form with Save changes and Cancel buttons"></td>
    <td><b>Login</b><br><img src="screenshots/login.png" alt="Login form with email and password"></td>
  </tr>
</table>

<sub>Screenshots use sample data.</sub>

## ⚙️ How it works

```mermaid
flowchart LR
    U["📱 Browser<br/>(phone or PC)"] -->|"loads HTML, CSS, JS"| P["GitHub Pages<br/>rahmanziaur.github.io/house"]
    U -->|"login + read/write expenses<br/>(publishable key)"| S[("Supabase<br/>Auth + Postgres")]
    S -->|"row-level security:<br/>only your own rows"| U
```

- **Front end:** plain HTML, CSS and JavaScript. No framework, no build step, no npm.
- **Back end:** [Supabase](https://supabase.com) for login and a Postgres `expenses` table.
- **Charts:** drawn with CSS (`conic-gradient` pie and bar widths), so no chart library is needed.
- **Hosting:** GitHub Pages serves the files straight from the `main` branch.

## 🚀 Setup

> Already done for the live site. These steps are for a fresh copy.

1. **Create a Supabase project** (free) at [supabase.com](https://supabase.com).
2. **Create the table**: *SQL Editor → New query*, paste [`schema.sql`](schema.sql), click **Run**.
3. **Create your login**: *Authentication → Users → Add user → Create new user*, tick **Auto Confirm User**.
4. **Close public sign-up**: *Authentication → Sign In / Providers* → turn off **Allow new users to sign up**.
5. **Connect the app**: copy the *Project URL* and the **publishable / anon** key from *Project Settings → API* into [`config.js`](config.js).
6. **Publish**: push to GitHub, then *Settings → Pages → Deploy from a branch → `main` / `(root)`*.

**Run locally:**

```bash
python -m http.server 8000
# open http://localhost:8000
```

## 📲 Install on Android

The site is a Progressive Web App (PWA), so it installs straight from Chrome, with no Play Store and no APK.

1. Open **https://rahmanziaur.github.io/house/** in **Chrome** on the phone.
2. Tap **Install app** in the top bar, or Chrome's **⋮ menu → Install app** (on some phones: *Add to Home screen → Install*).
3. Open **House** from the home screen and log in once; you stay logged in.

The app always loads the latest version when online, so every update on GitHub reaches the phone automatically.
It needs internet to read and save expenses.

<details>
<summary>Need a real APK file (e.g. to share or for the Play Store)?</summary>

Go to [pwabuilder.com](https://www.pwabuilder.com), enter `https://rahmanziaur.github.io/house/`, choose **Android → Generate package**.
It wraps this same web app in a signed APK/AAB (Trusted Web Activity). Keep the signing key it gives you safe; you need it for every update.
</details>

## 🧭 Using the app

| To… | Do this |
|---|---|
| Add an expense | Fill in the form at the top and click **Add**. |
| Add a new category | Choose **Other**, type the new name, then add. |
| Fix a mistake | Click **Edit** on the row, change it, click **Save changes**. |
| Delete many | Tick the rows (or the header box for all shown), click **Delete selected**. |
| See some categories only | Open **Show:** and tick the categories; **Show all** resets. |
| Get a report | Filter if needed, then **Export PDF** or **Export Excel**. |
| Bulk add | **Import from CSV** → choose file → check the preview → **Add N expenses**. |

## 📑 CSV format

The same layout that **Export Excel** produces, so an exported file can be edited and imported back.

```csv
Date,Category,Description,Amount
2026-12-05,Labour,"Mason and 2 helpers, 3 days",13500
06/12/2026,Cement,40 bags,"22,400"
07/12/2026,Paint,Primer 4 gallons,6400
```

- **Date:** `2026-12-31` or `31/12/2026` (day first).
- **Category:** any name; matched to existing ones ignoring capitals. Empty means *Other*.
- **Amount:** any number except 0; `৳`, `Tk` and thousands commas are allowed. A **minus** amount is a refund or returned money and reduces the total.
- Bad lines are listed and skipped; the rest are added in one go (all or nothing).
- From Excel, use *Save As → CSV UTF-8* to keep Bangla text.

## 🔒 Security

- The repository is **public**. `config.js` contains only the Supabase **publishable** key, which is designed to be public.
- Data is protected by **row-level security** in [`schema.sql`](schema.sql): a logged-in user can read, add, edit and delete only their own rows; visitors who are not logged in see nothing.
- Public sign-up is turned off in Supabase, so strangers cannot create accounts.
- ⚠️ Never put the Supabase `service_role` / secret key in this repository.

## 🗂️ Project structure

```
house/
├── index.html      # page layout: login, add/edit form, import, summary, list
├── style.css       # styles, including print layout for PDF export
├── app.js          # all app logic: auth, CRUD, charts, filter, export, import
├── config.js       # Supabase project URL + publishable key
├── schema.sql      # expenses table + row-level security policies
├── manifest.webmanifest  # app name, icons, colours for installing on Android
├── sw.js           # service worker: makes the site installable (network first, never caches data)
├── icons/          # app icons
└── screenshots/    # images for this README
```

## 📝 Notes and limits

- Each login sees only its own expenses; to share one list with family, use the same account.
- Free Supabase projects pause after about a week without use; open the Supabase dashboard and click **Restore**.
- The app loads up to 1,000 expenses (Supabase's default per request).
- After an update, if the page looks old, press **Ctrl + F5** once.

## 📄 License

See [LICENSE](LICENSE).
