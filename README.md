# HomeLedger — Family Home Expense Tracker

A full-stack, mobile-first shared household expense tracking web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Recharts**, and a **local SQLite database (`sql.js`)** — runs immediately with zero API keys required.

## Quick Start

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Instant Demo Household
Click **Try Demo** on the sign-in screen (or use `demo@homeledger.app` / `demo1234`, invite code `HOME-DEMO26`) to explore a pre-seeded 3-member household with daily, weekly, monthly, yearly, and recurring bill data.

## Implemented SRS v1.0 Features

- **User Accounts & Family Group**: Email/Password registration & sign-in, local one-click Google Sign-In, create a Home Workspace (Admin), or join via unique invite code / shareable `/join?code=...` link.
- **10-Second Quick Expense Entry**: Amount, Category (all 8 SRS categories), Date (defaults to today), Paid By (defaults to logged-in user, changeable), Payment Method (Cash, Card, Bank Transfer/Mobile Wallet), Item Note, and **Recurring Monthly Expense** auto-logging toggle.
- **Automatic Calculations & Aggregations**: Live Daily, Weekly (Monday–Sunday), Monthly (vs household budget limit), and Yearly (Jan–Dec comparison vs budget) views.
- **Shared Family Dashboard & Filters**: Filter by Family Member, Category, Payment Method, Custom Date Range, Search, and Recurring Bills; edit/delete own logged entries with record-level `family_id` security isolation.
- **Export & Backup**: One-click Monthly, Yearly, or Filtered export to **CSV** and **Excel (.xls)**.
- **Mobile-First Design & Live Sync**: Responsive bottom navigation bar with center quick-add button, desktop sidebar, and automatic background sync across tabs/devices.

## Database Schema (SQLite)

Persisted automatically at `data/family-expenses.sqlite`:
- `families` (`family_id`, `family_name`, `monthly_budget`, `currency`, `invite_code`, `created_at`)
- `users` (`user_id`, `name`, `email`, `password_hash`, `auth_provider`, `role`, `family_id`, `avatar_color`, `created_at`)
- `expenses` (`expense_id`, `family_id`, `user_id`, `created_by`, `item_name`, `category`, `amount`, `payment_method`, `expense_date`, `is_recurring`, `recurring_parent_id`, `recurring_month`, `created_at`, `updated_at`)
- `sessions` (`session_id`, `user_id`, `expires_at`, `created_at`)
