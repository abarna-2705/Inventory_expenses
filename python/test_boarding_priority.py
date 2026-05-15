from parser_utils import parse_all_categories

def test_boarding_priority():
    text_list = [
        "Electronic Reservation Slip (ERS)",
        "Booked from: SBC",
        "KSR BENGALURU",
        "MAS",
        "Boarding point: KJM",
        "KRISHNARAJAPURAM",
        "To: MAS",
        "MGR CHENNAI CTL",
        "IRCTC"
    ]
    
    print("--- TESTING BOARDING PRIORITY (SBC vs KJM) ---")
    result = parse_all_categories(text_list)
    
    from_p = result["details"].get("from")
    to_p = result["details"].get("to")
    
    print(f"From: {from_p}")
    print(f"To: {to_p}")
    
    # KJM code resolves to 'Krishnarajapuram' in our map (usually)
    # Let's check the map value for KJM
    if "KRISHNARAJAPURAM" in str(from_p).upper():
        print("PASS: Boarding point prioritized over Booked from.")
    else:
        print("FAIL: Expected Krishnarajapuram (KJM)")

if __name__ == "__main__":
    test_boarding_priority()
