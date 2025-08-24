"use client";
import React, { useState } from "react";

interface Recommendation {
  id: number;
  locality: string;
  city: string;
  beds: number;
  furnishing: string;
  rent: number;
  area: number;
  match_score: number;
}

const RecommendationPage = () => {
  const [city, setCity] = useState("");
  const [rent, setRent] = useState("");
  const [beds, setBeds] = useState("");
  const [area, setArea] = useState("");
  const [furnishing, setFurnishing] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [showPrediction, setShowPrediction] = useState(false);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionError, setPredictionError] = useState("");
  const [predictedRent, setPredictedRent] = useState<number | null>(null);
  const [predictForm, setPredictForm] = useState({
    locality: "",
    city: "",
    area: "",
    beds: "",
    bathrooms: "",
    balconies: "",
    furnishing: "",
    area_rate: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setRecommendations([]);
    try {
      const res = await fetch("http://localhost:8000/recommendation/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city: city || undefined,
          rent: rent ? parseInt(rent) : undefined,
          beds: beds ? parseInt(beds) : undefined,
          area: area ? parseInt(area) : undefined,
          furnishing: furnishing || undefined,
        }),
      });
      if (!res.ok) throw new Error("No recommendations found or server error.");
      const data = await res.json();
      setRecommendations(data);
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  const handlePredictChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setPredictForm({ ...predictForm, [e.target.name]: e.target.value });
  };

  const handlePredictSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPredictionLoading(true);
    setPredictionError("");
    setShowPrediction(false);
    setPredictedRent(null);
    try {
      const res = await fetch("http://localhost:8000/rental/predict_rent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locality: predictForm.locality,
          city: predictForm.city,
          area: parseFloat(predictForm.area),
          beds: parseInt(predictForm.beds),
          bathrooms: parseInt(predictForm.bathrooms),
          balconies: parseInt(predictForm.balconies),
          furnishing: predictForm.furnishing,
          area_rate: parseFloat(predictForm.area_rate),
        }),
      });
      if (!res.ok) throw new Error("Prediction failed or server error.");
      const data = await res.json();
      setPredictedRent(data.predicted_rent);
      setShowPrediction(true);
    } catch (err: any) {
      setPredictionError(err.message || "Something went wrong.");
    } finally {
      setPredictionLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6">
      {/* Rental Price Prediction UI */}
      <div className="mb-12">
        <h1 className="text-3xl font-bold mb-4 text-center text-green-700">Predict Rental Price</h1>
        <form
          onSubmit={handlePredictSubmit}
          className="bg-white rounded-lg shadow p-6 flex flex-col gap-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Locality</label>
              <input
                type="text"
                name="locality"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. Andheri East"
                value={predictForm.locality}
                onChange={handlePredictChange}
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">City</label>
              <input
                type="text"
                name="city"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. Mumbai"
                value={predictForm.city}
                onChange={handlePredictChange}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block font-medium mb-1">Area (sq.ft)</label>
              <input
                type="number"
                name="area"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. 1000"
                value={predictForm.area}
                onChange={handlePredictChange}
                min={0}
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Area Rate (₹/sq.ft)</label>
              <input
                type="number"
                name="area_rate"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. 50"
                value={predictForm.area_rate}
                onChange={handlePredictChange}
                min={0}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-medium mb-1">Beds</label>
              <input
                type="number"
                name="beds"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. 2"
                value={predictForm.beds}
                onChange={handlePredictChange}
                min={0}
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Bathrooms</label>
              <input
                type="number"
                name="bathrooms"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. 2"
                value={predictForm.bathrooms}
                onChange={handlePredictChange}
                min={0}
                required
              />
            </div>
            <div>
              <label className="block font-medium mb-1">Balconies</label>
              <input
                type="number"
                name="balconies"
                className="w-full border rounded px-3 py-2"
                placeholder="e.g. 1"
                value={predictForm.balconies}
                onChange={handlePredictChange}
                min={0}
                required
              />
            </div>
          </div>
          <div>
            <label className="block font-medium mb-1">Furnishing</label>
            <select
              name="furnishing"
              className="w-full border rounded px-3 py-2"
              value={predictForm.furnishing}
              onChange={handlePredictChange}
              required
            >
              <option value="">Select</option>
              <option value="Furnished">Furnished</option>
              <option value="Semi-Furnished">Semi-Furnished</option>
              <option value="Unfurnished">Unfurnished</option>
            </select>
          </div>
          <button
            type="submit"
            className="bg-green-600 text-white font-semibold py-2 rounded hover:bg-green-700 transition mt-2"
            disabled={predictionLoading}
          >
            {predictionLoading ? "Predicting..." : "Predict Rent"}
          </button>
        </form>
        {predictionError && (
          <div className="mt-4 text-red-600 text-center">{predictionError}</div>
        )}
        {showPrediction && predictedRent !== null && (
          <div className="mt-8 text-center">
            <h2 className="text-xl font-bold mb-2 text-green-700">Estimated Rent</h2>
            <div className="text-3xl font-extrabold text-green-800">₹{predictedRent.toLocaleString()}</div>
          </div>
        )}
      </div>
      <h1 className="text-3xl font-bold mb-6 text-center text-blue-700">Find Your Perfect Home</h1>
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-lg shadow p-6 flex flex-col gap-4"
      >
        <div>
          <label className="block font-medium mb-1">City</label>
          <input
            type="text"
            className="w-full border rounded px-3 py-2"
            placeholder="e.g. Mumbai, Bangalore, Pune"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Max Rent (₹)</label>
          <input
            type="number"
            className="w-full border rounded px-3 py-2"
            placeholder="e.g. 50000"
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            min={0}
          />
        </div>
        <div>
          <label className="block font-medium mb-1">BHK</label>
          <input
            type="number"
            className="w-full border rounded px-3 py-2"
            placeholder="e.g. 2"
            value={beds}
            onChange={(e) => setBeds(e.target.value)}
            min={0}
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Min Area (sq.ft)</label>
          <input
            type="number"
            className="w-full border rounded px-3 py-2"
            placeholder="e.g. 800"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            min={0}
          />
        </div>
        <div>
          <label className="block font-medium mb-1">Furnishing</label>
          <input
            type="text"
            className="w-full border rounded px-3 py-2"
            placeholder="e.g. Furnished, Semi-Furnished, Unfurnished"
            value={furnishing}
            onChange={(e) => setFurnishing(e.target.value)}
          />
        </div>
        <button
          type="submit"
          className="bg-blue-600 text-white font-semibold py-2 rounded hover:bg-blue-700 transition"
          disabled={loading}
        >
          {loading ? "Finding..." : "Find My Home"}
        </button>
      </form>
      {error && (
        <div className="mt-4 text-red-600 text-center">{error}</div>
      )}
      {recommendations.length > 0 && (
        <div className="mt-8">
          <h2 className="text-xl font-bold mb-4 text-blue-700">🏡 Top Recommendations</h2>
          <ul className="space-y-4">
            {recommendations.map((rec, idx) => (
              <li
                key={rec.id}
                className="border rounded-lg p-4 shadow-sm bg-gray-50"
              >
                <div className="font-semibold text-lg text-blue-800">
                  Recommendation #{idx + 1}
                </div>
                <div className="text-gray-700">
                  <span className="font-medium">📍 {rec.locality}, {rec.city}</span>
                  <br />🏠 {rec.beds} BHK | 🛋️ {rec.furnishing}
                  <br />💰 Rent: ₹{rec.rent.toLocaleString()}
                  <br />📐 Area: {rec.area.toLocaleString()} sq.ft
                  <br />⭐ Match Score: {rec.match_score.toFixed(2)}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default RecommendationPage; 