from playwright.sync_api import sync_playwright
from bs4 import BeautifulSoup
import re
import urllib.parse

def scrape_website(base_url: str) -> dict:
    print(f"\n--------------------------------------------------")
    print(f"[*] Starting Scrape for: {base_url}")
    
    combined_text = ""
    emails = set()
    phones = set()
    
    # Simple regex for emails and phones
    email_pattern = r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+'
    # Phone regex looking for international or local formats (min 8 digits)
    phone_pattern = r'(?:\+?\d{1,4}[\s-]?)?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{4}'

    visited_urls = set()
    urls_to_visit = [base_url]
    
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(viewport={'width': 1280, 'height': 800})
            page = context.new_page()
            
            # We'll visit the homepage, and max 2 other subpages (like Contact, About)
            max_pages = 3
            pages_visited = 0
            
            while urls_to_visit and pages_visited < max_pages:
                current_url = urls_to_visit.pop(0)
                if current_url in visited_urls:
                    continue
                    
                print(f"  -> [{pages_visited+1}/{max_pages}] Navigating to: {current_url}")
                try:
                    page.goto(current_url, wait_until="domcontentloaded", timeout=20000)
                    visited_urls.add(current_url)
                    pages_visited += 1
                    
                    # Give it a second to render
                    page.wait_for_timeout(2000)
                    
                    html_content = page.content()
                    soup = BeautifulSoup(html_content, "html.parser")
                    
                    # If this is the first page, find 'Contact' or 'About' links to add to queue
                    if pages_visited == 1:
                        for a_tag in soup.find_all('a', href=True):
                            href = a_tag['href']
                            text = a_tag.get_text().lower()
                            if 'contact' in text or 'about' in text or 'reach' in text:
                                full_link = urllib.parse.urljoin(base_url, href)
                                if full_link.startswith('http') and full_link not in visited_urls and full_link not in urls_to_visit:
                                    urls_to_visit.append(full_link)
                    
                    # Extract from mailto and tel links
                    for a_tag in soup.find_all('a', href=True):
                        href = a_tag['href'].lower()
                        if href.startswith('mailto:'):
                            email = href.replace('mailto:', '').split('?')[0].strip()
                            if re.match(email_pattern, email):
                                emails.add(email)
                        elif href.startswith('tel:'):
                            phone = href.replace('tel:', '').strip()
                            if len(re.sub(r'\D', '', phone)) >= 8:
                                phones.add(phone)
                    
                    # Remove scripts and styles
                    for script in soup(["script", "style"]):
                        script.extract()
                        
                    # Get text and clean it
                    text = soup.get_text(separator=' ')
                    lines = (line.strip() for line in text.splitlines())
                    chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
                    clean_text = '\n'.join(chunk for chunk in chunks if chunk)
                    
                    combined_text += "\n" + clean_text
                    
                    # Extract via regex on text content
                    found_emails = re.findall(email_pattern, clean_text)
                    emails.update(found_emails)
                    
                    found_phones = re.findall(phone_pattern, clean_text)
                    # basic cleanup of phones
                    for ph in found_phones:
                        clean_ph = ph.strip()
                        if len(re.sub(r'\D', '', clean_ph)) >= 8: # must have at least 8 digits
                            phones.add(clean_ph)
                            
                except Exception as page_e:
                    print(f"  [!] Failed to scrape page {current_url}: {page_e}")
                    
            browser.close()
            
    except Exception as e:
        print(f"[!] Critical Error scraping {base_url}: {e}")
        
    emails_list = list(emails)
    phones_list = list(phones)
    
    print(f"[*] Scrape Complete for {base_url}.")
    print(f"    - Emails Found (Regex): {len(emails_list)}")
    print(f"    - Phones Found (Regex): {len(phones_list)}")
    print(f"--------------------------------------------------\n")
    
    return {
        "text_content": combined_text,
        "emails": emails_list,
        "phones": phones_list
    }
