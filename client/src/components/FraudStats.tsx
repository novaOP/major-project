"use client";
import React, { useEffect, useState } from "react";
import { AlertTriangle, Shield, TrendingUp } from "lucide-react";

interface FraudStats {
  totalReports: number;
  averageConfidence: number;
  pendingReports: number;
  riskLevel: "HIGH" | "MEDIUM" | "LOW";
}

interface FraudStatsProps {
  propertyId: number;
}

const FraudStats = ({ propertyId }: FraudStatsProps) => {
  const [stats, setStats] = useState<FraudStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch(`/api/fraud/stats/${propertyId}`);
        if (!response.ok) {
          throw new Error("Failed to fetch fraud stats");
        }
        const data = await response.json();
        setStats(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [propertyId]);

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-20 bg-gray-200 rounded-lg"></div>
      </div>
    );
  }

  if (error || !stats) {
    return null; // Don't show anything if there's an error or no stats
  }

  if (stats.totalReports === 0) {
    return null; // Don't show fraud stats if there are no reports
  }

  const getRiskColor = (riskLevel: string) => {
    switch (riskLevel) {
      case "HIGH":
        return "bg-red-100 text-red-800 border-red-200";
      case "MEDIUM":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "LOW":
        return "bg-green-100 text-green-800 border-green-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getRiskIcon = (riskLevel: string) => {
    switch (riskLevel) {
      case "HIGH":
        return <AlertTriangle className="w-4 h-4" />;
      case "MEDIUM":
        return <TrendingUp className="w-4 h-4" />;
      case "LOW":
        return <Shield className="w-4 h-4" />;
      default:
        return <Shield className="w-4 h-4" />;
    }
  };

  return (
    <div className="bg-white rounded-lg border p-4 mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-900">Fraud Risk Assessment</h3>
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-sm font-medium ${getRiskColor(stats.riskLevel)}`}>
          {getRiskIcon(stats.riskLevel)}
          {stats.riskLevel} Risk
        </div>
      </div>
      
      <div className="grid grid-cols-3 gap-4 text-center">
        <div>
          <div className="text-2xl font-bold text-gray-900">{stats.totalReports}</div>
          <div className="text-xs text-gray-500">Total Reports</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-gray-900">{stats.averageConfidence}%</div>
          <div className="text-xs text-gray-500">Avg Confidence</div>
        </div>
        <div>
          <div className="text-2xl font-bold text-gray-900">{stats.pendingReports}</div>
          <div className="text-xs text-gray-500">Pending Review</div>
        </div>
      </div>
      
      {stats.riskLevel === "HIGH" && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-sm text-red-700">
            ⚠️ This property has received multiple fraud reports with high confidence levels. 
            Please exercise caution and verify all details before proceeding.
          </p>
        </div>
      )}
    </div>
  );
};

export default FraudStats; 