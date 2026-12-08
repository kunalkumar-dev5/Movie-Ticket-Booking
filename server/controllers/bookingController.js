import Show from "../models/Show.js";
import Booking from "../models/Booking.js";
import Razorpay from "razorpay";
import { inngest } from "../inngest/index.js";

// Function to check availability of selected seats for a movie
const checkSeatAvailability = async (showId, selectedSeats) => {
    try {
        const showData = await Show.findById(showId);
        if (!showData) return false;

        const occupiedSeats = showData.occupiedSeats || {};
        const isAnySeatTaken = selectedSeats.some(seat => occupiedSeats[seat]);

        return !isAnySeatTaken;
    } catch (error) {
        console.log(error.message);
        return false;
    }
};

// Create booking
export const createBooking = async (req, res) => {
    let createdBookingId = null;
    let lockedShowId = null;
    let lockedSeats = [];

    try {
        const { userId } = req.auth();
        const { showId, selectedSeats } = req.body;
        const { origin } = req.headers;

        if (!userId) {
            return res.status(401).json({ success: false, message: "Not authorized" });
        }

        if (!showId || !Array.isArray(selectedSeats) || selectedSeats.length === 0) {
            return res.status(400).json({ success: false, message: "Show ID and seats are required." });
        }

        if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
            return res.status(500).json({ success: false, message: "Razorpay keys are not configured on the server." });
        }

        // Check if the seats are available for the selected show
        const isAvailable = await checkSeatAvailability(showId, selectedSeats);
        if (!isAvailable) {
            return res.json({ success: false, message: "Selected Seats are not available." });
        }

        // Get the show details
        const showData = await Show.findById(showId).populate('movie');
        if (!showData) {
            return res.status(404).json({ success: false, message: "Show not found." });
        }

        const totalAmount = showData.showPrice * selectedSeats.length;
        if (!Number.isFinite(totalAmount) || totalAmount < 1) {
            return res.status(400).json({ success: false, message: "Invalid booking amount." });
        }

        // Create a new booking
        const booking = await Booking.create({
            user: userId,
            show: showId,
            amount: totalAmount,
            bookedSeats: selectedSeats
        });
        createdBookingId = booking._id;

        selectedSeats.forEach((seat) => {
            showData.occupiedSeats[seat] = userId;
        });
        showData.markModified('occupiedSeats');
        await showData.save();
        lockedShowId = showId;
        lockedSeats = selectedSeats;

        // Razorpay Gateway Initialize
        const razorpayInstance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID.trim(),
            key_secret: process.env.RAZORPAY_KEY_SECRET.trim()
        });

        const paymentLink = await razorpayInstance.paymentLink.create({
            amount: Math.round(booking.amount * 100),
            currency: process.env.CURRENCY?.trim() || 'INR',
            description: `Movie tickets for ${showData.movie?.title || 'Movie'}`,
            notes: {
                bookingId: booking._id.toString()
            },
            ...(origin ? { callback_url: `${origin}/my-bookings`, callback_method: 'get' } : {}),
            expire_by: Math.floor(Date.now() / 1000) + 30 * 60 // Expires in 30 minutes
        });

        booking.paymentLink = paymentLink.short_url;
        await booking.save();

        // Run Inngest Scheduler Function to check payment status after 10 minutes
        try {
            await inngest.send({
                name: "app/checkpayment",
                data: {
                    bookingId: booking._id.toString()
                }
            });
        } catch (inngestError) {
            console.error("Inngest event send error:", inngestError?.message || inngestError);
        }

        res.json({ success: true, url: paymentLink.short_url, message: paymentLink.short_url });

    } catch (error) {
        // Rollback seat lock and booking if Razorpay payment link creation fails
        if (lockedShowId && lockedSeats.length > 0) {
            try {
                const showDoc = await Show.findById(lockedShowId);
                if (showDoc && showDoc.occupiedSeats) {
                    lockedSeats.forEach((seat) => {
                        delete showDoc.occupiedSeats[seat];
                    });
                    showDoc.markModified('occupiedSeats');
                    await showDoc.save();
                }
            } catch (rollbackErr) {
                console.error("Failed to rollback occupied seats:", rollbackErr);
            }
        }
        if (createdBookingId) {
            try {
                await Booking.findByIdAndDelete(createdBookingId);
            } catch (rollbackErr) {
                console.error("Failed to rollback booking:", rollbackErr);
            }
        }

        const errorMessage = error?.error?.description || error?.message || "Failed to create booking";
        console.log("createBooking error:", errorMessage, error);
        res.json({ success: false, message: errorMessage });
    }
};

// Get Occupied Seats
export const getOccupiedSeats = async (req, res) => {
    try {
        const { showId } = req.params;
        const showData = await Show.findById(showId);

        if (!showData) {
            return res.status(404).json({ success: false, message: "Show not found." });
        }

        const occupiedSeats = Object.keys(showData.occupiedSeats || {});

        res.json({ success: true, occupiedSeats });
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
};
