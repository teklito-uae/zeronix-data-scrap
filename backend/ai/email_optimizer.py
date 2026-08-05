from .gemini import get_gemini_model

def optimize_email_draft(draft_text: str) -> str:
    """
    Takes a draft email (which may contain tags like {{name}}, {{company_name}})
    and rewrites it to be more professional, engaging, and high-converting.
    """
    model = get_gemini_model()
    
    prompt = f"""You are an expert B2B copywriter and sales email optimizer.
I will give you a draft of a cold email or sales follow-up. 
Your goal is to optimize the text to make it:
1. Highly engaging and professional.
2. Concise and punchy.
3. Focused on value proposition and a clear call to action.

CRITICAL: The draft contains template variables like {{{{name}}}}, {{{{company_name}}}}, {{{{category}}}}, etc. 
You MUST preserve these exact tags in the output. Do not replace them with placeholder names.
Do not include any intro, outro, or subject lines in your response. Just return the optimized email body.

Draft Email:
----------------
{draft_text}
----------------
"""
    try:
        response = model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        print(f"Error optimizing email: {e}")
        return draft_text # Fallback to original text if AI fails


def generate_personalized_email(system_prompt: str, lead_data: dict, business_profile: dict = None) -> str:
    """
    Generates a personalized email based on the system prompt (from Template),
    the scraped lead data, and the sender's business profile.
    """
    model = get_gemini_model()
    
    # Replace simple template variables first just in case the system prompt has them
    prompt_text = system_prompt
    for key, val in lead_data.items():
        if val:
            prompt_text = prompt_text.replace(f"{{{{{key}}}}}", str(val))
            
    # Format business context if available
    business_context = ""
    if business_profile:
        business_context = f"""
SENDER CONTEXT (YOUR BUSINESS):
----------------
Company Name: {business_profile.get('company_name', '')}
Industry: {business_profile.get('industry', '')}
Target Audience: {business_profile.get('target_audience', '')}
Services List: {business_profile.get('services_list', '')}
Value Proposition: {business_profile.get('value_proposition', '')}
Additional Context: {business_profile.get('additional_context', '')}

SENDER SIGNATURE DETAILS:
Name: {business_profile.get('owner_name', '')}
Title: {business_profile.get('owner_designation', '')}
Mobile: {business_profile.get('phone_number', '')}
Landline: {business_profile.get('landline_number', '')}
----------------
You must act as a representative of this company. Connect their services and value proposition to the prospect's needs.
CRITICAL: You MUST sign off the email using the Sender Signature Details provided above. Include their Name, Title, Company Name, and Phone Numbers at the end of the email.
"""

    prompt = f"""You are an expert sales representative. 
Your goal is to write a highly personalized cold email to a prospect.
Follow the user's instructions EXACTLY.

{business_context}

USER INSTRUCTIONS:
----------------
{prompt_text}
----------------

PROSPECT DATA:
----------------
Name/Company: {lead_data.get('name', '')}
Category: {lead_data.get('category', '')}
Website: {lead_data.get('website', '')}
Description/Data: {lead_data.get('description', 'No description available')}
Address: {lead_data.get('address', '')}
----------------

IMPORTANT: Output ONLY the email body. No intro, no outro, no subject line, no placeholders. Just the final email text ready to send.
"""
    try:
        response = model.generate_content(prompt)
        return response.text.strip()
    except Exception as e:
        print(f"Error generating personalized email: {e}")
        return "ERROR GENERATING EMAIL."

import json
def generate_sample_templates(business_profile: dict) -> list:
    """
    Generates exactly 3 sample email templates based on the business profile.
    Returns a list of dicts: [{"name": "...", "subject": "...", "body": "...", "is_ai_prompt": 0}]
    """
    model = get_gemini_model()
    
    business_context = ""
    if business_profile:
        business_context = f"""
Company Name: {business_profile.get('company_name', '')}
Industry: {business_profile.get('industry', '')}
Target Audience: {business_profile.get('target_audience', '')}
Services List: {business_profile.get('services_list', '')}
Value Proposition: {business_profile.get('value_proposition', '')}

SENDER SIGNATURE DETAILS:
Name: {business_profile.get('owner_name', '')}
Title: {business_profile.get('owner_designation', '')}
Mobile: {business_profile.get('phone_number', '')}
Landline: {business_profile.get('landline_number', '')}
"""
    
    prompt = f"""You are an expert B2B copywriter. I need you to create exactly 3 high-converting cold email templates for my business.

MY BUSINESS DETAILS:
{business_context}

The 3 templates should be:
1. "Initial Outreach" - A short, punchy intro email focused on value.
2. "Value Follow-up" - A follow-up providing more context or a quick case study idea.
3. "Break-up / Final" - A gentle re-engagement or break-up email.

CRITICAL: You MUST include an email signature at the end of every template's body using the SENDER SIGNATURE DETAILS provided above. Format it professionally.

You must output exactly a JSON array containing 3 objects. No markdown formatting, just the raw JSON array.
Each object must have these exact keys:
- "name": string
- "subject": string
- "body": string (The email body. Use standard variables like {{{{company_name}}}} for the lead's company)
- "is_ai_prompt": 0

CRITICAL: OUTPUT ONLY VALID JSON. Example format:
[
  {{"name": "Initial Outreach", "subject": "Quick question about {{{{company_name}}}}", "body": "Hi,\\n\\nI noticed...", "is_ai_prompt": 0}}
]
"""
    try:
        response = model.generate_content(prompt)
        text = response.text.strip()
        if text.startswith('```json'):
            text = text[7:]
        if text.endswith('```'):
            text = text[:-3]
        return json.loads(text.strip())
    except Exception as e:
        print(f"Error generating sample templates: {e}")
        return []
