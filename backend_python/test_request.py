# used for testing risk engine and ocr documents

import requests

BASE_URL = "http://127.0.0.1:3000"

print("-------------------------------------")
print(" 1. TESTING ML RISK ENGINE (WITH OT) ")
print("--------------------------------------")
ml_payload = {
    "nrri": 15.5,
    "ncri": 22.0,
    "illegal_ot_incidents": 2
}
try:
    ml_response = requests.post(f"{BASE_URL}/predict-risk", json=ml_payload)
    print(f"Status: {ml_response.status_code}")
    print(f"Data: {ml_response.json()}\n")
except Exception as e:
    print(f"Failed to connect to ML route: {e}\n")


print("-------------------------------------")
print(" 2. TESTING OCR DOCUMENT PIPELINE    ")
print("--------------------------------------")
# Make sure you have a test image at this exact location!
image_path = "../uploads/raw-scans/sample.jpg" 

try:
    with open(image_path, 'rb') as img:
        files = {'document': img}
        ocr_response = requests.post(f"{BASE_URL}/process-ocr", files=files)
        
    print(f"Status: {ocr_response.status_code}")
    print(f"Data: {ocr_response.json()}")
except FileNotFoundError:
    print(f"⚠️ Could not find {image_path}. Make sure the image exists to test OCR!")
except Exception as e:
    print(f"Failed to connect to OCR route: {e}")
    
    print("\n-------------------------------------")
print(" 3. TESTING CONTRACTOR RISK ENGINE   ")
print("--------------------------------------")
contractor_payload = {
    "mine_id": "M-8892",
    "contractors": [
        {
           
    "contractor_id": "C-001",
    "nrri": 15.5,
    "ncri": 22.0,
    "illegal_ot_incidents": 2,
    "corrective_actions_closed": 0  

        },
        {
            "contractor_id": "C-002",
            "nrri": 10.0,
            "ncri": 5.0,
            "illegal_ot_incidents": 0,
            "corrective_actions_closed": 1
        }
    ]
}

try:
    contractor_response = requests.post(f"{BASE_URL}/predict-contractor-risk", json=contractor_payload)
    print(f"Status: {contractor_response.status_code}")
    print(f"Data: {contractor_response.json()}\n")
except Exception as e:
    print(f"Failed to connect to Contractor route: {e}\n")