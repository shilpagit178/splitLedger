import app from "./app.js";
import { connectDB } from "./db.js";

await connectDB(process.env.MONGO_URI);   // connect first, then accept requests
app.listen(3000, () => console.log("API on http://localhost:3000"));