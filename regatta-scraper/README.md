# Orange Bowl Regatta Entry Scraper

Scripts to scrape entry counts from the 2025 Orange Bowl Regatta.

## Background

The Orange Bowl Regatta has two components:
1. **Orange Bowl International Youth Regatta** - Uses [ClubSpot](https://theclubspot.com/regatta/Qi1WoGEVTA) for registration (Optimist, Green Fleet, and other youth classes)
2. **Open Orange Bowl Regatta** - Uses [Regatta Network](https://www.regattanetwork.com/event/30383) for registration

Both sites require JavaScript to render the entry lists, so these scripts use Playwright to automate a browser.

## Installation

```bash
cd regatta-scraper
npm install
npx playwright install chromium
```

## Usage

### Scrape from Orange Bowl Official Site
```bash
node scrape-orange-bowl.js
```

### Scrape from ClubSpot (Youth Regatta)
```bash
node scrape-clubspot.js
```

### Scrape from Regatta Network (Open Orange Bowl)
```bash
node scrape-regatta-network.js
```

## Output

Each script will:
1. Navigate to the entry/registration page
2. Wait for JavaScript to render the content
3. Parse and count entries by fleet/class
4. Save a screenshot for debugging

## Target Classes

- **Optimist (OI)** - The main Optimist class
- **Optimist Green Fleet** - Beginner-level Optimist sailors

## Notes

- The scripts intercept network requests to capture any API calls that might contain entry data
- Screenshots are saved for debugging if the scraping logic needs adjustment
- The exact selectors may need tuning based on the current page structure

## Alternative: Manual Check

If the scripts don't work, you can manually check:

1. **ClubSpot**: https://theclubspot.com/regatta/Qi1WoGEVTA
   - Look for "Registration" or "Entries" tab
   - Filter by class: Optimist or Green Fleet

2. **Regatta Network**: https://www.regattanetwork.com/event/30383
   - Click "Registration"
   - Use fleet filter dropdown to select Optimist/Green Fleet
   - Count is usually shown at bottom of list

3. **Orange Bowl Official**: https://www.orangebowlregatta.org/en/default/races/race-inscriptions
   - Browse to the inscriptions/entries section
   - Filter by class
