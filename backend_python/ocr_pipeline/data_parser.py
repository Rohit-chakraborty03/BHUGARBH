import re

def parse_extracted_text(raw_text):
    """
    Uses Text Flattening and Regex Lookaheads to parse highly distorted OCR text.
    """
    # Removes all hidden newlines to make it one long string for easier searching
    flat_text = raw_text.replace('\n', ' ')
    
    # Setting up our default values so the app doesn't crash if a field is missing
    extracted_data = {
        "mine_id": "UNKNOWN",
        "mine_name": "UNKNOWN",
        "inspector_name": "UNKNOWN",
        "inspection_date": "UNKNOWN",
        "minor_violations": 0,
        "nrri": 0.0,  # Added default for NRRI (using 0.0 since it's a decimal/float)
        "ncri": 0.0   # Added default for NCRI (using 0.0 since it's a decimal/float)
    }
    
    # 1. Mine ID: Matches "Mine id: 30345"
    mine_id_match = re.search(r'Mine\s*id[\s:\-]+([A-Z0-9\-]+)', flat_text, re.IGNORECASE)
    if mine_id_match:
        extracted_data["mine_id"] = mine_id_match.group(1).strip()
        
    # 2. Inspector: Matches "Inspected By: Abhijeet Quiry"
    inspector_match = re.search(r'Inspected\s*By[\s:\-]+([a-zA-Z\s]+)(?=Date|Total|Mine|$)', flat_text, re.IGNORECASE)
    if inspector_match:
        extracted_data["inspector_name"] = inspector_match.group(1).strip()
        
    # 3. Date: Matches "Date: 30/08/26"
    date_match = re.search(r'Date[\s:\-]+(\d{1,2}[-/\.]\d{1,2}[-/\.]\d{2,4})', flat_text, re.IGNORECASE)
    if date_match:
        extracted_data["inspection_date"] = date_match.group(1).strip()
        
    # 4. Violations: Matches "Total Violations: 5"
    violation_match = re.search(r'Total\s*Violations[\s:\-]*(\d+)', flat_text, re.IGNORECASE)
    if violation_match:
        extracted_data["minor_violations"] = int(violation_match.group(1))

    # 5. NRRI Score: Looks for the word "NRRI SCORE", ignores any weird symbols or words after it, and grabs the first number it sees.
    nrri_match = re.search(r'NRRI\s*SCORE[^0-9]*([\d\.]+)', flat_text, re.IGNORECASE)
    if nrri_match:
        extracted_data["nrri"] = float(nrri_match.group(1))

    # 6. NCRI Score: Looks for the word "NCRI SCORE", ignores any weird symbols or words after it, and grabs the first number it sees.
    ncri_match = re.search(r'NCRI\s*SCORE[^0-9]*([\d\.]+)', flat_text, re.IGNORECASE)
    if ncri_match:
        extracted_data["ncri"] = float(ncri_match.group(1))

    return extracted_data

if __name__ == "__main__":
    pass