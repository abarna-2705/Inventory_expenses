from parser_utils import parse_all_categories
import json

def test_lodge_extraction():
    # Mock OCR text from the provided image
    text_list = [
        "HOTEL HIGHWAY RESIDENCY",
        "a Home away from Home",
        "Tax Invoice No. : 4178",
        "Name: Nandini Bajaj",
        "Nationality: Indian",
        "Arrival Date 19/11/17 Time 6:15PM Dep Date 20/11/17 Time 7 AM Room No. 502 No. of Person 2",
        "Particulars From To Total Days Tariff Amount",
        "Room Charges 19/11/17 20/11/17 1 612/- 612/-",
        "Luxury Tax",
        "Service Tax",
        "GROSS TOTAL",
        "GRAND TOTAL 612.00",
        "Signature of the Guest"
    ]
    
    result = parse_all_categories(text_list)
    print(json.dumps(result, indent=2))
    
    assert result["category"] == "Lodging"
    assert result["total_fare"] == 612.0
    assert result["check_in_date"] == "19/11/17"
    assert result["check_in_time"] == "6:15PM"
    assert result["check_out_date"] == "20/11/17"
    assert result["check_out_time"] == "7 AM"
    assert result["room_no"] == "502"
    assert result["total_persons"] == "2"

if __name__ == "__main__":
    test_lodge_extraction()
    print("\nLodge extraction test PASSED!")
