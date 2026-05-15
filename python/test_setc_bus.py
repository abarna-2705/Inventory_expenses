from parser_utils import parse_all_categories

def test_setc_bus():
    # Scenario: SETC Bus Ticket
    text_list = [
        "Corporation : KUMBAKONAM",
        "E-Ticket/Reservation Voucher",
        "Service Start Place : KUMBAKONAM",
        "Service End Place : CHENNAI-KILAMBAKKAM-KCBT",
        "Passenger Start Place : KUMBAKONAM",
        "Passenger End Place : CHENNAI KALAIGNAR CBT",
        "Total Fare : 257.00 Rs.",
        "PNR Number : B78500439",
        "TNSTC"
    ]
    
    print("--- TESTING SETC BUS TICKET ---")
    res = parse_all_categories(text_list)
    print(f"Category: {res.get('category')}")
    print(f"From: {res['details'].get('from')}")
    print(f"To: {res['details'].get('to')}")
    print(f"Total: {res.get('total_fare')}")
    
    if res.get('category') == "Bus Travel":
        print("PASS: Category correctly handled.")
    else:
        print(f"FAIL: Expected Bus Travel, got {res.get('category')}")

    if "KUMBAKONAM" in str(res['details'].get('from')).upper():
        print("PASS: From correctly handled.")
    else:
        print(f"FAIL: Expected KUMBAKONAM, got {res['details'].get('from')}")

    if "CHENNAI" in str(res['details'].get('to')).upper():
        print("PASS: To correctly handled.")
    else:
        print(f"FAIL: Expected CHENNAI..., got {res['details'].get('to')}")

    if res.get('total_fare') == 257.0:
        print("PASS: Total Fare correctly handled.")
    else:
        print(f"FAIL: Expected 257.0, got {res.get('total_fare')}")

if __name__ == "__main__":
    test_setc_bus()
