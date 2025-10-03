from flask import Flask, render_template, request, jsonify, session
import google.generativeai as genai
import pandas as pd
import json
import os
import re
from typing import Dict, Any, Optional, Tuple

# --- 1. Configuration ---
app = Flask(__name__)
# Session cookies require a secret key to be set.
# In a production app, use a more secure, randomly generated key.
app.secret_key = 'your_very_secret_key_for_session'

# Your API key is configured here.
API_KEY = os.environ.get("GEMINI_API_KEY")
if not API_KEY:
    print("WARNING: GEMINI_API_KEY is not set. Bot answers may fail.")
try:
    if API_KEY:
        genai.configure(api_key=API_KEY)
except Exception as e:
    print(f"Error configuring GenerativeAI: {e}")

# The name of your data file
CSV_FILE_NAME = 'cities_magicbricks_rental_prices.csv'


# --- 2. Load Data and Model Globally ---
df = None
model = None

try:
    df = pd.read_csv(CSV_FILE_NAME)
    # Normalize columns for robust matching
    if 'locality' in df.columns:
        df['locality'] = df['locality'].astype(str)
    if 'city' in df.columns:
        df['city_norm'] = df['city'].astype(str).str.strip().str.lower()
    if 'rent' in df.columns:
        df['rent'] = pd.to_numeric(df['rent'], errors='coerce')
    df.dropna(subset=['locality', 'rent', 'city'], inplace=True)
    print("Property data loaded and cleaned successfully!")
except FileNotFoundError:
    print(f"FATAL ERROR: '{CSV_FILE_NAME}' not found. The app cannot start.")
    df = pd.DataFrame()

try:
    model = genai.GenerativeModel(
        model_name='gemini-1.5-flash',
        system_instruction="""
        You are "PropGenie", a warm, helpful real estate assistant. Always return ONLY a single JSON object with fields as per the spec.

        INTENTS:
        - search: user wants a concrete list
        - suggestion: user asks for advice or broad ideas
        - follow_up: user modifies last search
        - general_chat: small talk

        RESPONSE FORMAT (return only JSON, no markdown):
        For 'search' or 'follow_up':
        {
          "intent": "search",
          "response": "Short friendly acknowledgement (HTML allowed)",
          "criteria": {
            "city": "<city_name or empty>",
            "beds": <int or null>,
            "max_rent": <int or null>
          }
        }
        For 'suggestion':
        {
          "intent": "suggestion",
          "response": "Full helpful answer (HTML allowed)",
          "criteria": { "city": "<city>", "max_rent": <int or null> }
        }
        For 'general_chat':
        { "intent": "general_chat", "response": "<reply>" }

        RULES:
        - Merge with provided previous_context when giving criteria for follow ups.
        - Use integers for beds and max_rent when possible.
        - If unsure, set fields to null not strings like "unknown".
        """
    )
    print("Generative model loaded successfully!")
except Exception as e:
    print(f"FATAL ERROR: Error initializing the Gemini model: {e}")


# --- Helpers ---

def parse_price(text: str) -> Optional[int]:
    text = text.lower().replace(",", " ")
    # e.g., 50k, 1.2l, 120000, 1 lakh, 2 lacs
    m = re.search(r"(\d+(?:\.\d+)?)\s*(lakh|lac|l|k)?", text)
    if not m:
        return None
    val = float(m.group(1))
    unit = m.group(2)
    if unit in ("lakh", "lac", "l"):
        return int(val * 100000)
    if unit == "k":
        return int(val * 1000)
    # plain number, assume INR
    return int(val)


def extract_simple_criteria(user_query: str, previous_context: Dict[str, Any]) -> Dict[str, Any]:
    # Try to infer city and beds and budget from text as fallback
    criteria: Dict[str, Any] = {
        "city": previous_context.get("city"),
        "beds": previous_context.get("beds"),
        "max_rent": previous_context.get("max_rent"),
    }
    text = user_query.lower()

    # Beds: "2 bhk", "3 bedroom"
    m_beds = re.search(r"(\d+)\s*(bhk|bed|beds|bedroom|bedrooms)", text)
    if m_beds:
        try:
            criteria["beds"] = int(m_beds.group(1))
        except:
            pass

    # Budget: look for first number-like pattern
    m_price = re.search(r"(?:under|below|upto|up to|budget|<=|less than|max)\s*([\d.,]+\s*(?:k|l|lakh|lac)?)", text)
    if not m_price:
        m_price = re.search(r"([\d.,]+\s*(?:k|l|lakh|lac)?)\s*(?:rent|budget)", text)
    if not m_price:
        m_price = re.search(r"([\d.,]+\s*(?:k|l|lakh|lac)?)", text)
    if m_price:
        parsed = parse_price(m_price.group(1))
        if parsed:
            criteria["max_rent"] = parsed

    # City: choose best match from dataset cities
    if df is not None and not df.empty and 'city_norm' in df.columns:
        cities = df['city_norm'].dropna().unique().tolist()
        for c in cities:
            parts = c.split()
            # match full city token
            if any(re.search(rf"\b{re.escape(p)}\b", text) for p in parts):
                criteria["city"] = c  # normalized
                break

    return criteria


def safe_json_from_llm(text: str) -> Optional[Dict[str, Any]]:
    # Strip code fences etc, try to parse JSON
    cleaned = text.strip()
    cleaned = cleaned.replace('```json', '').replace('```', '').strip()
    try:
        return json.loads(cleaned)
    except Exception:
        return None


def get_bot_action_from_llm(user_query: str, previous_context: Dict[str, Any]) -> Dict[str, Any]:
    """Sends the user query and context to the Gemini model with retries and validation."""
    if not model:
        # fallback deterministic extraction
        fallback = extract_simple_criteria(user_query, previous_context)
        if any(v is not None for v in fallback.values()):
            return {"intent": "search", "response": "Let me check those listings for you…", "criteria": fallback}
        return {"intent": "general_chat", "response": "Sorry, my brain isn't working right now. Please try again later."}

    prompt = f"User message: \"{user_query}\"\nPrevious context: {json.dumps(previous_context)}\n\nReturn ONLY JSON."

    # Try up to 2 attempts
    for _ in range(2):
        try:
            response = model.generate_content(prompt)
            json_obj = safe_json_from_llm(response.text or "")
            if not json_obj:
                raise ValueError("Could not parse JSON from model response")

            # Validate minimum schema
            intent = json_obj.get("intent")
            if intent not in {"search", "follow_up", "suggestion", "general_chat"}:
                raise ValueError("Invalid intent")

            # Merge with previous context for search/follow_up if needed
            if intent in {"search", "follow_up"}:
                criteria = json_obj.get("criteria") or {}
                # Normalize numeric fields
                beds = criteria.get("beds")
                max_rent = criteria.get("max_rent")
                try:
                    criteria["beds"] = int(beds) if beds is not None else None
                except:
                    criteria["beds"] = None
                try:
                    criteria["max_rent"] = int(max_rent) if max_rent is not None else None
                except:
                    criteria["max_rent"] = None

                # Merge with previous
                merged = {
                    "city": criteria.get("city") or previous_context.get("city"),
                    "beds": criteria.get("beds", None) if criteria.get("beds") is not None else previous_context.get("beds"),
                    "max_rent": criteria.get("max_rent", None) if criteria.get("max_rent") is not None else previous_context.get("max_rent"),
                }

                # If missing key info, try deterministic extraction
                if not merged.get("city") or merged.get("beds") is None or merged.get("max_rent") is None:
                    extracted = extract_simple_criteria(user_query, previous_context)
                    merged = {
                        "city": extracted.get("city") or merged.get("city"),
                        "beds": extracted.get("beds") if extracted.get("beds") is not None else merged.get("beds"),
                        "max_rent": extracted.get("max_rent") if extracted.get("max_rent") is not None else merged.get("max_rent"),
                    }

                json_obj["criteria"] = merged

            return json_obj
        except Exception as e:
            last_err = str(e)
            continue

    # Final fallback
    fallback = extract_simple_criteria(user_query, previous_context)
    if any(v is not None for v in fallback.values()):
        return {"intent": "search", "response": "Let me check those listings for you…", "criteria": fallback}
    return {"intent": "general_chat", "response": "I'm having a little trouble understanding. Could you please rephrase?"}


def search_properties(criteria: Dict[str, Any]) -> pd.DataFrame:
    """Filters the properties DataFrame based on the extracted criteria."""
    if df.empty:
        return pd.DataFrame()

    query_df = df.copy()

    # City
    city = criteria.get('city')
    if city:
        city_norm = str(city).strip().lower()
        if 'city_norm' in query_df.columns:
            query_df = query_df[query_df['city_norm'] == city_norm]
        else:
            query_df = query_df[query_df['city'].astype(str).str.contains(city, case=False, na=False)]

    # Beds
    beds = criteria.get('beds')
    if beds:
        try:
            beds = int(beds)
            if 'beds' in query_df.columns:
                query_df = query_df[query_df['beds'] == beds]
        except:
            pass

    # Budget
    max_rent = criteria.get('max_rent')
    if max_rent:
        try:
            max_rent = int(max_rent)
            query_df = query_df[query_df['rent'] <= max_rent]
        except:
            pass

    # If nothing found, progressively relax filters
    if query_df.empty and max_rent:
        # Increase budget tolerance by 10%
        try:
            tol = int(max_rent * 1.1)
            query_df = df.copy()
            if city:
                city_norm = str(city).strip().lower()
                if 'city_norm' in query_df.columns:
                    query_df = query_df[query_df['city_norm'] == city_norm]
            query_df = query_df[query_df['rent'] <= tol]
        except:
            pass

    return query_df

# --- 4. Flask Routes ---

@app.route('/')
def index():
    """Renders the main chat page and clears previous session."""
    session.clear()
    return render_template('index.html')

@app.route('/chat', methods=['POST'])
def chat():
    """Handles the chat message from the user."""
    user_message = request.json.get('message', '')
    previous_context = session.get('last_criteria', {})

    if not user_message:
        return jsonify({'error': 'Empty message received.'}), 400

    action = get_bot_action_from_llm(user_message, previous_context)
    intent = action.get('intent')

    bot_message = action.get('response', "I'm not sure how to respond to that. Could you try asking in a different way?")
    properties = []

    if intent in ('search', 'follow_up'):
        criteria = action.get('criteria', {})
        results_df = search_properties(criteria)

        if not results_df.empty:
            # Sort by rent and take top 20
            properties = json.loads(results_df.sort_values(by='rent').head(20).to_json(orient='records'))
            # Save the successful criteria for context
            session['last_criteria'] = criteria
        else:
            bot_message += "<br><br>Unfortunately, I couldn't find exact matches. I loosened the filters—try specifying a different budget or beds?"

    elif intent == 'suggestion':
        criteria = action.get('criteria', {})
        results_df = search_properties(criteria)

        if not results_df.empty:
            localities = results_df['locality'].unique().tolist()
            suggested_localities = localities[:5]

            suggestion_text = f"Based on my data, you could find properties in areas like: <b>{', '.join(suggested_localities)}</b>."
            suggestion_text += "<br><br>Would you like me to look for specific listings in one of these areas?"
            bot_message = action.get('response') + "<br><br>" + suggestion_text
        else:
            bot_message = "I couldn't find any areas matching that budget. You might increase it or try a different city."

    return jsonify({'message': bot_message, 'properties': properties})


# --- 5. Run the App ---
if __name__ == '__main__':
    # Bind to all interfaces so the Node proxy can reach it if needed
    app.run(host='0.0.0.0', port=5000, debug=True)
