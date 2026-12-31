# MilkStock Intelligence

React + TypeScript + Vite dashboard for analyzing CSV and XLSX files. The four analytics modules and Data Quality review run entirely in the browser. No backend, database, API key, or uploaded sample workbook is required.

## Run locally in VS Code

Install Node.js (Node 22 LTS or 24 LTS). Extract the ZIP and open the milkstock-intelligence folder in VS Code. Open a terminal and run:

```bash
npm ci
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173/). To check the analytics and prepare production files:

```bash
npm test
npm run build
```

The production website is generated in the dist/ folder. Use npm run dev for development; do not open index.html directly in File Explorer.

## Deploy using Netlify

Option 1: Run npm ci and npm run build, then sign in at https://app.netlify.com/drop and drag the dist folder into the deployment area. Netlify supplies a hosted URL.

Option 2 (recommended for continued development): Create a new empty GitHub repository and push this folder to it. In Netlify, import the repository and use Build command npm run build and Publish directory dist. The included netlify.toml supplies these settings automatically. No environment variables are needed.

GitHub commands (replace YOUR_USERNAME with your real GitHub username):

```bash
git init
git add .
git commit -m "Initial MilkStock dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/milkstock-intelligence.git
git push -u origin main
```

For later updates, use git add ., git commit -m "Update dashboard", and git push. Netlify builds the production branch again when connected to GitHub.

## Privacy

Uploaded files are parsed locally in the browser and not uploaded by this application to a backend. Do not put real NGO/client records in the Git repository. The website code does not include a login screen, so configure access separately if you need a private deployment.

Forecasts are estimates and should be checked with actual operations before decisions are made.
