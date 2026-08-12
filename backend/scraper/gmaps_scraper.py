import json
import time
from playwright.sync_api import sync_playwright

def scrape_google_maps(query: str, max_results: int = 10) -> str:
    """
    Scrapes Google Maps for a given query using Playwright.
    Returns JSON string of results.
    """
    results = []
    
    print(f"[*] Starting Google Maps Scrape for: '{query}'")
    
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1280, 'height': 800}, locale='en-US')
        page = context.new_page()
        
        search_url = f"https://www.google.com/maps/search/{query.replace(' ', '+')}/"
        page.goto(search_url, wait_until="domcontentloaded")
        
        # Wait for the results feed to load
        try:
            page.wait_for_selector('div[role="feed"]', timeout=15000)
        except Exception as e:
            print(f"[!] Failed to find feed: {e}")
            browser.close()
            return json.dumps(results, indent=2)

        # Scroll to load results
        feed_selector = 'div[role="feed"]'
        
        # Get all the place links in the feed
        place_links = []
        previously_counted = 0
        
        while len(place_links) < max_results:
            cards = page.locator('a[href*="/maps/place/"]')
            count = cards.count()
            
            if count == previously_counted:
                # Scroll the feed
                page.locator(feed_selector).evaluate("node => node.scrollBy(0, 5000)")
                time.sleep(2)
                
                # Check if we've reached the end
                if page.locator("text=You've reached the end of the list").is_visible():
                    break
                
                cards = page.locator('a[href*="/maps/place/"]')
                if cards.count() == previously_counted:
                    break  # Genuinely no more results loaded
                    
            previously_counted = cards.count()
            place_links = [cards.nth(i).get_attribute("href") for i in range(cards.count())]

        place_links = list(dict.fromkeys(place_links))[:max_results]
        print(f"[*] Found {len(place_links)} listings to extract.")

        # Visit each place directly for highly stable detailed pane extraction
        for idx, link in enumerate(place_links):
            print(f"  -> Extracting [{idx+1}/{len(place_links)}]")
            page.goto(link, wait_until="domcontentloaded")
            
            # Wait for the title (h1) to load which signifies the detail pane is ready
            try:
                page.wait_for_selector('h1', timeout=10000)
                time.sleep(1) # Give it a brief moment to render buttons
            except:
                continue
                
            # Name
            name = page.locator('h1').first.text_content()
            if name:
                name = name.strip()
                
            # Rating & Reviews
            rating = ""
            reviews = None
            try:
                import re
                # 1. Try XPath for span containing stars (Aria label)
                rating_elem = page.locator('xpath=//span[@role="img" and contains(@aria-label, "stars")]')
                if rating_elem.count() == 0:
                    rating_elem = page.locator('xpath=//div[@role="img" and contains(@aria-label, "stars")]')
                
                if rating_elem.count() > 0:
                    aria_label = rating_elem.first.get_attribute('aria-label')
                    if aria_label:
                        r_match = re.search(r'([\d.]+)\s*stars', aria_label)
                        if r_match: rating = r_match.group(1)
                        rev_match = re.search(r'([\d,]+)\s*Reviews?', aria_label, re.IGNORECASE)
                        if rev_match: reviews = int(rev_match.group(1).replace(',', ''))
                
                # 2. Structural XPath from visual inspection
                if not rating:
                    r_struct = page.locator('xpath=(//h1/following-sibling::div[contains(., "(")]//span)[1]')
                    if r_struct.count() > 0:
                        r_val = r_struct.first.text_content().strip()
                        if re.match(r'^[\d.]+$', r_val):
                            rating = r_val

                if reviews is None:
                    rev_struct = page.locator('xpath=//h1/following-sibling::div[contains(., "(")]//span[contains(., "(")]')
                    if rev_struct.count() > 0:
                        rev_val = rev_struct.first.text_content().strip()
                        rev_val = re.sub(r'[^\d]', '', rev_val)
                        if rev_val:
                            reviews = int(rev_val)
            except:
                pass
                
            # Website
            website = ""
            try:
                # Use strict XPath
                web_btn = page.locator('xpath=//a[@data-item-id="authority"]')
                if web_btn.count() == 0:
                    web_btn = page.locator('xpath=//a[starts-with(@aria-label, "Website:")]')
                    
                if web_btn.count() > 0:
                    website = web_btn.first.get_attribute("href")
            except:
                pass

            # Phone
            phone = ""
            try:
                # Strict XPath
                phone_btn = page.locator('xpath=//button[starts-with(@data-item-id, "phone:")]')
                if phone_btn.count() == 0:
                    phone_btn = page.locator('xpath=//button[starts-with(@aria-label, "Phone:")]')
                
                if phone_btn.count() > 0:
                    phone_aria = phone_btn.first.get_attribute('aria-label')
                    if phone_aria:
                        phone = phone_aria.replace('Phone:', '').strip()
                    else:
                        phone = phone_btn.first.text_content().strip()
                            
                # Cleanup special font characters from phone
                if phone:
                    import re
                    phone = re.sub(r'[^\d\+\s\-()]', '', phone).strip()
            except:
                pass

            # Category
            category = ""
            try:
                # Use XPath
                cat_btn = page.locator('xpath=//button[contains(@jsaction, "category")]')
                if cat_btn.count() == 0:
                    cat_btn = page.locator('xpath=//h1/following::button[1]')
                    
                if cat_btn.count() > 0:
                    category = cat_btn.first.text_content()
                    if category:
                        category = category.strip()
            except:
                pass

            results.append({
                "name": name,
                "website": website,
                "phone": phone,
                "rating": rating,
                "reviews": reviews,
                "category": category
            })
            
        browser.close()
        
    return json.dumps(results, indent=2)

if __name__ == "__main__":
    # Test execution
    print(scrape_google_maps("Surgeons in Dubai", max_results=3))
