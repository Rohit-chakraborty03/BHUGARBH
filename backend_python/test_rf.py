import pickle
import pandas as pd

MODEL_PATH = "ml_models/random_forest_model.pkl"
with open(MODEL_PATH, 'rb') as file:
    model = pickle.load(file)

print("Classes:", model.classes_)

test_data = pd.DataFrame([
    {'NRRI_Score': 10, 'NCRI_Score': 100, 'OMSR_Score': 100},  # Low risk?
    {'NRRI_Score': 50, 'NCRI_Score': 50, 'OMSR_Score': 50},    # Med risk?
    {'NRRI_Score': 200, 'NCRI_Score': 10, 'OMSR_Score': 5}     # High risk?
])

preds = model.predict(test_data)
probs = model.predict_proba(test_data)
print("Predictions:", preds)
print("Probabilities:", probs)
