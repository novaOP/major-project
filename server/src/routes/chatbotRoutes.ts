import express, { Request, Response } from "express";
import axios from "axios";

const router = express.Router();

router.post("/chat", async (req: Request, res: Response) => {
	try {
		const base = process.env.CHATBOT_URL || "http://localhost:5000";
		const url = `${base.replace(/\/$/, "")}/chat`;
		const response = await axios.post(url, req.body, {
			headers: { "Content-Type": "application/json" },
			timeout: 15000,
		});
		res.status(response.status).json(response.data);
	} catch (err: any) {
		const status = err?.response?.status;
		const data = err?.response?.data;
		const message = err?.message || String(err);
		console.error("[Chatbot Proxy] Error:", { status, message, data });
		res.status(500).json({
			message: "Chatbot proxy error",
			details: {
				status,
				upstreamMessage: message,
				upstreamData: data,
				chatbotUrl: process.env.CHATBOT_URL || "http://localhost:5000",
			},
		});
	}
});

export default router; 