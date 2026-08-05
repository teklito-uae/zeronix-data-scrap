let isScraping = false;
let scrapedData: any[] = [];
let scrapeInterval: number | null = null;

// Initialize when loaded
console.log("Zeronix Maps Scraper Content Script Loaded");

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'GET_STATE') {
    sendResponse({ isScraping, count: scrapedData.length });
    chrome.runtime.sendMessage({ 
      type: 'SCRAPED_DATA', 
      data: scrapedData,
      isScraping
    });
  }
  
  if (message.type === 'START_SCRAPING') {
    startScraping();
  }
  
  if (message.type === 'STOP_SCRAPING') {
    stopScraping();
  }
  
  return true;
});

function startScraping() {
  if (isScraping) return;
  
  isScraping = true;
  scrapedData = [];
  
  // Find the feed scroll container
  const feedDiv = document.querySelector('div[role="feed"]');
  if (!feedDiv) {
    alert("Could not find Maps result list. Please perform a search first.");
    isScraping = false;
    return;
  }
  
  console.log("Starting extraction...");
  
  // Scrape loop
  scrapeInterval = window.setInterval(() => {
    extractVisibleItems();
    
    // Auto-scroll to load more
    if (feedDiv) {
      feedDiv.scrollBy(0, 1000);
      
      // Check if we hit the end (the "You've reached the end of the list" element)
      const endMarker = Array.from(document.querySelectorAll('span')).find(s => s.innerText.includes("You've reached the end"));
      if (endMarker && isScraping) {
        console.log("Reached end of list");
        stopScraping();
      }
    }
  }, 1500) as unknown as number;
}

function stopScraping() {
  if (!isScraping) return;
  
  isScraping = false;
  if (scrapeInterval) {
    clearInterval(scrapeInterval);
    scrapeInterval = null;
  }
  console.log(`Stopped. Extracted ${scrapedData.length} records.`);
  
  // Final update
  chrome.runtime.sendMessage({ 
    type: 'SCRAPED_DATA', 
    data: scrapedData,
    isScraping: false
  });
}

function extractVisibleItems() {
  // Items are usually links with class starting with "hfpxzc" or generic article elements
  const items = document.querySelectorAll('a[href*="/maps/place/"]');
  let newFound = 0;
  
  items.forEach(item => {
    const url = (item as HTMLAnchorElement).href;
    
    // Prevent duplicates
    if (scrapedData.find(d => d.url === url)) return;
    
    // Extract data
    const ariaLabel = item.getAttribute('aria-label') || '';
    
    // The parent containers hold the text info (rating, category, phone)
    let parent = item.parentElement;
    let textContent = '';
    while (parent && parent.tagName !== 'DIV') {
      parent = parent.parentElement;
    }
    if (parent) {
      // Go up a few levels to get the whole card
      const card = parent.closest('div[jsaction]') || parent;
      textContent = (card as HTMLElement).innerText || '';
    }
    
    const lines = textContent.split('\n').filter(l => l.trim().length > 0);
    
    // Best effort parsing
    let rating = '';
    let reviews = '';
    let category = '';
    let phone = '';
    let website = '';
    let email = '';
    
    const cardElement = parent ? parent.closest('div[jsaction]') || parent : null;
    
    if (cardElement) {
      // 1. Website Extraction
      const explicitWebsiteLink = cardElement.querySelector('a[data-value="Website"]') as HTMLAnchorElement;
      if (explicitWebsiteLink && explicitWebsiteLink.href) {
        website = explicitWebsiteLink.href;
      } else {
        // Fallback website logic
        const links = Array.from(cardElement.querySelectorAll('a'));
        const fallbackWeb = links.find(a => a.href && a.href.startsWith('http') && !a.href.includes('google.com/maps'));
        if (fallbackWeb) website = fallbackWeb.href;
      }

      // 2. Rating & Reviews Extraction
      const ratingSpan = cardElement.querySelector('span.MW4etd');
      const reviewsSpan = cardElement.querySelector('span.UY7F9');
      if (ratingSpan) rating = ratingSpan.textContent?.trim() || '';
      if (reviewsSpan) {
        reviews = reviewsSpan.textContent?.replace(/[()]/g, '').trim() || '';
      }

      // 3. Phone Number Extraction
      const phoneSpan = cardElement.querySelector('span.UsdlK');
      if (phoneSpan) {
        phone = phoneSpan.textContent?.trim() || '';
      }
    }
    
    let address = '';
    // 4. Fallback Text Parsing
    lines.forEach(line => {
      // Find rating if missing
      if (!rating && line.match(/^[0-5]\.[0-9]$/)) {
        rating = line;
      }
      if (!reviews && line.match(/^\([\d,]+\)$/)) {
        reviews = line.replace(/[()]/g, '');
      }
      
      // Find phone if missing
      if (!phone && (line.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/) || line.match(/^\+?[0-9\s-]{8,}$/))) {
        phone = line;
      }
      
      // Look for explicit emails in the text just in case
      if (!email) {
        const emailMatch = line.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        if (emailMatch) {
          email = emailMatch[0];
        }
      }
      
      // Find category and address (often formatted as "Category · Address")
      if (line.includes('·') && !line.includes('Opens') && !line.includes('Closed') && !line.match(/Open \d/)) {
        const parts = line.split('·').map(p => p.trim());
        if (!category && parts[0] && !parts[0].match(/\d/)) {
          category = parts[0];
        }
        if (!address && parts.length > 1) {
          address = parts.slice(1).join(', ');
        }
      } else if (!rating && !category && line.length > 3 && !line.match(/\d/) && !line.includes('@')) {
        if (line !== ariaLabel && !['Closed', 'Open', '24 hours'].includes(line) && !line.includes('Opens')) {
          category = line;
        }
      }
    });
    
    scrapedData.push({
      name: ariaLabel,
      url,
      rating,
      reviews,
      category: category || 'Business',
      phone,
      address, 
      website,
      email
    });
    
    newFound++;
  });
  
  if (newFound > 0) {
    console.log(`Extracted ${newFound} new listings (Total: ${scrapedData.length})`);
    chrome.runtime.sendMessage({ 
      type: 'SCRAPED_DATA', 
      data: scrapedData,
      isScraping
    });
  }
}
