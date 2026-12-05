# Nota Studio

Invoice, quotation, and receipt generator served by Express. Application data is stored in browser `localStorage`; no database is required.

## Run locally

```sh
npm install
npm start
```

Open <http://localhost:3000>. The health check is available at `/health`.

## Push to GitHub

Create an empty repository on GitHub, then run from the project directory:

```sh
git init
git add .
git commit -m "Prepare Nota Studio for deployment"
git branch -M main
git remote add origin https://github.com/USERNAME/REPOSITORY.git
git push -u origin main
```

If the project is already a Git repository, skip `git init` and add or update the `origin` remote as needed.

## Deploy to Railway

1. Create a Railway project and deploy from the GitHub repository.
2. Railway detects `npm start` from `package.json`; no build command is needed.
3. Set the health check path to `/health` in the service settings if desired.
4. Generate a public domain and open it to verify the deployment.

The app currently keeps invoice data in each browser's local storage. Browser-local data does not automatically sync between devices or users; use the JSON backup/import tools to transfer it.
