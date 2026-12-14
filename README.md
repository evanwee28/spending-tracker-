# Spending Tracker

Responsive React calendar and biweekly spending analysis. Supports CAD, daily transactions, CSV importing, reimbursements, refunds and period comparisons.

This public repository contains application code only. There is no live database connection, user email, private API endpoint, database key, transaction data, SQL migration, or server code here. Authorized users receive a separate private connection link; the backend checks every request.

Build: `npm ci`, `npm test`, `npm run build:pages`.

To host the generic frontend on GitHub Pages, deploy from the main branch and the /docs folder. The public URL by itself cannot access a database.
