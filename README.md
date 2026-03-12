# Project Marathon — Glitch Processor

Apply Marathon-style glitch, dither, scanline, and CRT effects to images and videos.

## Local Development

```bash
npm install
npm run dev
```

## Deploy to Vercel

### Option 1 — Via GitHub (recommended)

1. Push this folder to a new GitHub repo:
   ```bash
   git init
   git add .
   git commit -m "initial commit"
   git remote add origin https://github.com/YOUR_USER/marathon-glitch.git
   git push -u origin main
   ```

2. Go to [vercel.com/new](https://vercel.com/new)
3. Import the repo — Vercel auto-detects Vite
4. Click **Deploy**

### Option 2 — Via Vercel CLI

```bash
npm i -g vercel
vercel
```

Follow the prompts. Done.

## Stack

- Vite 6 + React 18
- Canvas API (pixel processing)
- MediaRecorder API (video export)
- Zero dependencies beyond React
