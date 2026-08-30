import re
import json

def parse_extracted_text(raw_text):
    """
    Uses Text Flattening and Regex Lookaheads to parse highly distorted OCR text.
    """
    # 1. Flatten the text to destroy all hidden line breaks!
    flat_text = raw_text.replace('\n', ' ')
    
    extracted_data = {
        "mine_name": None,
        "inspector_name": None,
        "inspection_date": None,
        "minor_violations": 0
    }
    
    # 2. Mine Name: Grabs everything UNTIL it sees the word Inspected, Date, or Total
    mine_match = re.search(r'(?:Mine Name|Name of Mine|Colliery|Mine|Project)[\s:\-]+(.*?)(?=Inspected|Inspector|Officer|Date|Total|$)', flat_text, re.IGNORECASE)
    if mine_match:
        extracted_data["mine_name"] = mine_match.group(1).strip()
        
    # 3. Inspector Name: Grabs everything UNTIL it sees the word Date or Total
    inspector_match = re.search(r'(?:Inspector|Inspected By|Name of Inspector|Officer)[\s:\-]+(.*?)(?=Date|Total|Mine|$)', flat_text, re.IGNORECASE)
    if inspector_match:
        extracted_data["inspector_name"] = inspector_match.group(1).strip()
        
    # 4. Date 
    date_match = re.search(r'\b(\d{1,2}[-/\s][a-zA-Z]{3,}[-/\s]\d{2,4}|\d{2,4}[-/]\d{2}[-/]\d{2,4})\b', flat_text)
    if date_match:
        extracted_data["inspection_date"] = date_match.group(1)
        
    # 5. Violations 
    violation_match = re.search(r'(?:Violations|Total Violations|No of persons killed|Injured)[\s:\-]*(\d+)', flat_text, re.IGNORECASE)
    if violation_match:
        extracted_data["minor_violations"] = int(violation_match.group(1))

    return extracted_data

if __name__ == "__main__":
    pass