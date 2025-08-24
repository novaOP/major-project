from fastapi import FastAPI
from rental_price_api import app as rental_app
from recommendation_api import app as recommendation_app

app = FastAPI()

# Mount the sub-apps
app.mount("/rental", rental_app)
app.mount("/recommendation", recommendation_app)

@app.get("/")
def root():
    return {"message": "Welcome to the combined Rental Price Prediction and Recommendation API!"} 