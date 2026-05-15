from parser_utils import parse_all_categories

def test_new_tickets():
    # Scenario 1: PRS Ticket (Sampled from image 1)
    prs_text = [
        "PNR NO. 233-1559097",
        "TATKAL SEWA JOURNEY CUM RESERVATION TICKET",
        "VARANASI JN  KOLKATA",
        "AGC KOAA EXP",
        "Total amt incl all chrg Rs. 920.00",
        "T.CASH Rs. 920",
        "IRCTC"
    ]
    
    print("--- TESTING PRS TICKET ---")
    res1 = parse_all_categories(prs_text)
    print(f"Category: {res1.get('category')}")
    print(f"From: {res1['details'].get('from')}") # Should be Varanasi Jn (BSB) or Agra Cantt (AGC)
    print(f"To: {res1['details'].get('to')}")   # Should be Kolkata (KOAA)
    print(f"Total: {res1.get('total_fare')}")   # Should be 920.0
    
    # Scenario 2: UTS Ticket (Sampled from image 2)
    uts_text = [
        "HAPPY JOURNEY",
        "UTS: GOWVE38220",
        "VARANASI CITY TO GORAKHPUR JN.",
        "ADULT 2  CHILD 0",
        "PAY MODE: CASH Rs. 180/-",
        "INDIAN RAILWAY"
    ]
    
    print("\n--- TESTING UTS TICKET ---")
    res2 = parse_all_categories(uts_text)
    print(f"Category: {res2.get('category')}")
    print(f"From: {res2['details'].get('from')}")
    print(f"To: {res2['details'].get('to')}")
    print(f"Total: {res2.get('total_fare')}")

if __name__ == "__main__":
    test_new_tickets()
