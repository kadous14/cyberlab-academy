# CyberLab Academy

A small, runnable educational ethical-cybersecurity website. It includes:
- Three learning levels (beginner, intermediate, advanced)
- A **simulated** terminal with a small command allowlist (no shell execution)
- Two offline CTF-style knowledge challenges
- Free account registration and sign-in
- Admin analytics for page views, registrations and learning activity
- Passwords hashed with Node.js `scrypt`

## Requirements
- Node.js 18 or newer
- No third-party packages required

## Run on Windows
1. Extract `cyberlab-academy.zip`.
2. Open the extracted `cyberlab-academy` folder.
3. Click the folder address bar, type `cmd`, and press Enter.
4. Run:

   ```bat
   npm start
   ```

5. Open `http://localhost:3000` in your browser.

## Configure the admin key
Before using the admin dashboard, set a private admin key in your terminal.

PowerShell:
```powershell
$env:ADMIN_KEY="use-a-long-random-secret-here"
npm start
```

Command Prompt:
```bat
set ADMIN_KEY=use-a-long-random-secret-here
npm start
```

Click **Owner access** at the bottom of the website and enter that key. Do not share it. The default key is deliberately disabled.

## Data storage
The app creates `data/db.json` automatically. It stores account records (username, email, password salt/hash), and learning events. Back up this file securely. Do not publish it or put it inside the `public` folder.

## Privacy and safety
- The page tells visitors what analytics are recorded.
- Analytics do not store IP addresses, precise location, device fingerprints, or passwords.
- Email addresses are collected only when users voluntarily register.
- Passwords are never stored in plaintext.
- The terminal is a browser simulation and never runs operating-system commands.
- Challenges are offline educational puzzles. This project is not designed to scan, access or attack third-party systems.

## Important before public deployment
This is a learning prototype, not a production-hardened service. Before making it public:
- Use HTTPS.
- Replace the JSON file store with a production database.
- Add rate limiting, CSRF protections, account recovery and email verification.
- Use a strong secret from environment variables and never commit it.
- Add a clear privacy policy and retention/deletion process.
- Restrict admin access further (for example, VPN or an authenticated admin account).
- Keep Node.js and the host operating system updated.

For a first test, keep it on `localhost`. Only publish it after the security and privacy improvements above.
