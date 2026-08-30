# used for testing risk engine and ocr documents

import requests

BASE_URL = "http://127.0.0.1:5000"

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