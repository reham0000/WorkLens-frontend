# Office Monitor: Employee PC Monitoring + Nijer AI Model

```
[Employee PC: agent.ps1] ──► [ai-backend: Express + MongoDB + AI model] ◄── [ai-frontend: Next.js dashboard]
```

| Folder | Ki ache |
|---|---|
| `ai-backend/src` | API server (Express 5), MongoDB, login |
| `ai-backend/src/ml` | **Nijer AI model**: TF-IDF + softmax regression, scratch theke lekha |
| `ai-backend/agent` | Employee PC er agent (PowerShell, kichu install lage na) |
| `ai-frontend` | Next.js 16 dashboard |

## Ki ki lagbe

- **Server PC** (office er ekta PC, sharakkhon chalu thakbe): Windows/Linux, **Node.js 20+**
- **MongoDB Atlas** (already ache), ar Atlas e **Network Access** e server PC er IP allow korte hobe
- **Employee PC**: Windows 10/11 (PowerShell already thake), shudhu ekbar Administrator access lagbe install korte
- Shob PC ek network e (LAN), othoba server er public IP/domain

## 1. Backend chalano (server PC)

```powershell
cd ai-backend
npm install
# .env file e password, AGENT_TOKEN, ADMIN_PASSWORD, AUTH_SECRET bodlan
npm start                 # http://localhost:4000
```

Optional:
```powershell
npm run seed              # 3 jon demo employee er data (dashboard test korte)
npm run seed -- clear     # demo data muche fela
npm run train             # terminal theke AI model train
npm run test:model        # database chara model test
```

## 2. Frontend chalano (server PC)

```powershell
cd ai-frontend
npm install
npm run build
npm start                 # http://localhost:3000  (login: .env er ADMIN_PASSWORD)
```

Onno PC theke dashboard dekhte: `http://<server-PC-IP>:3000`

## 3. Employee PC te agent install

### Shohoj upay: invite link (recommended)

1. `ai-backend/.env` e `PUBLIC_SERVER_URL=http://<server-ip>:4000` ar `PUBLIC_DASHBOARD_URL=http://<server-ip>:3000` din, backend restart korun.
   Frontend `ai-frontend/.env.local` e `ALLOWED_DEV_ORIGINS=<server-ip>` (shudhu `npm run dev` er jonno).
2. Dashboard → **Add employee** → naam likhe **Create link** → link ta employee ke pathan (WhatsApp/email).
3. Employee link khulbe → **I agree** → command copy → PowerShell e paste → Enter → **Yes**.
4. Dashboard e status 🟢 **Installed** hobe. Prottek PC nijer alada token pay; **Disconnect** dile shudhu oi PC bondho hoy.

Link ekbar-i kaj kore, ar meyad (1 ghonta – 7 din) sesh hole bondho hoye jay.

### Purono upay: folder copy kore

1. Server PC er IP ber korun (`ipconfig`, jemon `192.168.1.10`)
2. `ai-backend/agent/config.json` edit korun:
   - `serverUrl`: `http://192.168.1.10:4000`
   - `agentToken`: backend `.env` er `AGENT_TOKEN` er same
3. `agent` folder ta employee PC te copy korun (pendrive / network share)
4. PowerShell **Run as Administrator** diye:
   ```powershell
   Set-ExecutionPolicy -Scope Process Bypass
   .\install.ps1
   ```
5. 1–2 minute por dashboard e oi PC dekhaben.

Server PC er Windows Firewall e port **4000** (agent er jonno) ar **3000** (dashboard) allow korun:
```powershell
New-NetFirewallRule -DisplayName "OfficeMonitor" -Direction Inbound -Protocol TCP -LocalPort 3000,4000 -Action Allow
```

Remove: `.\uninstall.ps1` (Administrator)

## 4. AI model train kora

1. Kichu din data jomte din.
2. Dashboard → **Label data**: AI er guess dekhe vul gulo thik korun → *Save all*.
3. **AI model** → *Train model now* → accuracy ar confusion matrix dekhun.
4. Proti shoptahe/mashe abar label + train. Jto label, toto bhalo.

Category thik korar kromo: **apnar label** → **AI model** → **simple rule**.

## Agent ki record kore / kore na

- ✅ Active app er naam, window title (website er naam shoho), idle time (2 min er beshi keyboard/mouse na chalale)
- ✅ Screenshot: proti 5 minute e puro screen (shob monitor). Idle ba PC lock thakle ney na.
  Database e `SCREENSHOT_RETENTION_DAYS` (default 7) din thake, tarpor auto delete.
  Bondho korte: `config.json` e `"screenshots": false`
- ❌ Keystroke (ki type korche), password, file er bhitorer kichu, mic/camera

### Screenshot er storage hishab
Ekta screenshot ≈ 85 KB. 5 minute por por, din e 8 ghonta = ~96 ta = **~8 MB / employee / din**.
MongoDB Atlas **free (M0) = 512 MB**. 10 jon employee × 7 din ≈ 560 MB → free plan e jayga hobe na.
Upay: `SCREENSHOT_RETENTION_DAYS` komano, `screenshotIntervalSec` barano (jemon 600), ba Atlas paid plan (M10+).

Window title e personal info thakte pare. Na chaile `config.json` e `"sendWindowTitles": false` din.

## ⚠️ Ainogoto/naitik
Employee der **likhito notice** din ar shommoti nin. Shudhu office PC ar office shomoy e use korun. Score ke guide hishebe dekhun: meeting, phone call ba chinta korar shomoy "idle" dekhate pare.
