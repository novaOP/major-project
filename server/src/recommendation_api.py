import os
from dotenv import load_dotenv
import pandas as pd
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import MinMaxScaler, OneHotEncoder
from sklearn.compose import ColumnTransformer

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load environment variables (not needed for CSV, but kept for compatibility)
load_dotenv(os.path.join(os.path.dirname(__file__), '..', '.env'))

CSV_PATH = os.path.join(os.path.dirname(__file__), 'Rentiful.csv')

# --- Data Loading and Preprocessing ---
def load_csv_data():
    try:
        df = pd.read_csv(CSV_PATH)
        return df
    except Exception as e:
        raise RuntimeError(f"Could not load Rentiful.csv: {e}")

def get_preprocessed_data(df):
    numerical_features = ['beds', 'rent', 'area']
    categorical_features = ['city', 'furnishing']
    preprocessor = ColumnTransformer(
        transformers=[
            ('num', MinMaxScaler(), numerical_features),
            ('cat', OneHotEncoder(handle_unknown='ignore'), categorical_features)
        ]
    )
    processed_features = preprocessor.fit_transform(df)
    return preprocessor, processed_features

# --- FastAPI Setup ---


class RecommendationRequest(BaseModel):
    city: Optional[str] = None
    rent: Optional[int] = None
    beds: Optional[int] = None
    area: Optional[int] = None
    furnishing: Optional[str] = None
    top_n: Optional[int] = 5

class PropertyOut(BaseModel):
    locality: str
    city: str
    beds: int
    furnishing: str
    rent: int
    area: int
    match_score: float

@app.post("/recommend", response_model=List[PropertyOut])
def recommend(req: RecommendationRequest):
    df = load_csv_data()
    if df.empty:
        raise HTTPException(status_code=404, detail="No properties found in the CSV file.")
    preprocessor, processed_features = get_preprocessed_data(df)
    temp_df = df.iloc[[0]].copy()
    # Set user preferences
    if req.city and req.city.lower() != 'any':
        temp_df['city'] = req.city
    if req.rent:
        temp_df['rent'] = req.rent
    if req.beds:
        temp_df['beds'] = req.beds
    if req.area:
        temp_df['area'] = req.area
    if req.furnishing and req.furnishing.lower() != 'any':
        temp_df['furnishing'] = req.furnishing

    try:
        user_processed = preprocessor.transform(temp_df)
        sim_scores = cosine_similarity(user_processed, processed_features)[0]
        top_n = req.top_n or 5
        top_indices = sim_scores.argsort()[-top_n:][::-1]
        recommendations = df.iloc[top_indices].copy()
        recommendations['match_score'] = sim_scores[top_indices]
        # Prepare output
        result = [
            PropertyOut(
                locality=row['locality'],
                city=row['city'],
                beds=int(row['beds']),
                furnishing=row['furnishing'],
                rent=int(row['rent']),
                area=int(row['area']),
                match_score=float(row['match_score'])
            )
            for _, row in recommendations.iterrows()
        ]
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error generating recommendations: {str(e)}") 