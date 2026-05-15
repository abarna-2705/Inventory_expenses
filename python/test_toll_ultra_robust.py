from parser_utils import parse_all_categories
import json

def test_toll_extraction():
    # Test Case 1: Extreme Spacing (Date, Time, Amount)
    toll_noisy = [
        "SU TOLL ROAD",
        "Date : 02 / 03 / 2016",
        "Time : 10 : 58 : 34 AM",
        "Toll Fare : 47 . 00 Rs."
    ]
    
    # Test Case 2: Fragmented Issue Date
    toll_fragmented = [
        "Welcome to Plaza",
        "ISSUE DATE",
        "25 - 12 - 2023",
        "FEE RS RS 80"
    ]

    print("Testing Ultra-Noisy Spacing...")
    res1 = parse_all_categories(toll_noisy)
    # print(json.dumps(res1, indent=2))
    assert res1["category"] == "Toll"
    assert res1["total_fare"] == 47.0
    assert "02 / 03 / 2016" in res1["date"]
    assert "10 : 58 : 34 AM" in res1["time"]

    print("Testing Fragmented Labels...")
    res2 = parse_all_categories(toll_fragmented)
    # print(json.dumps(res2, indent=2))
    assert res2["category"] == "Toll"
    assert res2["total_fare"] == 80.0
    assert "25 - 12 - 2023" in res2["date"]

if __name__ == "__main__":
    test_toll_extraction()
    print("\nUltra-Robust Toll extraction tests PASSED!")
