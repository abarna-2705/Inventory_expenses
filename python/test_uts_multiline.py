from parser_utils import parse_all_categories

def test_uts_multiline():
    # Scenario: Multiline UTS Ticket
    text_list = [
        "HAPPY JOURNEY",
        "VARANASI CITY",
        "TO",
        "GORAKHPUR JN.",
        "ADULT 2  CHILD 0",
        "Rs. 180/-",
        "INDIAN RAILWAY"
    ]
    
    print("--- TESTING MULTILINE UTS TICKET ---")
    res = parse_all_categories(text_list)
    print(f"Category: {res.get('category')}")
    print(f"From: {res['details'].get('from')}")
    print(f"To: {res['details'].get('to')}")
    print(f"Total: {res.get('total_fare')}")
    
    # Check if To is Gorakhpur (Jn)
    to_p = str(res['details'].get('to'))
    if "GORAKHPUR" in to_p.upper():
        print("PASS: Multiline TO correctly handled.")
    else:
        print(f"FAIL: Expected Gorakhpur, got {to_p}")

    # Check if Total is 180.0
    if res.get('total_fare') == 180.0:
        print("PASS: Rs. priority correctly handled.")
    else:
        print(f"FAIL: Expected 180.0, got {res.get('total_fare')}")

if __name__ == "__main__":
    test_uts_multiline()
