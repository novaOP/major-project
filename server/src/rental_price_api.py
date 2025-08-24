import os
import pandas as pd
import numpy as np
import pickle
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths
MODEL_PATH = os.path.join(os.path.dirname(__file__), '..', '..', 'rental_price_predictor.pkl')
CSV_PATH = os.path.join(os.path.dirname(__file__), '..', '..', 'cities_magicbricks_rental_prices.csv')

# Load model
try:
    with open(MODEL_PATH, 'rb') as f:
        model = pickle.load(f)
except Exception as e:
    model = None
    print(f"Could not load model: {e}")

# Load CSV for reference (optional, not used in prediction)
def load_csv_data():
    try:
        df = pd.read_csv(CSV_PATH)
        return df
    except Exception as e:
        raise RuntimeError(f"Could not load CSV: {e}")

# Define input fields based on CSV columns
class RentalPriceRequest(BaseModel):
    locality: str
    city: str
    area: float
    beds: int
    bathrooms: int
    balconies: int
    furnishing: str
    area_rate: float
    # rent is the target, not input

class RentalPriceResponse(BaseModel):
    predicted_rent: float

@app.post("/predict_rent", response_model=RentalPriceResponse)
def predict_rent(req: RentalPriceRequest):
    if model is None:
        print("Model is None!")
        raise HTTPException(status_code=500, detail="Model not loaded.")
    try:
        # Prepare input in the order expected by the model
        input_data = [[
            req.locality,
            req.city,
            req.area,
            req.beds,
            req.bathrooms,
            req.balconies,
            req.furnishing,
            req.area_rate
        ]]
        print("Input data to model:", input_data)
        pred = model.predict(input_data)
        print("Prediction result:", pred)
        return RentalPriceResponse(predicted_rent=float(pred[0]))
    except Exception as e:
        print("Prediction error:", e)
        raise HTTPException(status_code=500, detail=f"Prediction error: {e}") 