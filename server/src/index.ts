import express from "express";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { authMiddleware } from "./middleware/authMiddleware";
import path from "path";
/* ROUTE IMPORT */
import tenantRoutes from "./routes/tenantRoutes";
import managerRoutes from "./routes/managerRoutes";
import propertyRoutes from "./routes/propertyRoutes";
import leaseRoutes from "./routes/leaseRoutes";
import applicationRoutes from "./routes/applicationRoutes";
import fraudRoutes from "./routes/fraudRoutes";
import imagekitRoutes from "./routes/imagekitRoutes";
import fs from "fs";
import chatbotRoutes from "./routes/chatbotRoutes";

/* CONFIGURATIONS */
// Try loading env from server/.env first, then project .env as fallback
(() => {
  const candidates = [
    path.resolve(__dirname, "../.env"), // server/.env when running ts-node
    path.resolve(__dirname, "../../.env"), // project .env
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      dotenv.config({ path: p });
      break;
    }
  }
})();

const app = express();
app.use(express.json());
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));
app.use(morgan("common"));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cors());

// Serve uploads directory as static
app.use("/uploads", express.static(path.join(__dirname, "../../uploads")));

/* ROUTES */
app.get("/", (req, res) => {
  res.send("This is home route");
});

app.use("/applications", applicationRoutes);
app.use("/properties", propertyRoutes);
app.use("/leases", leaseRoutes);
app.use("/fraud", fraudRoutes);
app.use("/imagekit", imagekitRoutes);
app.use("/chatbot", chatbotRoutes);
app.use("/tenants", authMiddleware(["tenant"]), tenantRoutes);
app.use("/managers", authMiddleware(["manager"]), managerRoutes);

/* SERVER */
const port = Number(process.env.PORT) || 3002;
app.listen(port, "0.0.0.0", () => {
  console.log(`Server running on port ${port}`);
});
