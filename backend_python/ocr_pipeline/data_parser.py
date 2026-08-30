import re

def parse_extracted_text(raw_text):
    """
    Uses Text Flattening and Regex Lookaheads to parse highly distorted OCR text.
    """
    # 1. Flatten the text to destroy all hidden line breaks!
    flat_text = raw_text.replace('\n', ' ')
    
    # Update: Set all text defaults to "UNKNOWN" instead of None
    extracted_data = {
        "mine_id": "UNKNOWN",
        "mine_name": "UNKNOWN",
        "inspector_name": "UNKNOWN",
        "inspection_date": "UNKNOWN",
        "minor_violations": 0
    }
    
    # 2. Mine ID: Look for Mine ID followed by alphanumeric characters or dashes
    mine_id_match = re.search(r'Mine ID[\s:\-]+([A-Z0-9\-]+)', flat_text, re.IGNORECASE)
    if mine_id_match:
        extracted_data["mine_id"] = mine_id_match.group(1).strip()

    # 3. Mine Name: Added (?!\s*ID) so it completely ignores "Mine ID"
    mine_match = re.search(r'(?:Mine Name|Name of Mine|Colliery|Mine(?!\s*ID)|Project)[\s:\-]+(.*?)(?=Inspected|Inspector|Officer|Date|Total|Mine ID|$)', flat_text, re.IGNORECASE)
    if mine_match:
        # Strip trailing spaces/colons to keep it clean
        name_clean = mine_match.group(1).strip(" -:")
        if name_clean:
            extracted_data["mine_name"] = name_clean
        
    # 4. Inspector Name: Grabs everything UNTIL it sees the word Date or Total
    inspector_match = re.search(r'(?:Inspector|Inspected By|Name of Inspector|Officer)[\s:\-]+(.*?)(?=Date|Total|Mine|$)', flat_text, re.IGNORECASE)
    if inspector_match:
        inspector_clean = inspector_match.group(1).strip(" -:")
        if inspector_clean:
            extracted_data["inspector_name"] = inspector_clean
        
    # 5. Date 
    date_match = re.search(r'\b(\d{1,2}[-/\s][a-zA-Z]{3,}[-/\s]\d{2,4}|\d{2,4}[-/]\d{2}[-/]\d{2,4})\b', flat_text)
    if date_match:
        extracted_data["inspection_date"] = date_match.group(1)
        
    # 6. Violations 
    violation_match = re.search(r'(?:Violations|Total Violations|No of persons killed|Injured)[\s:\-]*(\d+)', flat_text, re.IGNORECASE)
    if violation_match:
        extracted_data["minor_violations"] = int(violation_match.group(1))

    return extracted_data

if __name__ == "__main__":
    pass