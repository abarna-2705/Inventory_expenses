import sys
import os

# Add the current directory to sys.path to import parser_utils
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from parser_utils import parse_all_categories

def test_rapido_extraction():
    text_list = [
        "rapido",
        "CAR TRIP DETAILS",
        "Ride Date: Jan 3rd 2024",
        "Customer Name: vimal singh virat",
        "Ride Details RD17042787669652536",
        "Driver Name: Niranjan Patel",
        "Vehicle Number: DL1RTB5091",
        "Fare Details ₹800",
        "Ride Charges: ₹800",
        "Rapido Charges: Nil",
        "4:27 PM - 21, Sarita Vihar, New Delhi, Delhi 110076, India",
        "5:40 PM - I-102, I Block, Pocket I, Nirvana Country, Sector 50, Gurugram, Adampur, Haryana 122018, India",
        "This document is issued on request by the passenger..."
    ]

    result = parse_all_categories(text_list)
    
    print("--- Extraction Result ---")
    print(f"Category: {result.get('category')}")
    print(f"Type: {result.get('type')}")
    print(f"Date: {result.get('date')}")
    print(f"Total Fare: {result.get('total_fare')}")
    print(f"Merchant: {result.get('merchant')}")
    print(f"From: {result.get('details', {}).get('from')}")
    print(f"To: {result.get('details', {}).get('to')}")
    
    # Assertions
    assert result.get('category') == "Local Travel", f"Expected Local Travel, got {result.get('category')}"
    assert result.get('type') == "Cab - Ola, Uber & Rapido"
    assert "Jan 3" in result.get('date')
    assert result.get('total_fare') == 800.0
    assert result.get('merchant') == "Rapido"
    assert "Sarita Vihar" in result.get('details', {}).get('from')
    assert "Gurugram" in result.get('details', {}).get('to')
    
    print("\n[SUCCESS] Rapido extraction verified!")

if __name__ == "__main__":
    try:
        test_rapido_extraction()
    except Exception as e:
        print(f"\n[FAILURE] {e}")
        sys.exit(1)
