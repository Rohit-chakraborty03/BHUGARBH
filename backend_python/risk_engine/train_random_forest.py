import pickle
import pandas as pd
import psycopg2
from sklearn.ensemble import RandomForestClassifier
import warnings

# Suppress the scikit-learn version warnings for cleaner terminal output
warnings.filterwarnings("ignore", category=UserWarning)

def retrain_model_from_database():
    """
    1. Connects to PostgreSQL to fetch live inspection records.
    2. Retrains the model if there is enough data.
    3. Saves the updated model.
    """
    print("Connecting to PostgreSQL database...")
    
    try:
        # 1. Connect to Rohit's PostgreSQL database
        # (Ensure these match the credentials in backend_node/.env)
        conn = psycopg2.connect(
            dbname="smart_coal_db", 
            user="postgres", 
            password="your_password", 
            host="localhost", 
            port="5432"
        )
        
        # 2. Fetch the live user data using pandas
        query = "SELECT nrri_score, ncri_score, omsr_score, risk_label FROM inspections WHERE is_verified = true;"
        df = pd.read_sql_query(query, conn)
        
        # 3. Check if we have enough data to train a reliable model
        if len(df) < 50:
            print(f"Only {len(df)} verified records found. We need at least 50 to safely retrain. Keeping the current baseline model.")
            return

        print(f"Found {len(df)} live records. Retraining the ML Risk Engine...")

        # 4. Prepare the data
        X = df[['nrri_score', 'ncri_score', 'omsr_score']]
        # Ensure column names match what the original model expects:
        X.columns = ['NRRI_Score', 'NCRI_Score', 'OMSR_Score']
        y = df['risk_label']

        # 5. Train the updated Random Forest
        model = RandomForestClassifier(n_estimators=100, random_state=42)
        model.fit(X, y)

        # 6. Overwrite the baseline .pkl file with the newly trained brain
        with open('ml_models/random_forest_model.pkl', 'wb') as f:
            pickle.dump(model, f)
            
        print("Success! The AI has been successfully updated with real-world user data.")

    except Exception as e:
        print(f"Database connection or training failed: {e}")
    finally:
        if 'conn' in locals():
            conn.close()

if __name__ == "__main__":
    retrain_model_from_database()