/**
 * Regatta Network Entry Scraper
 *
 * The Open Orange Bowl Regatta uses Regatta Network for registration.
 * This script scrapes entries from Regatta Network.
 *
 * Usage:
 *   npm install playwright
 *   npx playwright install chromium
 *   node scrape-regatta-network.js
 */

const { chromium } = require('playwright');

async function scrapeRegattaNetworkEntries() {
  console.log('Starting Regatta Network entry scraper for 2025 Open Orange Bowl Regatta...\n');

  const browser = await chromium.launch({
    headless: true
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  const page = await context.newPage();

  // Track API calls
  const apiData = [];
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('applet') || url.includes('registrant') || url.includes('fleet')) {
      try {
        const text = await response.text();
        apiData.push({ url, text: text.substring(0, 2000) });
      } catch (e) { }
    }
  });

  try {
    // 2025 Open Orange Bowl Regatta on Regatta Network
    const regattaId = '30383';
    const baseUrl = `https://www.regattanetwork.com/event/${regattaId}`;

    console.log(`Navigating to: ${baseUrl}`);
    await page.goto(baseUrl, {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    await page.waitForTimeout(3000);

    // Look for registration/entries link
    const entriesLinks = [
      'a:has-text("Registration")',
      'a:has-text("Entries")',
      'a:has-text("Entry List")',
      'a[href*="registrant"]'
    ];

    for (const selector of entriesLinks) {
      const link = await page.$(selector);
      if (link) {
        console.log(`Found link: ${selector}`);
        await link.click();
        await page.waitForTimeout(3000);
        break;
      }
    }

    // Try direct URL to registrant list
    const registrantUrl = `https://www.regattanetwork.com/clubmgmt/applet_registrant_list.php?regatta_id=${regattaId}`;
    console.log(`\nTrying direct registrant list: ${registrantUrl}`);
    await page.goto(registrantUrl, {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    await page.waitForTimeout(3000);

    // Parse the page for fleet/class data
    const entryData = await page.evaluate(() => {
      const results = {
        fleets: {},
        totalEntries: 0,
        tableData: []
      };

      // Look for fleet selector/dropdown
      const fleetSelect = document.querySelector('select[name*="fleet"], select[id*="fleet"], #fleet_filter');
      if (fleetSelect) {
        Array.from(fleetSelect.options).forEach(opt => {
          results.fleets[opt.textContent.trim()] = opt.value;
        });
      }

      // Count table rows (entries)
      const entryRows = document.querySelectorAll('table tbody tr, .registrant-row');
      results.totalEntries = entryRows.length;

      // Look for fleet counts in the page
      const pageText = document.body.innerText;

      // Common patterns for entry counts
      const patterns = [
        /Optimist\s*(?:\(OI\))?\s*[:\-\s]*(\d+)/gi,
        /Green\s*(?:Fleet)?\s*[:\-\s]*(\d+)/gi,
        /Total\s*(?:entries|boats|sailors)?\s*[:\-\s]*(\d+)/gi
      ];

      results.textMatches = [];
      for (const pattern of patterns) {
        const matches = [...pageText.matchAll(pattern)];
        matches.forEach(m => {
          results.textMatches.push(m[0]);
        });
      }

      // Get table headers and sample data
      const tables = document.querySelectorAll('table');
      tables.forEach((table, idx) => {
        const headers = Array.from(table.querySelectorAll('th')).map(th => th.textContent.trim());
        const rows = table.querySelectorAll('tbody tr');
        results.tableData.push({
          tableIndex: idx,
          headers,
          rowCount: rows.length
        });
      });

      return results;
    });

    console.log('\n=== Entry Data Analysis ===');
    console.log(`Total entry rows found: ${entryData.totalEntries}`);

    if (Object.keys(entryData.fleets).length > 0) {
      console.log('\nFleet options found:');
      Object.entries(entryData.fleets).forEach(([name, value]) => {
        console.log(`  - ${name} (${value})`);
      });
    }

    if (entryData.textMatches.length > 0) {
      console.log('\nText matches:');
      entryData.textMatches.forEach(m => console.log(`  - ${m}`));
    }

    if (entryData.tableData.length > 0) {
      console.log('\nTable structure:');
      entryData.tableData.forEach(t => {
        console.log(`  Table ${t.tableIndex}: ${t.rowCount} rows, headers: ${t.headers.join(', ')}`);
      });
    }

    // Try to access fleet-specific pages for Optimist
    const optimistFleets = ['Optimist', 'OI', 'Green', 'Green Fleet'];

    for (const fleet of optimistFleets) {
      const fleetUrl = `https://www.regattanetwork.com/clubmgmt/applet_registrant_list.php?regatta_id=${regattaId}&fleet_filter=${encodeURIComponent(fleet)}`;
      console.log(`\nChecking fleet: ${fleet}`);

      try {
        await page.goto(fleetUrl, { waitUntil: 'networkidle', timeout: 30000 });
        await page.waitForTimeout(2000);

        const fleetCount = await page.evaluate(() => {
          const rows = document.querySelectorAll('table tbody tr');
          return rows.length;
        });

        console.log(`  Entries in ${fleet}: ${fleetCount}`);
      } catch (e) {
        console.log(`  Error loading ${fleet}: ${e.message}`);
      }
    }

    // Take screenshot
    await page.screenshot({ path: 'regatta-network-entries.png', fullPage: true });
    console.log('\nScreenshot saved as regatta-network-entries.png');

    // Log any captured API data
    if (apiData.length > 0) {
      console.log('\n--- Captured API responses ---');
      apiData.forEach(d => {
        console.log(`URL: ${d.url}`);
        console.log(`Content: ${d.text.substring(0, 500)}...\n`);
      });
    }

  } catch (error) {
    console.error('Error:', error.message);
    await page.screenshot({ path: 'regatta-network-error.png' });
  } finally {
    await browser.close();
  }
}

scrapeRegattaNetworkEntries().catch(console.error);
