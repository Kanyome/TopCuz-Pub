# TopCuz Pub: POS and Manager Dashboard

Static site. No build step. Data is stored in Supabase.

## Files
- `index.html`: splash screen (home page)
- `login.html`: staff sign-in (Erestine = cashier, Simeon = manager)
- `pos.html`: cashier POS (after cashier sign-in)
- `dashboard.html`: manager dashboard (manager sign-in only)

## 1. Put the files on GitHub (private repository)
1. On github.com, click **New repository**, name it `topcuz-pub-pos`, and set it to **Private**.
2. Click **Add file → Upload files**, drag in the four `.html` files and this README, then **Commit changes**.
   (Keep the files at the top level of the repository, not inside a folder.)

## 2. Deploy with Cloudflare Pages
1. Sign in at dash.cloudflare.com and go to **Workers & Pages → Create → Pages → Connect to Git**.
2. Authorise GitHub and choose the `topcuz-pub-pos` repository.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(leave empty)*
   - Build output directory: **/** (a single slash, or leave empty if the field is optional)
4. Click **Save and Deploy**. Cloudflare gives you an address such as `https://topcuz-pub-pos.pages.dev`.

Every later change: edit the file on GitHub and commit. Cloudflare redeploys automatically within about a minute.

## 3. Test
1. Open the Cloudflare address. The splash appears, then the login page.
2. Sign in as Erestine → she should reach the POS.
3. Sign out, then sign in as Simeon → he should reach the dashboard.
4. Make one sale and check it appears in the Supabase Table Editor (`pos_sales`).

## Supabase
Nothing changes. The site uses the project `jqugqtayhxphjdyariyu` with the publishable key. Never put the `service_role` key in these files.

## Security notes
- Keep the GitHub repository **private**. The staff PINs are in the page code.
- Anyone who opens the site can view its source, so the PINs are only a basic control (the Simple option).
- For real staff accounts later, move sign-in to Supabase Auth.
