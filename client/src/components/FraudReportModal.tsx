"use client";
import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle } from "lucide-react";
import { fetchAuthSession } from "aws-amplify/auth";
import { useGetAuthUserQuery } from "@/state/api";

interface FraudReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  propertyId: number;
  propertyName: string;
}

const FraudReportModal = ({ isOpen, onClose, propertyId, propertyName }: FraudReportModalProps) => {
  const [confidenceLevel, setConfidenceLevel] = useState([50]);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const { data: authUser } = useGetAuthUserQuery();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const session = await fetchAuthSession();
      const { idToken } = session.tokens ?? {};
      const token = idToken ? idToken.toString() : "";
      console.log("JWT token being sent:", token);

      const response = await fetch("/api/fraud/report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify({
          propertyId,
          confidenceLevel: confidenceLevel[0],
          reason,
          userId: authUser?.cognitoInfo?.userId,
        }),
      });

      const respText = await response.text();
      console.log("Fraud report response:", respText);

      if (!response.ok) {
        throw new Error(respText || "Failed to submit fraud report");
      }

      // Success
      onClose();
      setReason("");
      setConfidenceLevel([50]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRiskColor = (level: number) => {
    if (level >= 70) return "text-red-600";
    if (level >= 40) return "text-yellow-600";
    return "text-green-600";
  };

  const getRiskText = (level: number) => {
    if (level >= 70) return "High Risk";
    if (level >= 40) return "Medium Risk";
    return "Low Risk";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            Report Potential Fraud
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 mb-2">
              Property: <span className="font-medium">{propertyName}</span>
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">
              Confidence Level: {confidenceLevel[0]}%
            </label>
            <Slider
              value={confidenceLevel}
              onValueChange={setConfidenceLevel}
              max={100}
              min={0}
              step={5}
              className="w-full"
            />
            <p className={`text-xs font-medium ${getRiskColor(confidenceLevel[0])}`}>
              {getRiskText(confidenceLevel[0])}
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium">
              Reason for Report *
            </label>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please describe why you believe this property listing might be fraudulent..."
              className="min-h-[100px]"
              required
            />
          </div>

          {error && (
            <div className="text-red-600 text-sm">{error}</div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={isSubmitting || !reason.trim()}
            >
              {isSubmitting ? "Submitting..." : "Submit Report"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default FraudReportModal; 