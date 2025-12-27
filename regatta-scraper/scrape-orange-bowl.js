/**
 * Orange Bowl Regatta Entry Scraper
 *
 * This script uses Playwright to scrape the entry counts from the
 * Orange Bowl Regatta website, which requires JavaScript to render.
 *
 * Usage:
 *   npm install playwright
 *   npx playwright install chromium
 *   node scrape-orange-bowl.js
 */

const { chromium } = require('playwright');

async function scrapeOrangeBowlEntries() {
  console.log('Starting Orange Bowl Regatta entry scraper...\n');

  const browser = await chromium.launch({
    headless: true
  });

  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  });

  const page = await context.newPage();

  try {
    // Navigate to the inscriptions page
    console.log('Navigating to Orange Bowl Regatta entries page...');
    await page.goto('https://www.orangebowlregatta.org/en/default/races/race-inscriptions', {
      waitUntil: 'networkidle',
      timeout: 60000
    });

    // Wait for the content to load (adjust selector based on actual page structure)
    console.log('Waiting for entries to load...');
    await page.waitForTimeout(5000); // Give JavaScript time to render

    // Try to find and extract entry data
    const pageContent = await page.content();

    // Look for common patterns in regatta entry tables
    // These selectors may need adjustment based on actual page structure
    const selectors = [
      'table tbody tr',
      '.entry-row',
      '.inscription-row',
      '.participant',
      '[data-class]',
      '.fleet-entry'
    ];

    let entries = [];

    for (const selector of selectors) {
      const elements = await page.$$(selector);
      if (elements.length > 0) {
        console.log(`Found ${elements.length} elements with selector: ${selector}`);
        entries = elements;
        break;
      }
    }

    // Try to extract class/fleet information
    console.log('\nAttempting to extract fleet information...\n');

    // Look for fleet headers or class names
    const fleetCounts = {};

    // Get all text content and look for fleet mentions
    const allText = await page.evaluate(() => document.body.innerText);

    // Common Optimist fleet identifiers
    const optimistPatterns = [
      /Optimist\s*\(OI\)[:\s]*(\d+)/gi,
      /OI[:\s]*(\d+)/gi,
      /Optimist\s+Green[:\s]*(\d+)/gi,
      /Green\s+Fleet[:\s]*(\d+)/gi,
      /Optimist:\s*(\d+)/gi
    ];

    for (const pattern of optimistPatterns) {
      const matches = allText.matchAll(pattern);
      for (const match of matches) {
        console.log(`Found match: ${match[0]}`);
      }
    }

    // Alternative: try to find a data table and parse it
    const tableData = await page.evaluate(() => {
      const results = {};

      // Try finding tables
      const tables = document.querySelectorAll('table');
      tables.forEach((table, idx) => {
        const rows = table.querySelectorAll('tr');
        results[`table_${idx}`] = {
          rows: rows.length,
          headers: Array.from(table.querySelectorAll('th')).map(th => th.textContent.trim())
        };
      });

      // Try finding class/fleet containers
      const classElements = document.querySelectorAll('[class*="class"], [class*="fleet"], [class*="entry"]');
      results.classElements = classElements.length;

      // Look for any elements mentioning Optimist
      const bodyText = document.body.innerText;
      const optimistMentions = bodyText.match(/optimist/gi);
      results.optimistMentions = optimistMentions ? optimistMentions.length : 0;

      return results;
    });

    console.log('\nPage structure analysis:');
    console.log(JSON.stringify(tableData, null, 2));

    // Try a more targeted approach - look for class dropdowns or filters
    const classOptions = await page.evaluate(() => {
      const options = [];

      // Look for select elements
      document.querySelectorAll('select option').forEach(opt => {
        const text = opt.textContent.trim();
        if (text.toLowerCase().includes('optimist') || text.toLowerCase().includes('green')) {
          options.push({
            value: opt.value,
            text: text
          });
        }
      });

      // Look for filter buttons or tabs
      document.querySelectorAll('button, a, .tab, .filter').forEach(el => {
        const text = el.textContent.trim();
        if (text.toLowerCase().includes('optimist') || text.toLowerCase().includes('green')) {
          options.push({
            type: el.tagName,
            text: text
          });
        }
      });

      return options;
    });

    if (classOptions.length > 0) {
      console.log('\nFound Optimist-related elements:');
      classOptions.forEach(opt => console.log(`  - ${opt.text || opt.value}`));
    }

    // Take a screenshot for debugging
    await page.screenshot({ path: 'orange-bowl-entries.png', fullPage: true });
    console.log('\nScreenshot saved as orange-bowl-entries.png');

    // Try to count entries by parsing the visible content more aggressively
    const entryData = await page.evaluate(() => {
      const data = {
        totalRows: 0,
        byClass: {},
        rawEntries: []
      };

      // Look for any repeated elements that might be entries
      const potentialEntries = document.querySelectorAll('tr, .row, .entry, .inscription, [role="row"]');
      data.totalRows = potentialEntries.length;

      potentialEntries.forEach((entry, idx) => {
        const text = entry.textContent.trim();
        // Look for class identifiers in each row
        if (text.toLowerCase().includes('optimist') || text.includes('OI') || text.toLowerCase().includes('green')) {
          if (idx < 20) { // Only store first 20 for debugging
            data.rawEntries.push(text.substring(0, 200));
          }

          // Try to categorize
          if (text.includes('Green') || text.toLowerCase().includes('green fleet')) {
            data.byClass['Optimist Green'] = (data.byClass['Optimist Green'] || 0) + 1;
          } else if (text.includes('OI') || text.toLowerCase().includes('optimist')) {
            data.byClass['Optimist (OI)'] = (data.byClass['Optimist (OI)'] || 0) + 1;
          }
        }
      });

      return data;
    });

    console.log('\nEntry analysis:');
    console.log(`Total potential rows: ${entryData.totalRows}`);
    console.log('Entries by class:', entryData.byClass);

    if (entryData.rawEntries.length > 0) {
      console.log('\nSample entries:');
      entryData.rawEntries.slice(0, 5).forEach(e => console.log(`  ${e.substring(0, 100)}...`));
    }

  } catch (error) {
    console.error('Error scraping entries:', error.message);

    // Still try to take a screenshot of whatever loaded
    try {
      await page.screenshot({ path: 'orange-bowl-error.png', fullPage: true });
      console.log('Error screenshot saved as orange-bowl-error.png');
    } catch (e) {
      // Ignore screenshot error
    }
  } finally {
    await browser.close();
  }

  console.log('\nScraping complete.');
}

// Run the scraper
scrapeOrangeBowlEntries().catch(console.error);
