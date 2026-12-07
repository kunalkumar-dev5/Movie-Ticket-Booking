import express from "express";
import cors from "cors";
import 'dotenv/config'
import connectDB from "./configs/db.js";
import { clerkMiddleware } from '@clerk/express'
import { serve } from 'inngest/express';
import { functions, inngest } from "./inngest/index.js";
import showRouter from "./routes/showRouter.js";
import bookingRouter from "./routes/bookingRoutes.js";
import adminRoute from "./routes/adminRoutes.js";
import userRouter from "./routes/userRoutes.js";
import Razorpay from "razorpay";
import { Webhook } from "svix";
import { razorpayWebhooks } from "./controllers/razorpayWebhooks.js";

const app = express();
const port = 3000;

await connectDB()

//   Razorpay Webhook Route
app.use('api/razorpay', express.raw({ type: 'application/json' }), razorpayWebhooks)

// Middleware
app.use(express.json())
app.use(cors())
app.use(clerkMiddleware())


// API Routes
app.get('/', (req, res) => res.send("Server is Live!"))
app.use('/api/inngest', serve({ client: inngest, functions }))
app.use('/api/show', showRouter);
app.use('/api/booking', bookingRouter);
app.use('/api/admin', adminRoute);
app.use('/api/user', userRouter);


// Start the server
app.listen(port, () => console.log(`Server listening at http://localhost:${port}`));