from parser_utils import parse_all_categories
import json

def test_cab_extraction():
    # Test Case 1: Rapido Trip Details (Image 1)
    # Fragmented breakup image
    cab_1 = [
        "Trip Earning Breakup",
        "Total Trip Fare",
        "₹ 66.0",
        "Distance Fare (5.78 kms)"
    ]
    
    # Test Case 2: Rapido Bike Ride (Image 2)
    cab_2 = [
        "Bike Ride",
        "01 Dec 2025 • 09:40 PM",
        "₹148",
        "Address details",
        "Only Bike Pickup",
        "Howrah Railway Station, 4/4, Howrah West Bengal",
        "2, N Purbachal Garden Rd, Kolkata",
        "33.2 mins • 15.2 kms",
        "Total Fare ₹148.0"
    ]

    # Test Case 3: Rapido Car Trip (Image 3)
    cab_3 = [
        "rapido",
        "CAR TRIP DETAILS",
        "Ride Date: Jan 3rd 2024",
        "Fare Details ₹800",
        "4:27 PM - 21, Sarita Vihar, New Delhi",
        "5:40 PM - Nirvana Country, Sector 50, Gurugram"
    ]
    
    # Test Case 4: General Cab (Image 4)
    cab_4 = [
        "Cab Economy",
        "Date of Ride Jul 25th 2025, 17:28",
        "Total Amount ₹358.0",
        "Holiday Inn Gate No 3 - Aerocity, New Delhi",
        "Asset Area 12 Hospitality District, New Delhi",
        "4.09 km DISTANCE"
    ]

    print("Testing Rapido Breakup (Image 1)...")
    res1 = parse_all_categories(cab_1)
    assert res1["category"] == "Cab"
    assert res1["total_fare"] == 66.0
    assert "5.78 km" in res1["details"]["distance"]

    print("Testing Rapido Bike Ride (Image 2)...")
    res2 = parse_all_categories(cab_2)
    assert res2["category"] == "Cab"
    assert res2["total_fare"] == 148.0
    assert "15.2 km" in res2["details"]["distance"]
    assert "Howrah" in res2["details"]["from"]
    assert "Purbachal" in res2["details"]["to"]
    assert "01 Dec 2025" in res2["date"]

    print("Testing Rapido Car Trip (Image 3)...")
    res3 = parse_all_categories(cab_3)
    assert res3["category"] == "Cab"
    assert res3["total_fare"] == 800.0
    assert "Vihar" in res3["details"]["from"]
    assert "Gurugram" in res3["details"]["to"]
    assert "Jan 3rd 2024" in res3["date"]

    print("Testing Gen Cab (Image 4)...")
    res4 = parse_all_categories(cab_4)
    assert res4["category"] == "Cab"
    assert res4["total_fare"] == 358.0
    assert "Holiday Inn" in res4["details"]["from"]
    assert "Asset Area" in res4["details"]["to"]
    assert "Jul 25th 2025" in res4["date"]
    assert "4.09 km" in res4["details"]["distance"]

if __name__ == "__main__":
    test_cab_extraction()
    print("\nAll Cab extraction tests PASSED!")
