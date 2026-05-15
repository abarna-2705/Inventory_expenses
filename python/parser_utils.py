"""
parser_utils.py
===============
Smart OCR text parser.
Strategy:
  1. Join ALL extracted lines into a single full-text document.
  2. Scan the entire document with broad patterns to find:
       - ALL dates  (any day/month/year format)
       - ALL times  (any HH:MM or H:MM AM/PM format)
       - ALL amounts (with their surrounding label context)
       - From / To places
       - GST components
  3. Apply priority rules to pick the best match for each field.
"""

import re
import json
import os
from datetime import datetime

# ─────────────────────────────────────────────
# CONSTANTS
# ─────────────────────────────────────────────

AIRLINES = [
    "IndiGo",
    "Indigo",
    "SpiceJet",
    "Air India",
    "Vistara",
    "Akasa",
    "GoAir",
    "GoFirst",
    "AirAsia",
    "Alliance Air",
    "Kingfisher",
]

MONTHS_SHORT = r"(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)"
MONTHS_LONG = r"(?:January|February|March|April|May|June|July|August|September|October|November|December)"
MONTHS_ANY = rf"(?:{MONTHS_LONG}|{MONTHS_SHORT})"


# ─────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────


def clean_number(raw: str) -> float:
    """Convert '14,000.50' / '₹ 14,000' / 'Rs.1400' → 14000.50"""
    raw = re.sub(r"[₹,\s]", "", str(raw))
    raw = re.sub(r"(?i)^(rs\.?|inr)", "", raw).strip()
    try:
        return float(raw)
    except ValueError:
        return 0.0


def is_year(n: float) -> bool:
    """True if the number looks like a calendar year (1900–2099)."""
    return 1900 < n < 2100 and n == int(n)


def is_valid_amount(val, text):
    # ignore flight numbers like 6E-6835
    if re.search(r"[A-Z]{1,3}-\d+", text):
        return False
    return True


def extract_station_code(text, s_map=None):
    if not text:
        return ""
    # 1. Try parentheses first: (SBC)
    m = re.search(r"\(([A-Z]{2,5})\)", text.upper())
    if m:
        code = m.group(1).upper()
        if not s_map or code in s_map:
            return code

    # 2. Try any ALL-CAPS uppercase word (3-5 chars) that exists in the station map
    # Ignore common word collisions that are also station codes (e.g. PAY = Payyanur, CHRG = Chorgi)
    BLACKLIST = [
        "PAY",
        "CASH",
        "NET",
        "UTS",
        "FOR",
        "HIS",
        "THE",
        "ARE",
        "WAS",
        "AMT",
        "INCL",
        "ALL",
        "CHRG",
        "VIA",
        "ONLY",
        "BY",
        "FOR",
        "BILL",
        "TICKET",
        "SLIP",
        "INFO",
    ]
    if s_map:
        upper_text = text.upper()
        for word in re.findall(r"\b[A-Z]{3,5}\b", upper_text):
            if word in s_map and word not in BLACKLIST:
                return word

    return ""


STATION_MAP = {}
STATION_NAMES_LIST = []


def load_station_map():
    global STATION_MAP, STATION_NAMES_LIST
    if STATION_MAP:
        return STATION_MAP

    json_path = os.path.join(os.path.dirname(__file__), "railwayStationsList.json")
    if os.path.exists(json_path):
        try:
            with open(json_path, "r") as f:
                data = json.load(f)
                stations = data.get("stations", [])
                for s in stations:
                    code = s["stnCode"].upper()
                    name = s["stnName"]
                    STATION_MAP[code] = name
                    # Also keep a list of names for direct searching
                    if len(name) > 3:
                        STATION_NAMES_LIST.append(name)
                # Sort names by length descending to match longer names first (e.g., "Agra City" before "Agra")
                STATION_NAMES_LIST.sort(key=len, reverse=True)
        except Exception as e:
            print(f"Error loading station map: {e}")
    return STATION_MAP


# ─────────────────────────────────────────────
# STEP 1 – FULL DOCUMENT BUILD
# ─────────────────────────────────────────────


def build_full_text(text_list: list) -> str:
    """Join all OCR lines into one lowercase searchable string."""
    return " ".join(text_list)


# ─────────────────────────────────────────────
# STEP 2 – DATE EXTRACTION (broad scan)
# ─────────────────────────────────────────────

# Every pattern that looks like a date in any reasonable format
DATE_PATTERNS = [
    # Numeric with varied separators: 07/04/2026, 07-04-26, 07.04.2026, 07 | 04 | 2026, 07 04 2026
    r"(\d{1,2}\s*[\/\-\.\|\:\s]\s*\d{1,2}\s*[\/\-\.\|\:\s]\s*\d{2,4})",
    # ISO-like: 2026-04-07
    r"(\d{4}\s*[\/\-\.\|\:\s]\s*\d{1,2}\s*[\/\-\.\|\:\s]\s*\d{1,2})",
    # Day Month(word) Year: 07 Apr 2026, 07-Apr-26, 7 April 2026, 02.Mar.2016, 12/May/2024
    r"(\d{1,2}\s*[\s\-\.\|\:\/]\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*[\s\-\.,\|\:\/]*\s*\d{2,4})",
    r"(\d{1,2}\s*[\s\-\.\|\:\/]\s*(?:January|February|March|April|May|June|July|August|September|October|November|December)\s*[\s\-\.,\|\:\/]*\s*\d{2,4})",
    # Month(word) Day Year: Apr 07, 2026, April 7 2024
    r"(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{2,4}\b)",
    r"(\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{2,4}\b)",
    # Compact: 07Apr2026, 7April26
    r"(\d{1,2}(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\d{2,4})",
    # Specific IRCTC Pattern: 07-Apr-2026
    r"(\d{2}-[a-zA-Z]{3}-\d{4})",
]

# Global amount matching regex: (optional Rs, INR, ₹, $) followed by numbers with commas and decimals
# This is defined here once; removed shadowing definition below.
AMOUNT_RE_GLOBAL = re.compile(
    r"(?:₹|Rs\.?|INR|\$|Fee)*\s*(\d+(?:\s*[\.,]\s*\d{1,2})?|\d{1,3}(?:\s*,\s*\d{3})*(?:\s*[\.,]\s*\d{1,2})?)\s*(?:₹|Rs\.?|INR|\$|/-)*",
    re.IGNORECASE,
)


def extract_date(text_list: list) -> str:
    """
    Scan for ANY date-like pattern.
    1. First try line-by-line (most reliable).
    2. Then try the full joined text (catches dates split by OCR).
    """
    # 1. Line by Line
    for text in text_list:
        for pat in DATE_PATTERNS:
            m = re.search(pat, text, re.IGNORECASE)
            if m:
                return m.group().strip()

    # 2. Full Text (Joined lines)
    full_text = " ".join(text_list)
    for pat in DATE_PATTERNS:
        m = re.search(pat, full_text, re.IGNORECASE)
        if m:
            return m.group().strip()

    return ""


# ─────────────────────────────────────────────
# STEP 3 – TIME EXTRACTION (broad scan)
# ─────────────────────────────────────────────

TIME_PATTERNS = [
    r"\b\d{1,2}\s*:\s*\d{2}(?:\s*:\s*\d{2})?\s*[APap][Mm]\b",  # 2 : 30 PM / 2:30:00 AM
    r"\b(?:[01]?\d|2[0-3])\s*:\s*[0-5]\d(?:\s*:\s*[0-5]\d)?\b",  # 14 : 30 / 14:30:00
]


def extract_time(text_list: list) -> str:
    """
    Scan every line for ANY time-like pattern.
    12-hour AM/PM format is preferred; 24-hour as fallback.
    """
    # Prefer AM/PM first
    for text in text_list:
        m = re.search(TIME_PATTERNS[0], text)
        if m:
            return m.group().strip()
    # Fallback 24-hour
    for text in text_list:
        m = re.search(TIME_PATTERNS[1], text)
        if m:
            return m.group().strip()
    return ""


# ─────────────────────────────────────────────
# STEP 4 – AMOUNT EXTRACTION (label-aware)
# ─────────────────────────────────────────────

# Use the global AMOUNT_RE_GLOBAL instead of re-defining


def extract_labeled_amount(text_list: list, label_keywords: list) -> float:
    # If the labels suggest this is a final total, we should be less strict about the 'is_year' check
    # because round amounts like 2000.00 are very common.
    is_total_label = any(
        kw in ["total", "sale", "amount", "fare", "grand"]
        for kw in [k.lower() for k in label_keywords]
    )

    for i, text in enumerate(text_list):
        text_lower = text.lower()

        if any(kw in text_lower for kw in label_keywords):
            # 🔹 1. same line
            vals = [
                clean_number(m.group(1))
                for m in AMOUNT_RE_GLOBAL.finditer(text)
                if is_valid_amount(clean_number(m.group(1)), text)
            ]
            # Override is_year if it's a strongly labeled total
            vals = [v for v in vals if v > 0 and (is_total_label or not is_year(v))]

            if vals:
                return vals[-1]  # take LAST (rightmost)

            # 🔹 2. next 2 lines
            for offset in [1, 2]:
                if i + offset < len(text_list):
                    next_line = text_list[i + offset]

                    vals = [
                        clean_number(m.group(1))
                        for m in AMOUNT_RE_GLOBAL.finditer(next_line)
                    ]
                    vals = [
                        v for v in vals if v > 0 and (is_total_label or not is_year(v))
                    ]

                    if vals:
                        return vals[-1]

    return 0.0


def fix_common_ocr_errors(text):
    text = text.replace("Tota}", "Total")
    text = text.replace("-00", ".00")  # 240-00 → 240.00
    return text


def extract_grand_total(text_list: list) -> float:
    """
    Improved total detection:
    1. Try labeled totals first (Specifically prioritizing Rs. for train tickets)
    2. Fallback to highest amount in document
    """

    # Step 1: Try labeled values with high-priority terms
    # Grouped by specificity to ensure specific markers beat generic ones
    priority = [
        [
            "rs.",
            "total amt incl all chrg",
            "total amt",
            "grand total",
            "net total",
            "net payable",
            "total payable",
            "amount payable",
            "net amount",
            "invoice total",
            "bill total",
            "total fare (all inclusive)",
            "total fare",
            "grand amount",
            "final amount",
            "total amount",
            "amount(rs)",
            "sale",
            "amount paid",
            "toll fare",
            "fee rs.",
            "fare details",
            "total trip fare",
            "ride charge",
            "fare",
        ],
        [
            "total fare",
            "ticket fare",
            "amount due",
            "t.cash rs",
            "vouch rs",
            "pay mode: cash",
        ],
        [
            "total",
            "sub total",
            "subtotal",
            "item total",
            "fare amount",
        ],
    ]

    for label_group in priority:
        val = extract_labeled_amount(text_list, label_group)
        if val > 0:
            return val

    return 0.0


# ─────────────────────────────────────────────
# STEP 5 – PLACE EXTRACTION (full-document scan)
# ─────────────────────────────────────────────


def extract_places(text_list: list):
    from_place = ""
    to_place = ""

    full = " ".join(text_list)

    # Normalize text (important for OCR noise)
    full = re.sub(r"\s+", " ", full)

    # ✈️ Flight pattern: CITY TIME CITY TIME

    flight_pattern = re.search(
        r"([A-Za-z]{3,20})\s+\d{1,2}:\d{2}.*?([A-Za-z]{3,20})\s+\d{1,2}:\d{2}",
        full,
        re.IGNORECASE,
    )

    if flight_pattern:
        return (
            flight_pattern.group(1).strip().title(),
            flight_pattern.group(2).strip().title(),
        )

    # Expanded keywords
    # 🔹 High priority: Boarding keywords (actual travel start)
    BOARDING_KEYWORDS = ["boarding at", "boarding from", "boarding point", "boarding"]

    # 🔹 Secondary priority: Booking/Generic keywords
    SECONDARY_FROM = [
        "from",
        "origin",
        "booked from",
        "start place",
        "service start place",
        "passenger start place",
        "starting point",
        "source",
        "departure",
    ]

    TO_KEYWORDS = [
        "to",
        "destination",
        "end place",
        "ending place",
        "service end place",
        "passenger end place",
        "dropping point",
        "arrival",
    ]

    # 🔹 1. Station Code Lookup (Highest Priority for IRCTC/Railway)
    s_map = load_station_map()

    # Pre-scan keywords to see if we should prioritize station code lookup or structured extraction
    is_travel = any(
        x in full.lower()
        for x in [
            "irctc",
            "railway",
            "train",
            "boarding",
            "happy journey",
            "tatkal",
            "sewa",
            "uts",
            "setc",
            "tnstc",
            "corporation",
            "bus travel",
            "bus ticket",
        ]
    )

    if is_travel:
        # Pass 1: Try High-Priority Boarding labels first for 'From'
        for i, text in enumerate(text_list):
            lower = text.lower()
            if not from_place:
                for kw in BOARDING_KEYWORDS:
                    if kw in lower:
                        for offset in [0, 1, 2]:
                            if i + offset < len(text_list):
                                code = extract_station_code(
                                    text_list[i + offset], s_map
                                )
                                if code:
                                    from_place = s_map[code]
                                    break
                        if from_place:
                            break

            # TO (scan simultaneously)
            if not to_place:
                for kw in TO_KEYWORDS:
                    if kw in lower:
                        # Try same line
                        code = extract_station_code(text, s_map)
                        if code:
                            to_place = s_map[code]

                        # Try next line if same line failed
                        if not to_place and i + 1 < len(text_list):
                            code = extract_station_code(text_list[i + 1], s_map)
                            if code:
                                to_place = s_map[code]
                            else:
                                # Fallback to cleaning the next line text if it's a valid candidate
                                candidate = text_list[i + 1].strip()
                                if len(candidate) >= 3 and not any(
                                    x in candidate.upper()
                                    for x in ["TOTAL", "FARE", "RS.", "CASH"]
                                ):
                                    to_place = candidate.title()

                        if to_place:
                            break

        # Pass 2: Fallback to Secondary labels for 'From' if Boarding not found
        if not from_place:
            for i, text in enumerate(text_list):
                lower = text.lower()
                for kw in SECONDARY_FROM:
                    if kw in lower:
                        for offset in [0, 1, 2]:
                            if i + offset < len(text_list):
                                code = extract_station_code(
                                    text_list[i + offset], s_map
                                )
                                if code:
                                    from_place = s_map[code]
                                    break
                        if from_place:
                            break

        # Pass 3: Look for direct code pairs (e.g., AGC KOAA or BSB VIA MAS)
        if not (from_place and to_place):
            for line in text_list:
                line_u = line.upper()
                # Exclude noisy lines like fare/summary
                if any(x in line_u for x in ["TOTAL", "FARE", "RS.", "CASH", "CHRG"]):
                    continue

                codes = []
                for word in re.findall(r"\b[A-Z]{3,5}\b", line_u):
                    if word in s_map and word not in [
                        "PAY",
                        "CASH",
                        "NET",
                        "UTS",
                        "FOR",
                        "HIS",
                        "THE",
                        "ARE",
                        "WAS",
                        "AMT",
                        "INCL",
                        "ALL",
                        "CHRG",
                        "VIA",
                        "ONLY",
                        "BY",
                        "FOR",
                    ]:
                        codes.append(word)
                if len(codes) >= 2:
                    if not from_place:
                        from_place = s_map[codes[0]]
                    if not to_place:
                        to_place = s_map[codes[1]]
                    break

        # Pass 4: Search document for Station Names directly if category is travel
        if is_travel:
            # Look at full text to ensure we don't miss stations not in the top 20 lines
            search_text = " ".join(text_list[:30]).upper()
            found_stations = []

            for name in STATION_NAMES_LIST:
                name_u = name.upper()
                # Find all occurrences and their positions
                for match in re.finditer(rf"\b{re.escape(name_u)}\b", search_text):
                    found_stations.append((match.start(), name))

            # Sort by physical occurrence in the document
            found_stations.sort(key=lambda x: x[0])

            # Deduplicate maintaining textual order
            unique_found = []
            seen_names = set()
            for pos, name in found_stations:
                # Also prevent substring overlaps (like "Chennai Central" vs "Chennai")
                is_sub = any(
                    name.lower() in existing.lower() for existing in seen_names
                )
                if name.lower() not in seen_names and not is_sub:
                    unique_found.append(name)
                    seen_names.add(name.lower())

            if unique_found:
                if not from_place:
                    from_place = unique_found[0].title()
                if not to_place and len(unique_found) > 1:
                    to_place = unique_found[1].title()

        # If we found even ONE via official code/name, we return it to avoid generic capture overwriting it
        if from_place and to_place:
            return from_place, to_place

        # 🔹 2. Try structured "FROM → TO" pattern (BEST for unreserved/UTS/Bus & Metro)
        # ─────────────────────────────
        # 🔹 Handle Metro (Origin/Destination) & Simple Train (UTS "To X")
        # ─────────────────────────────

        # Extract Metro globally across lines to handle spaces
        metro_origin = re.search(
            r"\borigin\s*[:\-\s]+\s*([A-Za-z\s]+)", full, re.IGNORECASE
        )
        if not from_place and metro_origin:
            cand = metro_origin.group(1).strip()
            cand = re.sub(
                r"(?i)(destination|rs\.|rupees|time|date|\d+|via).*", "", cand
            ).strip()
            if len(cand) >= 3:
                from_place = cand.title()

        metro_dest = re.search(
            r"\bdestination\s*[:\-\s]+\s*([A-Za-z\s]+)", full, re.IGNORECASE
        )
        if not to_place and metro_dest:
            cand = metro_dest.group(1).strip()
            cand = re.sub(r"(?i)(rs\.|rupees|time|date|\d+|via).*", "", cand).strip()
            if len(cand) >= 3:
                to_place = cand.title()

        # Line-by-line fallback
        for i, text in enumerate(text_list):
            lower = text.lower()

            # ✅ METRO: ORIGIN / DESTINATION exact next line
            if not from_place and lower.strip() == "origin":
                if i + 1 < len(text_list):
                    from_place = text_list[i + 1].strip().title()

            if not to_place and lower.strip() == "destination":
                if i + 1 < len(text_list):
                    to_place = text_list[i + 1].strip().title()

            # ✅ TRAIN (UTS): "TO XXXX" format
            if not to_place and "to" in lower:
                m = re.search(r"\bto\s+([A-Za-z]{3,40})\b", text, re.IGNORECASE)
                if m:
                    cand = m.group(1).strip().title()
                    # Filter out common noise words
                    if cand.upper() not in ["PAY", "CASH", "THE", "THIS"]:
                        to_place = cand
                elif i + 1 < len(text_list) and lower.strip() == "to":
                    to_place = text_list[i + 1].strip().title()

            # ✅ TRAIN (UTS): "FROM XXXX" format
            if not from_place and "from" in lower:
                m = re.search(r"\bfrom\s+([A-Za-z]{3,40})\b", text, re.IGNORECASE)
                if m:
                    cand = m.group(1).strip().title()
                    if cand.upper() not in ["PAY", "CASH", "THE", "THIS"]:
                        from_place = cand
                elif i + 1 < len(text_list) and lower.strip() == "from":
                    from_place = text_list[i + 1].strip().title()

    route_match = re.search(
        r"\b([A-Z][A-Za-z\s\-,.]{3,40})\s*(?:→|->|to)\s*([A-Z][A-Za-z\s\-,.]{3,40})\b",
        full,
        re.IGNORECASE,
    )

    if route_match:
        p1 = route_match.group(1).strip()
        p2 = route_match.group(2).strip()

        # Strip trailing noise like "JN" or "CITY" or "ADULT" (UTS noise captured in greedy match)
        p1 = re.sub(
            r"(?i)\s+(?:JN\.?|CITY|CENTRAL|TERMINUS|ADULT|CHILD|UTS|RS\.?|CASH).*$",
            "",
            p1,
        ).strip()
        p2 = re.sub(
            r"(?i)\s+(?:JN\.?|CITY|CENTRAL|TERMINUS|ADULT|CHILD|UTS|RS\.?|CASH).*$",
            "",
            p2,
        ).strip()

        c1 = extract_station_code(p1, s_map)
        c2 = extract_station_code(p2, s_map)

        return s_map.get(c1, p1.title()), s_map.get(c2, p2.title())

    # 🔹 3. Keyword-based extraction (if not already done via IRCTC logic)
    # Re-using SECONDARY_FROM + BOARDING_KEYWORDS as a flat list here
    ALL_FROM = BOARDING_KEYWORDS + SECONDARY_FROM
    for i, text in enumerate(text_list):
        lower = text.lower()
        if not from_place:
            for kw in ALL_FROM:
                if kw in lower:
                    m = re.search(
                        rf"{kw}[:\-\s]+([A-Za-z][A-Za-z\s()\-,.]{{2,40}})",
                        text,
                        re.IGNORECASE,
                    )
                    if m:
                        candidate = m.group(1).strip()
                        code = extract_station_code(candidate, s_map)
                        from_place = s_map.get(code, candidate.title())
                        break
        if not to_place:
            for kw in TO_KEYWORDS:
                if kw in lower:
                    m = re.search(
                        rf"{kw}[:\-\s]+([A-Za-z][A-Za-z\s()\-,.]{{2,40}})",
                        text,
                        re.IGNORECASE,
                    )
                    if m:
                        candidate = m.group(1).strip()
                        code = extract_station_code(candidate, s_map)
                        to_place = s_map.get(code, candidate.title())
                        break

    return from_place, to_place


# ─────────────────────────────────────────────
# STEP 6 – GST EXTRACTION
# ─────────────────────────────────────────────


def extract_gst(text_list: list) -> dict:
    gst = {"cgst": 0.0, "sgst": 0.0, "igst": 0.0, "total_gst": 0.0}

    for text in text_list:
        m = re.search(r"CGST[\s@%\d.]*[:\s₹Rs.]*\s*([\d,]+\.?\d*)", text, re.IGNORECASE)
        if m:
            gst["cgst"] = max(gst["cgst"], clean_number(m.group(1)))

        m = re.search(r"SGST[\s@%\d.]*[:\s₹Rs.]*\s*([\d,]+\.?\d*)", text, re.IGNORECASE)
        if m:
            gst["sgst"] = max(gst["sgst"], clean_number(m.group(1)))

        m = re.search(r"IGST[\s@%\d.]*[:\s₹Rs.]*\s*([\d,]+\.?\d*)", text, re.IGNORECASE)
        if m:
            gst["igst"] = max(gst["igst"], clean_number(m.group(1)))

        m = re.search(
            r"(?:Total\s+)?(?:GST|Tax\s*Services?|Tax)\s*[:\s₹Rs.]*\s*([\d,]+\.?\d*)",
            text,
            re.IGNORECASE,
        )
        if m:
            gst["total_gst"] = max(gst["total_gst"], clean_number(m.group(1)))

    if not gst["total_gst"] and (gst["cgst"] or gst["sgst"] or gst["igst"]):
        gst["total_gst"] = round(gst["cgst"] + gst["sgst"] + gst["igst"], 2)

    return {k: v for k, v in gst.items() if v > 0}


# ─────────────────────────────────────────────
# STEP 7 – MERCHANT
# ─────────────────────────────────────────────

SKIP_LINE = re.compile(
    r"(?i)^\s*(\d|invoice|bill|receipt|tax\s*invoice|gst|gstin|phone|mob|date|time|address|sr\.?\s*no|page\s*\d|www\.|http)"
)


def extract_merchant(text_list: list) -> str:
    for text in text_list[:10]:
        t = text.strip()
        if len(t) >= 3 and not SKIP_LINE.match(t) and not re.match(r"^\d", t):
            return t
    return ""


# ─────────────────────────────────────────────
# STEP 8 – MEAL TYPE
# ─────────────────────────────────────────────


def get_meal_type(time_str: str) -> str:
    """Determine Meal Type based on extracted time string."""
    if not time_str:
        return ""

    time_str = time_str.strip().upper()
    time_str = re.sub(r"\s*:\s*", ":", time_str)

    dt = None
    try:
        # Check AM / PM
        if "AM" in time_str or "PM" in time_str:
            time_str = re.sub(r"\s+(AM|PM)", r" \1", time_str)
            if time_str.endswith("AM") or time_str.endswith("PM"):
                if " " not in time_str[:-2]:
                    time_str = time_str[:-2].strip() + " " + time_str[-2:]

            colons = time_str.count(":")
            if colons == 1:
                dt = datetime.strptime(time_str, "%I:%M %p")
            elif colons == 2:
                dt = datetime.strptime(time_str, "%I:%M:%S %p")
        else:
            colons = time_str.count(":")
            if colons == 1:
                dt = datetime.strptime(time_str, "%H:%M")
            elif colons == 2:
                dt = datetime.strptime(time_str, "%H:%M:%S")
    except ValueError:
        return ""

    if not dt:
        return ""

    t_val = dt.hour + dt.minute / 60.0

    if t_val <= 12.0:
        return "Breakfast"
    elif 12.0 < t_val <= 16.5:
        return "Lunch"
    elif 16.5 < t_val <= 19.0:
        return "Snacks"
    else:
        return "Dinner"


# ─────────────────────────────────────────────
# STEP 9 – PNR
# ─────────────────────────────────────────────


def extract_pnr(text_list: list) -> str:
    pnr_re = re.compile(r"\b\d{10}\b|\b[A-Z0-9]{6,10}\b")
    for i, text in enumerate(text_list):
        if "PNR" in text.upper():
            # Check same line
            m = pnr_re.search(text)
            if m:
                return m.group()
            # Check next line
            if i + 1 < len(text_list):
                m = pnr_re.search(text_list[i + 1])
                if m:
                    return m.group()
    return ""


# ─────────────────────────────────────────────
# MAIN PARSER
# ─────────────────────────────────────────────


def fallback_sum_items(text_list):
    values = []

    for text in text_list:
        if re.search(r"\d+\s+\d+\.\d{2}", text):  # item lines
            nums = re.findall(r"\d+\.\d{2}", text)
            if nums:
                values.append(float(nums[-1]))

    return sum(values)


def parse_all_categories(text_list: list) -> dict:
    """
    Entry point called by main.py.
    Reads ALL lines, builds full document, extracts all fields.
    """
    text_list = [fix_common_ocr_errors(t) for t in text_list]
    full_lower = build_full_text(text_list).lower()

    # ── Common fields extracted from full document ──
    date = extract_date(text_list)
    time = extract_time(text_list)
    from_place, to_place = extract_places(text_list)
    gst = extract_gst(text_list)

    data = {
        "category": "Others",
        "merchant": "",
        "date": date,
        "time": time,
        "total_fare": 0.0,
        "details": {
            "from": from_place,
            "to": to_place,
            "gst": gst,
        },
    }

    # ── Category detection ──
    if any(a.lower() in full_lower for a in AIRLINES) or "flight" in full_lower:
        data["category"] = "Air Travel"
        data["details"]["type"] = "Flight"
        for a in AIRLINES:
            if a.lower() in full_lower:
                data["merchant"] = a
                break

    elif any(
        x in full_lower
        for x in [
            "petrol",
            "diesel",
            "fuel",
            "hp station",
            "indian oil",
            "bharat petroleum",
            "hpcl",
            "bpcl",
            "iocl",
            "hindustan petroleum",
            "service station",
            "filling station",
            " fs ",
            "hp",
            "lt.",
            "liter",
            "volume",
        ]
    ):
        data["category"] = "Petrol"

    elif any(
        x in full_lower
        for x in [
            "toll",
            "fastag",
            "highway",
            "lane id",
            "toll collector",
            "toll plaza",
            "toll road",
            "plaza",
            "fee rs",
            "toll fare",
        ]
    ):
        data["category"] = "Toll"

    elif any(
        x in full_lower
        for x in [
            "hotel",
            "lodge",
            "check-in",
            "check in",
            "room no",
            "room rent",
            "rooms",
            "luxury",
            "residency",
            "hotel room",
            "hotel lodge",
        ]
    ):
        data["category"] = "Lodging"

    elif any(
        x in full_lower
        for x in [
            "rapido",
            "uber",
            "ola",
            "ride",
            "ride date",
            "pickup point",
            "drop point",
            "bike ride",
            "car ride",
            "auto ride",
            "total trip fare",
        ]
    ):
        data["category"] = "Cab"
        # Set merchant if found
        for m in ["Rapido", "Uber", "Ola"]:
            if m.lower() in full_lower:
                data["merchant"] = m
                break

    elif "metro" in full_lower:
        data["category"] = "Metro"
        data["details"]["type"] = "Metro"

    elif any(
        x in full_lower
        for x in [
            "irctc",
            "railway",
            "train",
            "happy journey",
            "uts ticket",
            "tatkal",
            "sewa",
            "journey cum reservation",
            "electronic reservation slip",
            "indian railway",
            "reservation slip",
            "ers slip",
        ]
    ):
        data["category"] = "Train Travel"

    elif any(
        x in full_lower
        for x in ["ksrtc", "msrtc", "redbus", "bus ticket", "bus pass", "bus", "tnstc"]
    ):
        data["category"] = "Bus Travel"

    elif "parking" in full_lower:
        data["category"] = "Parking"

    elif any(
        x in full_lower
        for x in [
            "swiggy",
            "zomato",
            "restaurant",
            "cafe",
            "dhaba",
            "food court",
            "meals",
            "dine",
            "bhavan",
            "waiter",
            "table",
        ]
    ):
        data["category"] = "Food"
        data["meal_type"] = get_meal_type(time)

    elif "food" in full_lower:
        data["category"] = "Food"
        data["meal_type"] = get_meal_type(time)

    # ── Merchant fallback ──
    if not data["merchant"]:
        data["merchant"] = extract_merchant(text_list)

    # ── Amount extraction by category ──
    cat = data["category"]

    if cat == "Air Travel":
        data["details"]["pnr"] = extract_pnr(text_list)
        data["details"]["flight_name"] = data["merchant"]
        data["total_fare"] = extract_grand_total(text_list)

    elif cat == "Lodging":
        data["total_fare"] = extract_grand_total(text_list)
        data["details"]["from"] = ""
        data["details"]["to"] = ""

        # Enhanced Lodge Details
        # Flexible for cases like "7 AM" (no colon) or "6:15 PM"
        time_pattern = r"(\d{1,2}(?::\d{2})?\s*(?:AM|PM)?)"

        arrival_date_re = re.compile(
            r"(?:arrival\s*date|check[- ]in\s*date)[:\-\s]+(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})",
            re.IGNORECASE,
        )
        arrival_time_re = re.compile(
            r"arrival.*?time[:\-\s]+" + time_pattern, re.IGNORECASE
        )

        dep_date_re = re.compile(
            r"(?:dep\.?\s*date|departure\s*date|check[- ]out\s*date)[:\-\s]+(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})",
            re.IGNORECASE,
        )
        dep_time_re = re.compile(
            r"(?:dep\.?|departure|check[- ]out).*?time[:\-\s]+" + time_pattern,
            re.IGNORECASE,
        )

        room_no_re = re.compile(r"room\s*no\.?[:\-\s]+([A-Z0-9]+)", re.IGNORECASE)
        person_no_re = re.compile(
            r"(?:no\.? of person|guests|pax)[:\-\s]+(\d+)", re.IGNORECASE
        )

        for line in text_list:
            # Check-in
            if not data.get("check_in_date"):
                m = arrival_date_re.search(line)
                if m:
                    data["check_in_date"] = m.group(1)
            if not data.get("check_in_time"):
                m = arrival_time_re.search(line)
                if m:
                    data["check_in_time"] = m.group(1)

            # Check-out
            if not data.get("check_out_date"):
                m = dep_date_re.search(line)
                if m:
                    data["check_out_date"] = m.group(1)
            if not data.get("check_out_time"):
                m = dep_time_re.search(line)
                if m:
                    data["check_out_time"] = m.group(1)

            # Room and Persons
            if not data.get("room_no"):
                m = room_no_re.search(line)
                if m:
                    data["room_no"] = m.group(1)
            if not data.get("total_persons"):
                m = person_no_re.search(line)
                if m:
                    data["total_persons"] = m.group(1)

        data["details"]["room_rent"] = extract_labeled_amount(
            text_list,
            ["room rent", "room charge", "room rate", "rate per night", "tariff"],
        )
        data["details"]["nights"] = extract_labeled_amount(
            text_list,
            [
                "no. of nights",
                "days",
                "total days",
                "no of days",
                "no. of days",
                "nights",
            ],
        )
        data["details"]["date"] = extract_date(text_list)
        data["details"]["time"] = extract_time(text_list)

    elif cat == "Food":
        data["total_fare"] = extract_grand_total(text_list)
        data["details"]["from"] = ""
        data["details"]["to"] = ""

    elif cat == "Train Travel":
        data["total_fare"] = extract_grand_total(text_list)
        # Look for PNR (typically 10 digits)
        pnr_re = re.compile(r"\b(\d{3}[\-\s]?\d{7}|\d{10})\b")
        for line in text_list:
            m = pnr_re.search(line)
            if m:
                data["details"]["pnr"] = m.group(1).replace("-", "").strip()
                break

        # Explicit Date/Journey scan for Railway fallback
        if not data.get("date"):
            for i, line in enumerate(text_list):
                l_lower = line.lower()
                if any(kw in l_lower for kw in ["journey", "date", "dept", "arrival"]):
                    # Check this line and next for a date pattern
                    for offset in [0, 1]:
                        if i + offset < len(text_list):
                            found = extract_date([text_list[i + offset]])
                            if found:
                                data["date"] = found
                                break
                if data.get("date"):
                    break

    elif cat in ("Local Travel (Cab/Auto)", "Metro"):
        data["total_fare"] = extract_grand_total(text_list)
        data["details"]["booking_fee"] = extract_labeled_amount(
            text_list, ["booking fee", "convenience fee", "service fee", "platform fee"]
        )
        data["details"]["discount"] = extract_labeled_amount(
            text_list, ["discount", "promo", "coupon"]
        )

    elif cat == "Bus Travel":
        data["total_fare"] = extract_grand_total(text_list)

    elif cat == "Toll":
        # Ultra-Priority Amount Scanner for Toll
        toll_fare = extract_labeled_amount(
            text_list,
            ["toll fare", "amount paid", "fee rs.", "amount paid", "fare", "fee"],
        )
        if toll_fare > 0:
            data["total_fare"] = toll_fare
        else:
            data["total_fare"] = extract_grand_total(text_list)

        data["merchant"] = ""
        data["details"]["from"] = ""
        data["details"]["to"] = ""

        # Secondary Mandatory Date Scan for Toll
        if not data.get("date"):
            for i, line in enumerate(text_list):
                if any(
                    kw in line.lower()
                    for kw in ["issue date", "date of issue", "receipt date"]
                ):
                    # Look for date pattern in THIS line or NEXT line
                    for offset in [0, 1]:
                        if i + offset < len(text_list):
                            for pat in DATE_PATTERNS:
                                m = re.search(pat, text_list[i + offset], re.IGNORECASE)
                                if m:
                                    data["date"] = m.group().strip()
                                    break
                        if data.get("date"):
                            break
                if data.get("date"):
                    break

    elif cat == "Cab":
        # Ultra-Priority Date Scan for Cabs (Ride Date)
        ride_date_re = re.compile(
            r"(?:date of ride|ride date)[:\-\s]*([A-Z]{3}\s+\d{1,2}(?:th|st|nd|rd)?\s+\d{4})",
            re.IGNORECASE,
        )
        for line in text_list:
            m = ride_date_re.search(line)
            if m:
                data["date"] = m.group(1).strip()
                break

        data["total_fare"] = extract_grand_total(text_list)

        # Distance extraction (e.g., 15.2 kms, 4.09 km)
        dist_re = re.compile(r"(\d+(?:\.\d+)?)\s*(?:kms?|km)\b", re.IGNORECASE)
        for line in text_list:
            m = dist_re.search(line)
            if m:
                data["details"]["distance"] = m.group(1).strip() + " km"
                break

        # From/To Place Extraction (Pickup/Drop)
        addresses = []
        # Use word-boundary regex to avoid false positives like "3rd" matching "rd"
        address_re = re.compile(
            r"\b(road|street|india|block|gate|garden|vihar|sector|nagar|west bengal|kolkata|delhi|gurugram|haryana|station|howrah|aerocity|airport|hospitality)\b",
            re.IGNORECASE,
        )
        # Detect lines that start with a time prefix: "4:27 PM - actual address"
        time_prefix_re = re.compile(
            r"^\d{1,2}:\d{2}\s*(?:AM|PM)?\s*[-–]\s*(.+)", re.IGNORECASE
        )

        for i, line in enumerate(text_list):
            l_lower = line.lower()

            # Skip meta lines
            if any(
                lab in l_lower
                for lab in [
                    "invoice",
                    "ride id",
                    "total",
                    "fare",
                    "booking",
                    "trip details",
                    "date of ride",
                    "ride date",
                    "customer",
                    "driver",
                ]
            ):
                continue

            # Handle "4:27 PM - Address..." format — extract just the address
            tp_match = time_prefix_re.match(line.strip())
            if tp_match:
                addr = tp_match.group(1).strip()
                if len(addr) > 5 and addr not in addresses:
                    addresses.append(addr)
                continue

            # Deliberate pickup/drop labels — use next line as address
            if any(
                lab in l_lower
                for lab in [
                    "only bike pickup",
                    "pickup:",
                    "drop point",
                    "destination",
                    "from:",
                    "to:",
                ]
            ):
                if i + 1 < len(text_list):
                    addr = text_list[i + 1].strip()
                    if addr and len(addr) > 5 and addr not in addresses:
                        addresses.append(addr)
                continue

            # General address keyword matching with word boundaries
            if address_re.search(line) and len(line.strip()) > 10:
                if line.strip() not in addresses:
                    addresses.append(line.strip())

        if len(addresses) >= 2:
            data["details"]["from"] = addresses[0]
            data["details"]["to"] = addresses[1]
        elif len(addresses) == 1:
            data["details"]["from"] = addresses[0]
            data["details"]["to"] = ""


        # Enhanced Vehicle Number Extraction
        # Patterns: TN06BW7329, 0462, TN-09-BW-7329, DL-1C-AA-1234
        veh_re = re.compile(
            r"([A-Z]{1,2}[-\s]*\d{1,2}[-\s]*[A-Z]{1,3}[-\s]*\d{1,4}|\b\d{4}\b)",
            re.IGNORECASE,
        )
        for line in text_list:
            l_lower = line.lower()
            if any(
                kw in l_lower
                for kw in [
                    "vehicle",
                    "veh.",
                    "reg.",
                    "registration",
                    "reg no",
                    "veh no",
                ]
            ):
                m = veh_re.search(line)
                if m:
                    data["vehicle_number"] = m.group(1).replace("-", "").upper().strip()
                    break

        # Fallback to general pattern scan if label specifically failed
        if not data.get("vehicle_number"):
            for line in text_list:
                if re.search(r"\b[A-Z]{2}\s*\d{2}\s*[A-Z]{1,2}\b", line.upper()):
                    m = veh_re.search(line)
                    if m:
                        data["vehicle_number"] = m.group(1).upper().strip()
                        break

    elif cat == "Petrol":
        data["total_fare"] = extract_grand_total(text_list)
        data["details"]["rate_per_liter"] = extract_labeled_amount(
            text_list,
            [
                "rate per liter",
                "rate/ltr",
                "price/ltr",
                "rate per lt",
                "rate(rs/l)",
                "rate:",
            ],
        )
        data["details"]["qty"] = extract_labeled_amount(
            text_list, ["qty", "volume", "liters", "litres", "ltr", "volume(l)"]
        )

    else:
        data["total_fare"] = extract_grand_total(text_list)
        data["details"]["from"] = ""
        data["details"]["to"] = ""

    # Removed fallback_sum_items override as per request to avoid guessing the total

    # ── Map to Final Nested Categories & Types ──
    final_cat = data.get("category", "Others")

    cat_type_map = {
        "Air Travel": ("Transportation", "Air Travel"),
        "Petrol": ("Others", "Petrol"),
        "Toll": ("Others", "Toll"),
        "Lodging": ("Lodging", "Hotel Room Rent"),
        "Cab": ("Local Travel", "Cab"),
        "Local Travel (Cab/Auto)": ("Local Travel", "Cab"),
        "Local Travel (Metro)": ("Local Travel", "Metro"),
        "Metro": ("Local Travel", "Metro"),
        "Train Travel": ("Transportation", "Train Travel"),
        "Bus Travel": ("Transportation", "Bus Travel"),
        "Parking": ("Others", "Parking"),
        "Food": ("Food", data.get("meal_type") or "Snacks"),
        "Others": ("Others", "Others"),
    }

    if final_cat in cat_type_map:
        new_c, new_t = cat_type_map[final_cat]
        data["category"] = new_c
        data["type"] = new_t
    else:
        data["category"] = "Others"
        data["type"] = "Others"

    # Restore original key names for frontend compatibility (JS expects lowercase)
    cat_name = data.get("category", "Others")
    type_name = data.get("type", "Others")
    merchant_name = data.get("merchant") or ""

    data["category"] = cat_name
    data["type"] = type_name
    data["merchant"] = merchant_name
    # Ensure total_fare is a number for JS
    if "total_fare" not in data or data["total_fare"] == 0.0:
        data["total_fare"] = data.get("total_fare") or 0.0

    # Ensure details exists
    if "details" not in data:
        data["details"] = {}

    # Category specifics for details
    if cat_name == "Lodging":
        data["details"]["check_in_date"] = data.get("check_in_date") or ""
        data["details"]["check_out_date"] = data.get("check_out_date") or ""
        data["details"]["location"] = merchant_name or data["details"].get("location") or ""
        data["details"]["room_no"] = data.get("room_no") or ""

    # Include raw text for the frontend
    data["raw_text"] = text_list

    return data
