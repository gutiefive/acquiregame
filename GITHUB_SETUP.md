# Pushing This Project to GitHub

**Status:** Git is initialized and the initial commit is done. You just need to create the remote repo and push.

## Option A: GitHub CLI (easiest)

Git and GitHub CLI are installed. Run these in a **new terminal** (so PATH is updated):

```powershell
cd c:\Users\natha\OneDrive\Desktop\acquiregame

# Log in to GitHub (opens browser)
gh auth login

# Create repo and push
gh repo create acquiregame --public --source=. --remote=origin --push
```

## Option B: Manual (GitHub website)

1. Go to [github.com/new](https://github.com/new)
2. Name it `acquiregame`, leave README/.gitignore unchecked
3. Click "Create repository"
4. In your project folder, run:

```powershell
cd c:\Users\natha\OneDrive\Desktop\acquiregame
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/acquiregame.git
git push -u origin main
```

## On your laptop

```bash
git clone https://github.com/YOUR_USERNAME/acquiregame.git
cd acquiregame
npm install
```

Copy `.env.example` to `.env.local`, configure env vars, then:

```bash
npx prisma migrate dev
npm run dev
```

---

## Note

- `.env` is in `.gitignore` and will not be pushed
- Git identity is set locally as "Developer" / "developer@local.dev" — update with `git config user.name` and `git config user.email` if desired
