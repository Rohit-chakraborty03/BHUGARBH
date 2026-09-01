import tempfile
import os
import re
import math
from datetime import datetime
from flask import Flask, request, jsonify
import pickle
import pandas as pd
from PIL import Image

from ocr_pipeline.image_prep import clean_image_for_ocr
from ocr_pipeline.text_extractor import extract_text_from_image
from ocr_pipeline.data_parser import parse_extracted_text
from risk_engine.risk_evaluator import get_risk_label

app = Flask(__name__)

MODEL_PATH = "ml_models/random_forest_model.pkl"
with open(MODEL_PATH, 'rb') as file:
    model = pickle.load(file)


def haversine_meters(lat1, lon1, lat2, lon2):
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def compute_risk(nrri, ncri, illegal_ot, corrective_actions_closed=0):
    """
    Computes OMSR based on the PDF Option 2 formula:
    OMSR = (NCRI / (NRRI + 1)) * 100
    And predicts AI risk using the Random Forest model probabilities.
    """
    # 1. Official OMSR (PDF Formula) scaled to 100 max
    omsr = min((ncri / (nrri + 1)) * 45, 100.0)
    
    # 2. AI Predicted Risk (Random Forest)
    input_features = pd.DataFrame([{
        'NRRI_Score': nrri,
        'NCRI_Score': ncri,
        'OMSR_Score': min((ncri / (nrri + 1)) * 45, 100.0) 
    }])
    
    # Use predict_proba to get confidence levels for [Low(0), Medium(1), High(2)]
    probs = model.predict_proba(input_features)[0]
    
    # Map probabilities to a 0-100 risk scale
    # Low Risk (class 0) contributes 0
    # Medium Risk (class 1) contributes 50 points
    # High Risk (class 2) contributes 100 points
    base_risk_score = (probs[1] * 50.0) + (probs[2] * 100.0)
    
    # We maintain the penalty logic on the AI score for real-time features
    adjusted_risk_score = base_risk_score
    if illegal_ot > 0:
        adjusted_risk_score += illegal_ot * 2.5  # Penalize (increase risk)
    if corrective_actions_closed > 0:
        adjusted_risk_score -= corrective_actions_closed * 1.5 # Boost (decrease risk)

    # Clamp both ends so category thresholds (0-100) stay meaningful
    final_risk_score = max(min(adjusted_risk_score, 100.0), 0.0)

    # Generate True Predictive Text Warnings
    predictive_alerts = []
    
    # Analyze geological risks (using NRRI as proxy since high NRRI means high risk)
    if nrri >= 100:
        predictive_alerts.append("High probability of strata failure / roof collapse predicted.")
    elif nrri >= 50:
        predictive_alerts.append("Elevated risk of localized geological instability detected.")
        
    # Analyze human factors
    if illegal_ot > 0:
        predictive_alerts.append(f"Severe risk of human-error accidents due to worker fatigue ({illegal_ot} OT incidents).")
        
    # Analyze safety management (using NCRI as proxy since low NCRI means low compliance)
    if ncri < 40:
        predictive_alerts.append("Systemic safety management breakdown predicted. Immediate audit required.")
    elif ncri < 70:
        predictive_alerts.append("Declining compliance trends indicate elevated operational risk.")
        
    # If no specific triggers hit, but risk is still high
    if len(predictive_alerts) == 0 and final_risk_score >= 70:
        predictive_alerts.append("General operational anomaly detected. Pre-emptive inspection advised.")

    # Return OMSR (official), base_risk (AI), final_risk (AI with penalties), and alerts
    return omsr, base_risk_score, final_risk_score, predictive_alerts


@app.route('/verify-geo-watermark', methods=['POST'])
def verify_geo_watermark():
    try:
        if 'document' not in request.files:
            return jsonify({"status": "error", "message": "No document uploaded"}), 400

        claimed_lat = request.form.get('latitude')
        claimed_lng = request.form.get('longitude')

        if not claimed_lat or not claimed_lng:
            return jsonify({"status": "success", "geo_mismatch": None, "reason": "no_claimed_coords"})

        claimed_lat = float(claimed_lat)
        claimed_lng = float(claimed_lng)

        file = request.files['document']
        temp_dir = tempfile.gettempdir()
        raw_path = os.path.join(temp_dir, f"geo_{file.filename}")
        file.save(raw_path)

        # Crop just the watermark strip — bottom ~9% of the image, matching
        # the bar drawn client-side in form-handler.js's applyWatermarkToImage
        img = Image.open(raw_path)
        width, height = img.size
        bar_height = max(60, round(height * 0.09))
        cropped = img.crop((0, height - bar_height, width, height))

        cropped_path = os.path.join(temp_dir, f"geo_crop_{file.filename}")
        cropped.save(cropped_path)

        cleaned_path = clean_image_for_ocr(cropped_path, output_dir=temp_dir + os.sep)
        extracted_text = extract_text_from_image(cleaned_path)

        lat_match = re.search(r"LAT[:\s]*(-?\d+\.\d+)", extracted_text)
        lng_match = re.search(r"LNG[:\s]*(-?\d+\.\d+)", extracted_text)

        for p in [raw_path, cropped_path, cleaned_path]:
            if os.path.exists(p):
                os.remove(p)

        if not lat_match or not lng_match:
            return jsonify({"status": "success", "geo_mismatch": True, "reason": "watermark_unreadable"})

        ocr_lat = float(lat_match.group(1))
        ocr_lng = float(lng_match.group(1))
        distance_m = haversine_meters(claimed_lat, claimed_lng, ocr_lat, ocr_lng)
        MISMATCH_THRESHOLD_METERS = 500  # allows for OCR digit misreads

        return jsonify({
            "status": "success",
            "geo_mismatch": distance_m > MISMATCH_THRESHOLD_METERS,
            "distance_meters": round(distance_m, 1),
            "ocr_extracted": {"lat": ocr_lat, "lng": ocr_lng}
        })

    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route('/predict-risk', methods=['POST'])
def predict_risk_api():
    try:
        data = request.json
        mine_id = data.get("mine_id", "Unknown")
        nrri = float(data.get("nrri", 0))
        ncri = float(data.get("ncri", 100))
        illegal_ot = int(data.get("illegal_ot_incidents", 0))
        corrective_actions = int(data.get("corrective_actions_closed", 0))

        omsr, base_risk, final_risk, predictive_alerts = compute_risk(nrri, ncri, illegal_ot, corrective_actions)

        risk_category = get_risk_label(final_risk)

        return jsonify({
            "mine_id": mine_id,
            "calculated_omsr": omsr,
            "base_model_risk": base_risk,
            "adjusted_risk_score": final_risk,
            "risk_category": risk_category,
            "predictive_alerts": predictive_alerts,
            "timestamp": datetime.now().isoformat()
        })
    except Exception as e:
        import traceback
        tb = traceback.format_exc()
        print("ERROR IN PREDICT_RISK:", tb)
        return jsonify({"status": "error", "message": str(e), "traceback": tb}), 400


@app.route('/process-ocr', methods=['POST'])
def process_ocr():
    try:
        if 'document' not in request.files:
            return jsonify({"status": "error", "message": "No document uploaded"}), 400

        file = request.files['document']

        # Save outside the workspace so VS Code / the dev server doesn't
        # trigger a reload on file writes
        temp_dir = tempfile.gettempdir()
        raw_path = os.path.join(temp_dir, file.filename)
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


@app.route('/predict-contractor-risk', methods=['POST'])
def predict_contractor_risk():
    try:
        data = request.json
        mine_id = data.get('mine_id', 'UNKNOWN')
        contractors = data.get('contractors', [])

        if not isinstance(contractors, list):
            return jsonify({"status": "error", "message": "contractors must be a list"}), 400

        processed_contractors = []
        total_risk = 0

        for contractor in contractors:
            if not isinstance(contractor, dict):
                return jsonify({"status": "error", "message": "each contractor must be an object"}), 400

            nrri = float(contractor.get('nrri', 0))
            ncri = float(contractor.get('ncri', 0))
            ot = float(contractor.get('illegal_ot_incidents', 0))
            closed_actions = float(contractor.get('corrective_actions_closed', 0))

            omsr, base_risk, final_risk = compute_risk(nrri, ncri, ot, closed_actions)
            risk_category = get_risk_label(final_risk)

            total_risk += final_risk

            contractor['calculated_omsr'] = round(omsr, 2)
            contractor['base_risk_score'] = base_risk
            contractor['final_risk_score'] = final_risk
            contractor['risk_category'] = risk_category
            processed_contractors.append(contractor)

        # Sort highest risk to top
        processed_contractors.sort(key=lambda x: x['final_risk_score'], reverse=True)

        avg_mine_risk = total_risk / len(contractors) if contractors else 0

        return jsonify({
            "status": "success",
            "mine_id": mine_id,
            "average_mine_risk": round(avg_mine_risk, 2),
            "average_risk_category": get_risk_label(avg_mine_risk),
            "contractors": processed_contractors
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 400


if __name__ == '__main__':
    # debug reloader left off: known to hang/reset connections on Windows dev setups
    app.run(port=5000, debug=True, use_reloader=False)