# Pushing This Project to GitHub

Follow these steps to push the Acquire game project to GitHub and pull it on your laptop.

## Prerequisites

- [Git](https://git-scm.com/downloads) installed
- [GitHub](https://github.com) account

## Steps

### 1. Initialize Git (if not already)

```bash
cd c:\Users\natha\OneDrive\Desktop\acquiregame
git init
```

### 2. Create a new repository on GitHub

1. Go to [github.com/new](https://github.com/new)
2. Name it `acquiregame` (or your preferred name)
3. **Do not** initialize with README, .gitignore, or license (we already have these)
4. Click "Create repository"

### 3. Add files and commit

```bash
git add .
git status   # Review what will be committed
git commit -m "Phase 1: scaffold, auth, Prisma, rooms, Socket.IO"
```

### 4. Connect to GitHub and push

Replace `YOUR_USERNAME` and `YOUR_REPO` with your GitHub username and repo name:

```bash
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

If you use SSH:

```bash
git remote add origin git@github.com:YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
```

### 5. On your laptop

```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
npm install
```

Copy `.env.example` to `.env.local`, configure your env vars, then:

```bash
npx prisma migrate dev
npm run dev
```

---

## Important: Before Pushing

- `.env` and `.env.local` are in `.gitignore` and will **not** be pushed (good for secrets)
- `.env.example` **will** be pushed so others know what to configure
