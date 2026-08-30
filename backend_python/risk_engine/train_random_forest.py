import os
import pickle
import pandas as pd
import psycopg2
from dotenv import load_dotenv
from sklearn.ensemble import RandomForestClassifier
import warnings

warnings.filterwarnings("ignore", category=UserWarning)

def retrain_model_from_database():
    print("Connecting to Neon PostgreSQL database...")
    try:
        # Load variables from Node.js backend environment
        load_dotenv(dotenv_path='../backend_node/.env')
        db_url = os.getenv("DATABASE_URL")
        
        conn = psycopg2.connect(db_url)
        
        query = "SELECT nrri_score, ncri_score, omsr_score, risk_label FROM inspections WHERE is_verified = true;"
        df = pd.read_sql_query(query, conn)
        
        if len(df) < 50:
            print(f"Only {len(df)} verified records found. Minimum 50 required to retrain. Retaining baseline model.")
            return

        print(f"Found {len(df)} records. Retraining Random Forest...")
        
        X = df[['nrri_score', 'ncri_score', 'omsr_score']]
        X.columns = ['NRRI_Score', 'NCRI_Score', 'OMSR_Score']
        y = df['risk_label']

        model = RandomForestClassifier(n_estimators=100, random_state=42)
        model.fit(X, y)

        os.makedirs('ml_models', exist_ok=True)
        with open('ml_models/random_forest_model.pkl', 'wb') as f:
            pickle.dump(model, f)
            
        print("Model successfully updated and saved.")

    except Exception as e:
        print(f"Retraining failed: {e}")
    finally:
        if 'conn' in locals():
            conn.close()

if __name__ == "__main__":
    retrain_model_from_database()