import express from "express";
import crypto from "crypto";
import { Request, Response } from "express";

const router = express.Router();

router.get("/auth", (_req: Request, res: Response): void => {
	const publicKey = process.env.IMAGEKIT_PUBLIC_KEY;
	const privateKey = process.env.IMAGEKIT_PRIVATE_KEY;
	if (!publicKey || !privateKey) {
		const missing = [
			!publicKey ? "IMAGEKIT_PUBLIC_KEY" : null,
			!privateKey ? "IMAGEKIT_PRIVATE_KEY" : null,
		].filter(Boolean);
		res.status(500).json({ message: "ImageKit keys are not configured", missing });
		return;
	}

	const token = crypto.randomBytes(16).toString("hex");
	const expire = Math.floor(Date.now() / 1000) + 60 * 30; // 30 minutes
	const signature = crypto
		.createHmac("sha1", privateKey)
		.update(token + expire)
		.digest("hex");

	res.json({ token, expire, signature, publicKey });
});

export default router; 