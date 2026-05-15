import re

text = "Ride Date: Jan 3rd 2024"
ride_date_re = re.compile(
    r"(?:date of ride|ride date)[:\-\s]*([A-Z]{3}\s+\d{1,2}(?:th|st|nd|rd)?\s+\d{4})",
    re.IGNORECASE,
)
m = ride_date_re.search(text)
if m:
    print(f"Matched: '{m.group(1)}'")
else:
    print("No match")

text2 = "Ride Date : Jan 3rd 2024"
m2 = ride_date_re.search(text2)
if m2:
    print(f"Matched 2: '{m2.group(1)}'")
else:
    print("No match 2")
