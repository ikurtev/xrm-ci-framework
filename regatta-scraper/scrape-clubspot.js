/**
 * ClubSpot / Orange Bowl International Youth Regatta Entry Scraper
 *
 * The Orange Bowl International Youth Regatta uses ClubSpot for registration.
 * This script attempts to scrape entries from ClubSpot.
 *
 * Usage:
 *   npm install playwright
 *   npx playwright install chromium
 *   node scrape-clubspot.js
 */

const { chromium } = require('playwright');

async function scrapeClubSpotEntries() {
  console.log('Starting ClubSpot entry scraper for Orange Bowl International Youth Regatta...\n');

  const browser = await chromium.launch({
    headless: true
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  const page = await context.newPage();

  // Enable request interception to capture API calls
  const apiCalls = [];
  page.on('response', async response => {
    const url = response.url();
    if (url.includes('api') || url.includes('.json') || url.includes('graphql')) {
      try {
        const contentType = response.headers()['content-type'] || '';
        if (contentType.includes('json')) {
          const data = await response.json();
          apiCalls.push({ url, data });
        }
      } catch (e) {
        // Ignore parsing errors
      }
    }
  });

  try {
    // The ClubSpot regatta ID for Orange Bowl International Youth Regatta
    const clubspotUrl = 'https://theclubspot.com/regatta/Qi1WoGEVTA';

    console.log(`Navigating to ClubSpot: ${clubspotUrl}`);
    await page.goto(clubspotUrl, {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    await page.waitForTimeout(5000);

    // Look for an entries/registration tab or link
    const entriesLink = await page.$('a[href*="entries"], a[href*="registration"], button:has-text("Entries")');
    if (entriesLink) {
      console.log('Found entries link, clicking...');
      await entriesLink.click();
      await page.waitForTimeout(3000);
    }

    // Try to find entry counts on the page
    const pageData = await page.evaluate(() => {
      const results = {
        fleetCounts: {},
        totalEntries: 0,
        fleetElements: []
      };

      // Look for fleet/class counts - common patterns
      const allElements = document.querySelectorAll('*');

      allElements.forEach(el => {
        const text = el.textContent.trim();

        // Look for patterns like "Optimist (45)" or "Green Fleet: 30"
        const countPatterns = [
          /Optimist\s*(?:\(OI\))?\s*[:\-]?\s*(\d+)/i,
          /Green\s*Fleet\s*[:\-]?\s*(\d+)/i,
          /OI\s*[:\-]?\s*(\d+)/i,
          /(\d+)\s*(?:entries?|sailors?|boats?)\s*(?:in\s*)?(?:Optimist|Green)/i
        ];

        for (const pattern of countPatterns) {
          const match = text.match(pattern);
          if (match && el.children.length === 0) { // Leaf nodes only
            results.fleetElements.push({
              text: text.substring(0, 100),
              tag: el.tagName
            });
          }
        }
      });

      // Look for tables with fleet data
      document.querySelectorAll('table').forEach((table, tableIdx) => {
        const rows = table.querySelectorAll('tr');
        rows.forEach(row => {
          const cells = row.querySelectorAll('td, th');
          const rowText = Array.from(cells).map(c => c.textContent.trim()).join(' | ');
          if (rowText.toLowerCase().includes('optimist') || rowText.toLowerCase().includes('green')) {
            results.fleetElements.push({
              text: rowText.substring(0, 200),
              tag: 'TR'
            });
          }
        });
      });

      // Count total rows that might be entries
      const entryRows = document.querySelectorAll('tr[data-id], .entry-row, [class*="participant"]');
      results.totalEntries = entryRows.length;

      return results;
    });

    console.log('\nPage analysis:');
    console.log(`Potential entry rows found: ${pageData.totalEntries}`);
    console.log('\nFleet-related elements:');
    pageData.fleetElements.forEach(el => {
      console.log(`  [${el.tag}] ${el.text}`);
    });

    // Check captured API responses
    if (apiCalls.length > 0) {
      console.log('\n--- Captured API calls ---');
      apiCalls.forEach(call => {
        console.log(`\nURL: ${call.url.substring(0, 100)}`);
        if (call.data) {
          // Look for entry/fleet data in the response
          const jsonStr = JSON.stringify(call.data);
          if (jsonStr.toLowerCase().includes('optimist') || jsonStr.toLowerCase().includes('entry')) {
            console.log('Contains entry data!');
            console.log(JSON.stringify(call.data, null, 2).substring(0, 1000));
          }
        }
      });
    }

    // Take screenshot
    await page.screenshot({ path: 'clubspot-entries.png', fullPage: true });
    console.log('\nScreenshot saved as clubspot-entries.png');

  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await browser.close();
  }
}

scrapeClubSpotEntries().catch(console.error);
