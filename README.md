# house
personal constructions project management web apps

House expense tracker: log expenses (labour, brick, rod, cement, sand, stone, other), see the total, a summary by category, and pie and bar charts.
Plain HTML/CSS/JS on GitHub Pages, with Supabase for login and data.

## One-time setup

1. **Supabase project**: create a free project at https://supabase.com.
2. **Table**: Dashboard > SQL Editor > paste [schema.sql](schema.sql) > Run.
3. **Your login**: Authentication > Users > Add user > Create new user (email + password, tick *Auto Confirm User*).
4. **Block strangers from signing up**: Authentication > Sign In / Providers > turn off *Allow new users to sign up*.
5. **Keys**: Project Settings > API: copy the Project URL and the **anon / publishable** key into [config.js](config.js).
   Never use the `service_role` / secret key: this repo is public.
6. **Publish**: push to GitHub, then repo Settings > Pages > Deploy from branch `main`, folder `/ (root)`.
   The site appears at https://rahmanziaur.github.io/house/.

## Run locally

Open `index.html` in a browser, or run `python -m http.server` in this folder and open http://localhost:8000.

## Notes

- Each login sees only its own expenses (row-level security). To share one list with family, log in with the same account.
- Free Supabase projects pause after about a week with no activity; open the dashboard and click *Restore* if that happens.
- To add a category, edit `CATEGORIES` at the top of [app.js](app.js).
