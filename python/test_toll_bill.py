from parser_utils import parse_all_categories
import json

def test_toll_extraction():
    # Test Case 1: SU TOLL ROAD (Image 1)
    toll_1 = [
        "SU TOLL ROAD Pvt.Ltd.",
        "Veeracholapuram,West",
        "Toll Plaza. NH-79",
        "Date: 02-Mar-2016 10:58:34 AM",
        "Lane: 7",
        "Vehicle Number: TN06BW7329",
        "Amount Paid Paid: Rs.47.00"
    ]
    
    # Test Case 2: NHAI (Image 2) - Real image likely had a date
    toll_2 = [
        "SRI SAI ENTERPRISES",
        "NATIONAL HIGHWAYS AUTHORITY OF INDIA",
        "Receipt of Payment of Fee",
        "Toll Plaza Location : Km. 28/000 to PARANUR",
        "Date : 28 / 02 / 2016",
        "Vehicle Reg.No. TN22CK1234",
        "Fee Rs. Rs. 60/-"
    ]

    # Test Case 3: GF TOLL (Image 3)
    toll_3 = [
        "GF TOLL ROAD PVT. LTD.",
        "BS1 TOLL PLAZA",
        "Veh.No.0462",
        "Toll Fare: 37.00 Rs.",
        "Issue Date: 25/12/2018 09:34:06"
    ]
    
    # Test Case 4: IVRCL-Chengapalli (Image 4)
    toll_4 = [
        "National Highways Authority of India",
        "Welcome To IVRCL-Chengapalli Tollways Ltd",
        "LANE ID : LANE5",
        "DATE: 02/03/2016",
        "REG. NO: TN09BW7329",
        "TOLL COLLECTOR : ALPRASAD",
        "TIME : 07:46:21",
        "TOLL FARE: Rs.80"
    ]

    # Test Case 5: Spaced Date & fragmented
    toll_5 = [
        "HIGHWAY TOLL",
        "ISSUE DATE",
        "02 / 03 / 2024",
        "LANE-01",
        "Amount: 100.00"
    ]

    print("Testing SU TOLL ROAD...")
    res1 = parse_all_categories(toll_1)
    assert res1["category"] == "Toll"
    assert res1["total_fare"] == 47.0
    assert "2016" in res1["date"]

    print("Testing NHAI (Case 2 - Spaced Date)...")
    res2 = parse_all_categories(toll_2)
    assert res2["category"] == "Toll"
    assert res2["total_fare"] == 60.0
    assert "28 / 02 / 2016" in res2["date"]

    print("Testing GF TOLL (Image 3)...")
    res3 = parse_all_categories(toll_3)
    assert res3["category"] == "Toll"
    assert res3["total_fare"] == 37.0
    assert res3["date"] == "25/12/2018"

    print("Testing IVRCL-Chengapalli (Image 4)...")
    res4 = parse_all_categories(toll_4)
    assert res4["category"] == "Toll"
    assert res4["total_fare"] == 80.0
    assert res4["date"] == "02/03/2016"

    print("Testing Fragmented Date (Case 5)...")
    res5 = parse_all_categories(toll_5)
    assert res5["category"] == "Toll"
    # res5["date"] should be found via secondary pass if primary failed
    assert "02 / 03 / 2024" in res5["date"]

if __name__ == "__main__":
    test_toll_extraction()
    print("\nAll Toll Gate extraction tests PASSED!")
