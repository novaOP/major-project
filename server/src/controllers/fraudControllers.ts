import { Request, Response } from "express";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const reportFraud = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { propertyId, confidenceLevel, reason, userId } = req.body;

    if (!propertyId || !confidenceLevel || !reason || !userId) {
      res.status(400).json({
        message: "Missing required fields: propertyId, confidenceLevel, reason, userId",
      });
      return;
    }

    if (confidenceLevel < 0 || confidenceLevel > 100) {
      res.status(400).json({
        message: "Confidence level must be between 0 and 100",
      });
      return;
    }

    const fraudReport = await prisma.fraudReport.create({
      data: {
        propertyId: Number(propertyId),
        userId,
        confidenceLevel: Number(confidenceLevel),
        reason,
        status: "PENDING",
      },
    });

    res.status(201).json(fraudReport);
  } catch (err: any) {
    res
      .status(500)
      .json({ message: `Error reporting fraud: ${err.message}` });
  }
};

export const getFraudReports = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { propertyId } = req.params;

    const fraudReports = await prisma.fraudReport.findMany({
      where: { propertyId: Number(propertyId) },
      include: {
        property: {
          select: {
            name: true,
            location: {
              select: {
                city: true,
                address: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(fraudReports);
  } catch (err: any) {
    res
      .status(500)
      .json({ message: `Error retrieving fraud reports: ${err.message}` });
  }
};

export const updateFraudReportStatus = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { reportId } = req.params;
    const { status } = req.body;

    if (!["PENDING", "REVIEWED", "RESOLVED", "DISMISSED"].includes(status)) {
      res.status(400).json({
        message: "Invalid status. Must be PENDING, REVIEWED, RESOLVED, or DISMISSED",
      });
      return;
    }

    const updatedReport = await prisma.fraudReport.update({
      where: { id: Number(reportId) },
      data: { status },
    });

    res.json(updatedReport);
  } catch (err: any) {
    res
      .status(500)
      .json({ message: `Error updating fraud report: ${err.message}` });
  }
};

export const getFraudStats = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { propertyId } = req.params;

    const reports = await prisma.fraudReport.findMany({
      where: { propertyId: Number(propertyId) },
    });

    const totalReports = reports.length;
    const averageConfidence = totalReports > 0 
      ? reports.reduce((sum, report) => sum + report.confidenceLevel, 0) / totalReports 
      : 0;
    const pendingReports = reports.filter(report => report.status === "PENDING").length;

    res.json({
      totalReports,
      averageConfidence: Math.round(averageConfidence),
      pendingReports,
      riskLevel: averageConfidence > 70 ? "HIGH" : averageConfidence > 40 ? "MEDIUM" : "LOW",
    });
  } catch (err: any) {
    res
      .status(500)
      .json({ message: `Error retrieving fraud stats: ${err.message}` });
  }
}; 