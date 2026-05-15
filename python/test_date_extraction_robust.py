import re
import sys
import os

# Mocking the DATE_PATTERNS and extract_date from parser_utils.py 
# to verify locally without imports if needed, but since I'm in the workspace, 
# I can try to import it.

try:
    from parser_utils import extract_date, DATE_PATTERNS
    print("Successfully imported extract_date from parser_utils")
except ImportError:
    print("Could not import from parser_utils, using local copy for testing")
    # Copying the patterns and function here if import fails
    DATE_PATTERNS = [
        r"(\b\d{1,2}\s*[\/\-\.\|\:\s]\s*\d{1,2}\s*[\/\-\.\|\:\s]\s*\d{2,4}\b)",
        r"(\b\d{4}\s*[\/\-\.\|\:\s]\s*\d{1,2}\s*[\/\-\.\|\:\s]\s*\d{1,2}\b)",
        r"(\b\d{1,2}\s*[\s\-\.\|\:]\s*(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s*[\s\-\.,\|\:]*\s*\d{2,4}\b)",
        r"(\b\d{1,2}\s*[\s\-\.\|\:]\s*(?:January|February|March|April|May|June|July|August|September|October|November|December)\s*[\s\-\.,\|\:]*\s*\d{2,4}\b)",
        r"(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{2,4}\b)",
        r"(\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{2,4}\b)",
        r"(\d{1,2}(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\d{2,4})",
        r"(\d{2}-[a-zA-Z]{3}-\d{4})",
    ]

    def extract_date(text_list):
        for text in text_list:
            for pat in DATE_PATTERNS:
                m = re.search(pat, text, re.IGNORECASE)
                if m: return m.group().strip()
        full_text = " ".join(text_list)
        for pat in DATE_PATTERNS:
            m = re.search(pat, full_text, re.IGNORECASE)
            if m: return m.group().strip()
        return ""

test_cases = [
    (["Bill Date: 12/05/2024"], "12/05/2024"),
    (["Date: 07-Apr-2026"], "07-Apr-2026"),
    (["Transaction on 12 | 05 | 2024"], "12 | 05 | 2024"),
    (["Date:", "12/05/2024"], "12/05/2024"), # Split across lines
    (["Date: 12", "May", "2024"], "12 May 2024"), # Split across multiple lines
    (["07 Oct 2025 at 14:30"], "07 Oct 2025"),
    (["Invoice No: 123", "Date 24.12.23"], "24.12.23"),
    (["12 May 2024"], "12 May 2024"),
    (["12-May-2024"], "12-May-2024"),
    (["12/May/2024"], "12/May/2024"),
    (["Date 12 05 2024"], "12 05 2024"), # Spaces as separators
]

failed = 0
for i, (input_list, expected) in enumerate(test_cases):
    result = extract_date(input_list)
    if result == expected:
        print(f"Test {i+1} PASSED: {input_list} -> {result}")
    else:
        print(f"Test {i+1} FAILED: {input_list} -> Expected: '{expected}', Got: '{result}'")
        failed += 1

if failed == 0:
    print("\nAll tests passed!")
else:
    print(f"\n{failed} tests failed.")
