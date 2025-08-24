"use client";
import React, { useState } from "react";
import Header from "@/components/Header";
import { Building2 } from "lucide-react";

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setRecommendations([]);
    try {
      const res = await fetch("http://localhost:8000/recommend", {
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

  return (
    <div className="dashboard-container">
      <Header
        title="Home Recommendations"
        subtitle="Get personalized property recommendations based on your preferences."
      />
      <div className="flex items-center gap-2 mb-4">
        <Building2 className="w-6 h-6 text-blue-700" />
        <span className="text-xl font-semibold text-blue-700">Home Recommendations</span>
      </div>
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl shadow-md p-8 max-w-xl mx-auto flex flex-col gap-5 mb-8"
      >
        <div>
          <label className="block font-medium mb-1">City</label>
          <input
            type="text"
            className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="e.g. Mumbai, Bangalore, Pune"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Max Rent (₹)</label>
            <input
              type="number"
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-200"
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
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-200"
              placeholder="e.g. 2"
              value={beds}
              onChange={(e) => setBeds(e.target.value)}
              min={0}
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Min Area (sq.ft)</label>
            <input
              type="number"
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-200"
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
              className="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-200"
              placeholder="e.g. Furnished, Semi-Furnished, Unfurnished"
              value={furnishing}
              onChange={(e) => setFurnishing(e.target.value)}
            />
          </div>
        </div>
        <button
          type="submit"
          className="bg-blue-600 text-white font-semibold py-2 rounded hover:bg-blue-700 transition mt-2"
          disabled={loading}
        >
          {loading ? "Finding..." : "Find My Home"}
        </button>
      </form>
      {error && (
        <div className="mt-4 text-red-600 text-center">{error}</div>
      )}
      {recommendations.length > 0 && (
        <div className="max-w-2xl mx-auto">
          <h2 className="text-lg font-bold mb-4 text-blue-700">🏡 Top Recommendations</h2>
          <ul className="space-y-4">
            {recommendations.map((rec, idx) => (
              <li
                key={rec.id}
                className="border rounded-xl p-5 shadow bg-gray-50"
              >
                <div className="font-semibold text-base text-blue-800 mb-1">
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