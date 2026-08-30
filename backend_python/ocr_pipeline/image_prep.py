import cv2
import numpy as np
import os

def clean_image_for_ocr(image_path, output_dir="../uploads/processed-scans/"):
    """
    Takes a raw uploaded image path, cleans it using OpenCV Simple Thresholding, 
    and saves the processed image ready for EasyOCR.
    """
    print(f"Processing raw image: {image_path}")
    
    # 1. Read the image
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not load image at {image_path}")

    # 2. Convert to Grayscale
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    
    # 3. Simple Thresholding (This prevents the bubble text!)
    # Any pixel darker than 150 becomes solid black (0), the rest become white (255)
    _, binary = cv2.threshold(gray, 150, 255, cv2.THRESH_BINARY)
    
    # 4. Save the cleaned image
    os.makedirs(output_dir, exist_ok=True)
    filename = os.path.basename(image_path)
    processed_path = os.path.join(output_dir, f"cleaned_{filename}")
    
    cv2.imwrite(processed_path, binary)
    print(f"Cleaned image saved to: {processed_path}")
    
    return processed_path

if __name__ == "__main__":
    print("OpenCV Image Preparation Module Ready.")