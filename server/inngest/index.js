import { Inngest } from "inngest";
import User from "../models/User.js";
import Booking from '../models/Booking.js';
import Show from "../models/Show.js";
import sendEmail from "../configs/nodeMailer.js";

// Create a client to send and receive events
export const inngest = new Inngest({ id: "movie-ticket-booking" });

// Inngest function to save user data to a database
const syncUserCreation = inngest.createFunction(
    { id: 'sync-user-from-clerk', triggers: { event: 'clerk/user.created' } },
    async ({ event }) => {
        const { id, first_name, last_name, email_addresses, image_url } = event.data;
        const userData = {
            _id: id,
            email: email_addresses?.[0]?.email_address || '',
            name: [first_name, last_name].filter(Boolean).join(' ').trim() || 'User',
            image: image_url || ''
        };
        await User.create(userData);
    }
);

// Inngest Function to delete user from database
const syncUserDeletion = inngest.createFunction(
    { id: 'delete-user-from-clerk', triggers: { event: 'clerk/user.deleted' } },
    async ({ event }) => {
        const { id } = event.data;
        await User.findByIdAndDelete(id);
    }
);

// Inngest Function to update user from database
const syncUserUpdation = inngest.createFunction(
    { id: 'update-user-from-clerk', triggers: { event: 'clerk/user.updated' } },
    async ({ event }) => {
        const { id, first_name, last_name, email_addresses, image_url } = event.data;
        const userData = {
            email: email_addresses?.[0]?.email_address || '',
            name: [first_name, last_name].filter(Boolean).join(' ').trim() || 'User',
            image: image_url || ''
        };
        await User.findByIdAndUpdate(id, userData);
    }
);

// Inngest Function to cancel booking and release seats of shows after 10 minutes if payment is not made
const releaseSeatsAndDeleteBooking = inngest.createFunction(
    { id: 'release-seats-delete-booking', triggers: { event: 'app/checkpayment' } },
    async ({ event, step }) => {
        const tenMinutesLater = new Date(Date.now() + 10 * 60 * 1000);
        await step.sleepUntil('wait-for-10-minutes', tenMinutesLater);

        await step.run('check-payment-status', async () => {
            const bookingId = event.data.bookingId;
            const booking = await Booking.findById(bookingId);

            if (!booking) return;

            // If payment is not made, release seats and delete booking
            if (!booking.isPaid) {
                const show = await Show.findById(booking.show);
                if (show && show.occupiedSeats) {
                    (booking.bookedSeats || []).forEach((seat) => {
                        delete show.occupiedSeats[seat];
                    });
                    show.markModified('occupiedSeats');
                    await show.save();
                }
                await Booking.findByIdAndDelete(booking._id);
            }
        });
    }
);

// Inngest Function to send email when user books a show
const sendBookingConfirmationEmail = inngest.createFunction(
    { id: 'send-booking-confirmation-email', triggers: { event: 'app/show.booked' } },
    async ({ event, step }) => {
        await step.run('send-booking-email', async () => {
            const { bookingId } = event.data;

            const booking = await Booking.findById(bookingId).populate({
                path: 'show',
                populate: { path: 'movie', model: 'Movie' }
            }).populate('user');

            if (!booking || !booking.user?.email || !booking.show?.movie) return;

            const showDate = new Date(booking.show.showDateTime).toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata' });
            const showTime = new Date(booking.show.showDateTime).toLocaleTimeString('en-US', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit'
            });

            await sendEmail({
                to: booking.user.email,
                subject: `Payment Confirmation: "${booking.show.movie.title}" booked!`,
                body: `<div style="font-family: arial, sans-serif; line-height: 1.5;">
                    <h2>Hi ${booking.user.name},</h2>
                    <p>Your booking for <strong style="color:#F84565;">"${booking.show.movie.title}"</strong> is confirmed.</p>
                    <p>
                        <strong>Date:</strong> ${showDate}<br/>
                        <strong>Time:</strong> ${showTime}
                    </p>
                    <p>Enjoy the show! 🍿</p>
                    <p>Thanks for booking with us!<br/>- QuickShow Team</p>
                </div>`
            });
        });
    }
);

export const functions = [
    syncUserCreation,
    syncUserDeletion,
    syncUserUpdation,
    releaseSeatsAndDeleteBooking,
    sendBookingConfirmationEmail
];
