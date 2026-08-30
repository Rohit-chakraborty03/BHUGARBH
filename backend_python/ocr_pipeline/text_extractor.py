import easyocr

# 1. Initialize the AI Reader
# We specify ['en'] for English. 
# Note: If your mine documents are bilingual, you can easily do ['en', 'hi'] for English and Hindi!
print("Loading EasyOCR Model into memory...")
reader = easyocr.Reader(['en'])

def extract_text_from_image(cleaned_image_path):
    """
    Reads the binarized image from OpenCV and extracts all text using deep learning.
    """
    print(f"Extracting text from: {cleaned_image_path}")
    
    try:
        # 2. Perform the OCR
        # detail=0 tells EasyOCR to just give us the text strings, 
        # ignoring the mathematical bounding boxes of where the text was found on the page.
        text_fragments = reader.readtext(cleaned_image_path, detail=0)
        
        # 3. Combine the fragments into a single readable string
        # We join them with a newline so it reads like a standard document
        full_text = "\n".join(text_fragments)
        
        print("Text successfully extracted!")
        return full_text
        
    except Exception as e:
        print(f"Failed to extract text: {e}")
        return ""

# Quick test block (runs only if you execute this specific file)
if __name__ == "__main__":
    print("EasyOCR Text Extractor Module Ready.")
    # test_path = "../uploads/processed-scans/cleaned_test_certificate.jpg"
    # result = extract_text_from_image(test_path)
    # print(result)