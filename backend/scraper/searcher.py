from playwright.sync_api import sync_playwright
import time
import urllib.parse

def search_urls(query: str, max_results: int = 30) -> list[str]:
    print(f"\n==================================================")
    print(f"[*] STARTING SEARCH FOR: '{query}'")
    print(f"==================================================")
    urls = []
    try:
        with sync_playwright() as p:
            # We use chromium in headless mode
            browser = p.chromium.launch(headless=True)
            page = browser.new_page()
            
            encoded_query = urllib.parse.quote(query)
            search_url = f"https://html.duckduckgo.com/html/?q={encoded_query}"
            
            print(f"[*] Navigating to search engine...")
            page.goto(search_url, wait_until="networkidle")
            
            while len(urls) < max_results:
                print(f"[*] Parsing search results on current page... (Current Total: {len(urls)})")
                
                # DuckDuckGo HTML version uses .result__url for the visible URL 
                # and .result__a for the actual anchor tag. We'll grab the anchor href.
                links = page.locator('a.result__url')
                count = links.count()
                
                if count == 0:
                    print("[!] No result links found on this page. It might be a captcha or end of results.")
                    break
                    
                for i in range(count):
                    href = links.nth(i).get_attribute('href')
                    if href:
                        # DDG wraps URLs, we need to extract the actual destination or just use the visible URL
                        # For simplicity in html.duckduckgo.com, the href is often /url?q=xxx
                        # But let's just grab the text of .result__url which is the domain/url
                        pass
                
                # Better approach: get the visible snippet URL, it usually works as a direct domain
                snippets = page.locator('.result__snippet')
                # Wait, .result__url text has the domain. Let's get actual destination from .result__a
                results_a = page.locator('a.result__a')
                a_count = results_a.count()
                for i in range(a_count):
                    href = results_a.nth(i).get_attribute('href')
                    if href and href.startswith('//duckduckgo.com/l/?'):
                        # parse udd query param
                        parsed = urllib.parse.urlparse(href)
                        qs = urllib.parse.parse_qs(parsed.query)
                        if 'uddg' in qs:
                            actual_url = qs['uddg'][0]
                            if actual_url not in urls and "youtube.com" not in actual_url and "facebook.com" not in actual_url:
                                urls.append(actual_url)
                                print(f"  [+] Found URL: {actual_url}")
                                if len(urls) >= max_results:
                                    break

                if len(urls) >= max_results:
                    break
                    
                # Try to go to next page
                print("[*] Attempting to load next page of results...")
                next_button = page.locator('.nav-link:has-text("Next")')
                
                # In html.duckduckgo, the next button is usually an input submit
                next_form = page.locator('form:has(input[value="Next"])')
                if next_form.count() > 0:
                    next_form.first.evaluate("form => form.submit()")
                    page.wait_for_load_state("networkidle")
                    time.sleep(2) # Polite delay
                else:
                    print("[*] No more 'Next' pages found.")
                    break
                    
            browser.close()
    except Exception as e:
        print(f"[!] Error during search: {e}")
        
    print(f"[*] Search completed. Successfully extracted {len(urls)} URLs.")
    print(f"==================================================\n")
    return urls
