# KitchenPulse — Multi-Brand Cloud Kitchen Management System (CKMS)

A full-stack **MERN (MongoDB Atlas, Express.js, React.js + Vite, Node.js)** Cloud Kitchen Management System designed with a clean food-tech SaaS interface, role-based dashboards, automated recipe inventory management, Kanban Kitchen Display System (KDS), delivery tracking, and live analytics.

---

## 1. Key Features

- **5 Role-Based Dashboards & JWT Auth**:
  - **Customer**: Browse multi-brand menus, filter by brand/category/veg, customize dishes, combine multiple brands in one cart, pay via simulated UPI/Card/NetBanking gateway, view printable GST receipts, cancel eligible orders, and track delivery timelines.
  - **Kitchen Manager**: Create virtual brands, manage menu items (curated Unsplash food photo dropdown + custom URL field), map recipes to ingredients, monitor red Low Stock Alerts, restock inventory, and inspect MongoDB-backed Analytics (Recharts, date/brand filters, CSV export, print).
  - **Kitchen Staff**: Live 3-column Kanban KDS (`Order Placed → Preparing → Ready for Pickup`) with ticking preparation timers, cooking instructions, automatic recipe ingredient deduction upon starting prep, and manual ingredient usage logging.
  - **Delivery Personnel**: Toggle availability, accept open dispatch jobs, and advance `Assigned → Out for Delivery → Delivered` with simulated GPS/ETA checkpoints (labeled as Demo Data).
  - **System Admin**: Manage user roles and account status, inspect system audit trails & security alerts, view usage statistics, and reset demo data.
- **Inventory & Transaction Integrity**:
  - Prevents ordering items when required recipe ingredients are out of stock.
  - Atomically deducts recipe quantities when a paid order enters preparation and prevents duplicate deductions.
  - Restores deducted stock automatically if an eligible order is cancelled.
  - Uses idempotency keys to prevent duplicate orders and duplicate payments.

---

## 2. DFD Data Store to Mongoose Model Mapping

| DFD Store | Mongoose Model(s) | Purpose |
| :--- | :--- | :--- |
| **D1: Users** | `User` | Accounts, bcrypt password hashes, roles, availability, failed login tracking |
| **D2: MenuItems & Brands** | `Brand`, `MenuItem` | Virtual kitchen storefronts, dishes, pricing, prep times, Unsplash image URLs |
| **D3: Ingredients & Recipes** | `Ingredient`, `Recipe`, `InventoryTransaction` | Stock quantities, low-stock thresholds, dish-to-ingredient recipes, restock/usage/deduction audit logs |
| **D4: Orders & Payments** | `Order`, `Payment` | Multi-brand cart items, GST 5% + Packaging ₹35 billing, transaction IDs, receipts |
| **D5: Deliveries** | `Delivery` | Rider assignment, delivery lifecycle, simulated demo GPS/ETA checkpoints |
| **D6: Reports / SystemLogs** | `SystemLog` | Audit trails, security alerts, and MongoDB aggregation analytics |

---

## 3. Project Structure

```text
cloud-kitchen-management-system/
├── api/
│   └── index.js                # Vercel serverless handler exporting Express app
├── client/                     # React + Vite + Tailwind CSS + Recharts frontend
│   ├── src/
│   │   ├── api/                # Axios instance with JWT interceptor
│   │   ├── components/         # Layout, common UI, cart, payment, tracking, receipt modals
│   │   ├── context/            # AuthContext, CartContext, ToastContext
│   │   ├── data/               # Curated Unsplash food image presets
│   │   └── pages/              # AuthPage + 5 Role Dashboards
│   ├── tailwind.config.js
│   └── vite.config.js
├── server/                     # Node.js + Express + Mongoose backend
│   └── src/
│       ├── config/db.js        # Serverless-cached MongoDB Atlas connector
│       ├── middleware/         # JWT auth, role authorization, error handler
│       ├── models/             # Mongoose schemas (D1–D6)
│       ├── routes/             # auth, brands, menu, inventory, orders, payments, kds, delivery, analytics, admin, seed
│       ├── utils/              # inventoryService, logger, seedData, constants
│       ├── app.js              # Exported Express app
│       └── index.js            # Local development entrypoint
├── .env.example
├── package.json
└── vercel.json                 # Unified Vercel build + API rewrite configuration
```

---

## 4. Local Development Setup

### Prerequisites
- Node.js v18+ and npm
- A MongoDB Atlas cluster connection string (`MONGODB_URI`)

### Step 1: Configure Environment Variables
Copy `.env.example` to `server/.env`:
```bash
cp .env.example server/.env
```
Edit `server/.env` and set your credentials:
```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/ckms?retryWrites=true&w=majority
JWT_SECRET=your_long_random_jwt_secret
PORT=5001
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DEMO_SEED_SECRET=ckms_demo_2026
```

### Step 2: Install Dependencies
```bash
npm run install:all
```

### Step 3: Run Backend & Frontend
Open two terminals:
```bash
# Terminal 1 — Express API (http://localhost:5001)
npm run dev:server

# Terminal 2 — React + Vite UI (http://localhost:5173)
npm run dev:client
```

### Step 4: Load Demo Data
1. Open `http://localhost:5173` in your browser.
2. Click **Load Demo Data** (`POST /api/seed`) to populate virtual brands, menu items, ingredients, recipes, demo users, and sample orders.
3. Click any of the **5 One-Click Demo Login** buttons (or sign in manually with password `123456`):
   - Customer: `user@ckms.com`
   - Kitchen Manager: `manager@ckms.com`
   - Kitchen Staff: `staff@ckms.com`
   - Delivery Personnel: `rider@ckms.com`
   - System Admin: `admin@ckms.com`

---

## 5. Vercel Deployment Instructions

This repository is pre-configured (`vercel.json` + `api/index.js`) to deploy both the React frontend and Express serverless API in a single Vercel project:

1. Push the project folder to GitHub / GitLab / Bitbucket.
2. Import the repository into **Vercel**.
3. Keep the root directory as `.` (Vercel reads `vercel.json` automatically).
4. Add Environment Variables in **Vercel Project Settings → Environment Variables**:
   - `MONGODB_URI` — Your MongoDB Atlas connection string (ensure Atlas Network Access allows `0.0.0.0/0` for serverless functions).
   - `JWT_SECRET` — A strong random secret string.
   - `NODE_ENV` — `production`
   - `DEMO_SEED_SECRET` — Optional secret for authorized seed resets.
5. Deploy! Once live, open the deployed URL and click **Load Demo Data** on the login page.

---

## 6. End-to-End Demo Verification Flow

1. **Customer**: Sign in as Customer → Add dishes from *Spice Route Biryani* and *Crust & Crumb Burgers* → Open Cart → Add special instructions → Checkout → Complete payment via simulated UPI/Card/NetBanking → Print receipt.
2. **Kitchen Staff**: Sign in as Kitchen Staff → Locate the new paid order in **Order Placed** → Click **Start Preparing (Auto-Deduct Stock)** → Observe recipe ingredients deducted from MongoDB → Click **Mark Ready for Pickup**.
3. **Delivery Personnel**: Sign in as Delivery Personnel → Ensure availability is **Available** → Click **Accept Delivery Assignment** → Advance `Assigned → Out for Delivery → Delivered`.
4. **Kitchen Manager**: Sign in as Kitchen Manager → Inspect updated Revenue, Brand-wise Bar Chart, Top Selling Items, and Low-Stock Alert banner → Restock an ingredient → Export CSV or Print report.
5. **System Admin**: Sign in as System Admin → Review Users & Roles, Audit Trails, and Security Alerts.
