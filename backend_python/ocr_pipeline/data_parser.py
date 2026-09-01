import re

def parse_extracted_text(raw_text):
    """
    Uses Text Flattening and Regex Lookaheads to parse highly distorted OCR text.
    """
    flat_text = raw_text.replace('\n', ' ')
    
    extracted_data = {
        "mine_id": "UNKNOWN",
        "mine_name": "UNKNOWN",
        "inspector_name": "UNKNOWN",
        "inspection_date": "UNKNOWN",
        "minor_violations": 0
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

    return extracted_data

if __name__ == "__main__":
    pass