import easyocr

# 1. Initialize the AI Reader
print("Loading EasyOCR Model into memory...")
reader = easyocr.Reader(['en'])

def extract_text_from_image(cleaned_image_path):
    """
    Reads the binarized image from OpenCV and extracts all text using deep learning.
    """
    print(f"Extracting text from: {cleaned_image_path}")
    
    try:
        # 2. Perform the OCR
        text_fragments = reader.readtext(cleaned_image_path, detail=0)
        
        # 3. Combine the fragments into a single readable string
        full_text = "\n".join(text_fragments)
        
        print("Text successfully extracted!")
        return full_text
        
    except Exception as e:
        print(f"Failed to extract text: {e}")
        return ""

# Quick test block (runs only if you execute this specific file)
if __name__ == "__main__":
    print("EasyOCR Text Extractor Module Ready.")
    