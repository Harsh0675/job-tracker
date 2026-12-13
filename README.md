# Job Application Tracker

A board for tracking job applications from wishlist to offer. Plain HTML, CSS and JavaScript with no build step.

**Live:** https://job-application-tracker-rose-eight.vercel.app

![Job Application Tracker board with sample applications](screenshot.png)

## Features

- Columns for Wishlist, Applied, Interview, Offer and Rejected
- Drag and drop, or change status from each card
- Follow-up dates, highlighted when due
- Search by company, role or notes
- Export and import a JSON backup
- Phone-friendly layout with stacked columns
- One-click sample data to try it out

## Run locally

Open `index.html` in a browser, or run `node server.js` and visit http://localhost:8765.

## Data

Entries are saved in your browser's local storage. There is no sign-in or database, so nothing syncs between devices.

## Tests

```bash
node --test
```

Needs Node.js 18 or later, with nothing to install.
