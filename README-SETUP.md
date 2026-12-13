# madeatblur® — Setup (Single-Site Admin on Cloudflare Pages)

Folder layout
  index.html                 public website + integrated admin login/upload
  css/style.css              website styles
  js/projects.js             sample projects (shown until real projects are saved)
  js/main.js                 renders Works + filters
  js/effects.js              animations, cursor, loader
  js/edit.js, css/edit.css   admin login modal & project upload mode (loaded only when needed)
  design-system.html         style guide (css/design-system.css, js/design-system.js)
  functions/                 backend: api/login, api/logout, api/projects, api/upload, media/ (R2)
  assets/, img/              logo files, optional static images

## 1. Create storage (Cloudflare dashboard, free tier)
- R2 Object Storage -> Create bucket, e.g. "madeatblur-images"
- Workers & Pages -> KV -> Create namespace, e.g. "madeatblur-data"

## 2. Deploy WITH functions
Drag-and-drop upload does not build the /functions folder. Use one of:
  a) Git: push this folder to GitHub, then Workers & Pages -> Create -> Pages -> connect the repo
     (framework: none, build command: empty, output directory: /)
  b) CLI:  cd madeatblur-site && npx wrangler pages deploy . --project-name madeatblur

## 3. Bindings + password (Pages project -> Settings)
- Bindings -> Add -> KV namespace:  variable name  PORTFOLIO   -> your KV namespace
- Bindings -> Add -> R2 bucket:     variable name  IMAGES      -> your bucket
- Variables and Secrets -> add a secret  ADMIN_PASSWORD  (use a long, unique password)
Apply to Production, then redeploy once so the bindings take effect.
(Menu names can differ slightly; the variable names above must match exactly.)

## 4. Use it: Admin login on the website
Open your site and sign in as admin in any of these ways:
  - click the "Admin" link in the footer
  - open yourdomain.com/#login (or /#admin, /#edit, /admin)
  - press Ctrl/Cmd + Shift + E
  - triple-click "© 2026 madeatblur®" in the footer
Enter your admin password once (stored in an HttpOnly signed session cookie for 7 days until you click "Sign out").
In Admin mode:
  - Click "+ Upload project" to upload an image (drag & drop or file picker), set title, category, description, and card color, then click "Publish project".
  - Click any project card to edit it, or hover a card to reorder (↑ / ↓) or delete (✕).
  - Changes save directly to Cloudflare KV and go live on the website immediately.
The public site shows your uploaded projects right away. Until you publish a project, it shows the sample ones.

## Notes
- Only admin can sign in; there is no public user registration.
- Without ADMIN_PASSWORD set, login, saving, and uploading are blocked (fails closed).
- Images are resized to max 1600px and converted to WebP in the browser before upload (GIFs keep animation).
