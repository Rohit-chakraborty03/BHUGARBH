import os
from flask import Flask, request, jsonify
import pickle
import pandas as pd
from ocr_pipeline.image_prep import clean_image_for_ocr
from ocr_pipeline.text_extractor import extract_text_from_image
from ocr_pipeline.data_parser import parse_extracted_text

app = Flask(__name__)

MODEL_PATH = "ml_models/random_forest_model.pkl"
with open(MODEL_PATH, 'rb') as file:
    model = pickle.load(file)

@app.route('/predict-risk', methods=['POST'])
def predict_risk():
    try:
        data = request.json
        mine_id = data.get('mine_id', 'UNKNOWN')
        nrri = float(data.get('nrri', 0))
        ncri = float(data.get('ncri', 0))
        illegal_ot = float(data.get('illegal_ot_incidents', 0))
        
        c_constant = 45
        omsr = min((ncri / (nrri + 1)) * c_constant, 100.0)
        
        input_features = pd.DataFrame([{
            'NRRI_Score': nrri,
            'NCRI_Score': ncri,
            'OMSR_Score': omsr
        }])
        
        base_risk_score = int(model.predict(input_features)[0])
        
        if illegal_ot > 0:
            adjusted_risk_score = base_risk_score + (illegal_ot * 2.5)
        else:
            adjusted_risk_score = base_risk_score
        
        return jsonify({
            "status": "success",
            "mine_id": mine_id,
            "calculated_omsr": round(omsr, 2),
            "ai_predicted_risk_label": base_risk_score,
            "adjusted_risk_score": adjusted_risk_score
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400

@app.route('/process-ocr', methods=['POST'])
def process_ocr():
    try:
        if 'document' not in request.files:
            return jsonify({"status": "error", "message": "No document uploaded"}), 400
            
        file = request.files['document']
        
        raw_dir = "../uploads/raw-scans"
        os.makedirs(raw_dir, exist_ok=True)
        raw_path = os.path.join(raw_dir, file.filename)
        file.save(raw_path)
        
        cleaned_image_path = clean_image_for_ocr(raw_path)
        raw_text = extract_text_from_image(cleaned_image_path)
        structured_data = parse_extracted_text(raw_text)
        
        return jsonify({
            "status": "success",
            "extracted_data": structured_data
        })

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == '__main__':
    app.run(port=5000, debug=True)