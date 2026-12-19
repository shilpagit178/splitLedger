import app from "./app.js";
import { connectDB } from "./db.js";

for (const key of ["MONGO_URI", "JWT_SECRET"]) {
  if (!process.env[key]) throw new Error(`${key} is not set`);   // fail fast, with a clear message
}

await connectDB(process.env.MONGO_URI);
const port = process.env.PORT ?? 3000;
app.listen(port, () => console.log(`API on port ${port}`));