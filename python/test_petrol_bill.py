from parser_utils import parse_all_categories
import json

def test_petrol_hardening():
    # Test Case 1: HP Receipt (The one previously failing)
    hp_text = [
        "हिन्दुस्तान पेट्रोलियम",
        "HP",
        "SRI SIDDESHWARA SWAMY FS",
        "HPCL DEALER",
        "ETTAKODI MALUR TQ",
        "Fuel : PETROL",
        "Density: 7511kg/m3",
        "Rate : Rs.101.50",
        "Sale : Rs.2000.00",
        "Volume : 19.70L",
        "THANK YOU VISIT AGAIN"
    ]
    
    # Test Case 2: IndianOil Receipt
    io_text = [
        "IndianOil",
        "Product : Petrol",
        "Rate(Rs/L) : 096.72",
        "Volume(L) : 00045.92",
        "Amount(Rs) : 04441.38"
    ]
    
    print("Testing HP Extraction...")
    res_hp = parse_all_categories(hp_text)
    print(json.dumps(res_hp, indent=2))
    assert res_hp["category"] == "Petrol", "HP should be categorized as Petrol"
    assert res_hp["total_fare"] == 2000.0
    assert res_hp["details"]["qty"] == 19.7
    assert res_hp["details"]["rate_per_liter"] == 101.5

    print("\nTesting IndianOil Extraction...")
    res_io = parse_all_categories(io_text)
    print(json.dumps(res_io, indent=2))
    assert res_io["category"] == "Petrol", "IndianOil should be categorized as Petrol"
    assert res_io["total_fare"] == 4441.38
    assert res_io["details"]["qty"] == 45.92

if __name__ == "__main__":
    test_petrol_hardening()
    print("\nPetrol Hardening test PASSED!")
