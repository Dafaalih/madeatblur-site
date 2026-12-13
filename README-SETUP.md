# madeatblur® — Setup (Cloudflare Pages)

Folder layout
  index.html                 public portfolio website
  project.html               full-page project detail / case study view (css/project.css, js/project.js)
  admin/                     clean full-page admin login & project manager (index.html, admin.css, admin.js) -> /admin
  css/style.css              website styles
  js/projects.js             sample projects (shown until real projects are saved)
  js/main.js                 renders Works + filters
  js/effects.js              animations, cursor, loader
  design-system.html         style guide (css/design-system.css, js/design-system.js)
  functions/                 backend: api/login, api/logout, api/projects, api/upload, media/ (R2 or KV fallback)
  assets/, img/              logo files, optional static images

## 1. Storage (Cloudflare dashboard, free tier)
- Workers & Pages -> KV -> Create namespace, e.g. "madeatblur-data"
- Optional: R2 Object Storage -> Create bucket, e.g. "madeatblur-images" (if R2 is not bound, uploaded images automatically store in KV `PORTFOLIO`).

## 2. Deploy WITH functions
Drag-and-drop upload does not build the /functions folder. Use one of:
  a) Git: push this folder to GitHub, then Workers & Pages -> Create -> Pages -> connect the repo
     (framework: none, build command: empty, output directory: /)
  b) CLI:  cd madeatblur-site && npx wrangler pages deploy . --project-name madeatblur

## 3. Bindings + password (Pages project -> Settings)
- Bindings -> Add -> KV namespace:  variable name  PORTFOLIO   -> your KV namespace
- Optional Bindings -> Add -> R2 bucket: variable name IMAGES -> your bucket
- Variables and Secrets -> add a secret  ADMIN_PASSWORD  (use a long, unique password)
Apply to Production (and Preview if desired), then redeploy once so the bindings take effect.

## 4. Use it
- Public visitors can click any project card in **Works** to open its dedicated detail page (`project.html?i=...`) showing Role, Client, Deliverables, Year, Brief & Overview, and Prev/Next navigation.
- Click **Admin** in the footer (or open `/admin` or press `Ctrl/Cmd + Shift + E`) to sign in on the dedicated Admin page, upload images, fill Role/Client/Year/Deliverables/Brief, reorder, or delete projects.
