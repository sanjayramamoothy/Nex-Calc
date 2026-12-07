# NexCalc — Professional Calculator Platform

NexCalc is a fast, accurate, zero-framework calculator platform built with **HTML5**, **CSS3**, and **modular Vanilla JavaScript (ES Modules)**. It provides **50 dedicated calculators** across 6 categories with decimal-safe precision, BigInt integer math, Indian financial & tax tools, light/dark themes, global search, calculation history, favorites, and shareable URLs.

## Features

- **50 Working Calculators** across Basic, Financial, Math, Health, Technology, and Everyday categories.
- **Full Scientific Calculator**: `+ - * / ^`, parentheses, `%`, `x²`, `√x`, trig & inverse trig (`DEG`/`RAD`), `log`/`ln`, `n!`, `π` and `e`, memory (`MC`, `MR`, `M+`, `M-`), keyboard shortcuts, copy result, and calculation history.
- **Indian Financial Suite**:
  - **GST Calculator (India)** supporting `0%`, `5%`, `18%`, `40%`, and custom rates with exclusive/inclusive toggle and CGST/SGST/IGST breakdown.
  - **Income Tax Calculator (India)** using configurable, documented slab rules in `src/js/data/tax-rules.js` across selectable Financial Years (`FY 2025-26`, `FY 2024-25`) and New/Old Regimes (for planning estimates only; not official tax advice).
  - **Loan EMI**, **SIP**, **FD**, **RD**, **Salary (CTC to In-Hand)**, **Simple/Compound Interest**, **Profit & Loss**, and **Currency Converter** (live rates with offline fallback + custom override).
- **Platform UX**: Global search (`Ctrl+K` or `/`), category filtering, favorites, recently used list, persistent calculation history drawer, dark/light theme persistence, and shareable query-parameter URLs (`?calc=...`).

## Project Structure

```text
calculator/
├── index.html                  # App shell & semantic layout
├── package.json                # Scripts (npm start, npm test)
├── scripts/dev-server.mjs      # Zero-dependency Node local dev server
├── vercel.json / netlify.toml  # Deployment configurations
├── assets/favicon.svg
├── src/
│   ├── css/                    # Design tokens, layout, components, keypad styles
│   └── js/
│       ├── app.js              # Router, search, theme, history drawer
│       ├── data/               # Configurable tax rules & currency rates
│       ├── utils/              # Precision math, formatting, storage, expression parser
│       ├── calculators/        # Pure calculation engines (6 category modules)
│       ├── registry/           # Category & 50-calculator metadata schemas
│       └── ui/                 # Dashboard, keypad, form calculator renderer, icons
└── tests/
    └── run-tests.mjs           # Automated test suite for all 50 calculators
```

## Setup & Running Locally

Requires **Node.js 18+**. No external npm dependencies are required.

```bash
# Run automated verification suite (all 50 calculators)
npm test

# Start the local web server
npm start
```

Then open **http://localhost:8080** in your browser.

## Deployment

NexCalc is static-hosting ready with zero build step:
- **Vercel**: Deploy directly using `vercel.json`.
- **Netlify**: Deploy directly using `netlify.toml`.
- **GitHub Pages / Any Static Host**: Serve the repository root directory.
