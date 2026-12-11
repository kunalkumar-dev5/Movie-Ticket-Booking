import { Inngest } from "inngest";
import { clerkClient } from "@clerk/express";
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
        return await step.run('send-booking-email', async () => {
            const { bookingId } = event.data;

            const rawBooking = await Booking.findById(bookingId).lean();
            if (!rawBooking) {
                return { sent: false, reason: `Booking ${bookingId} not found` };
            }

            const booking = await Booking.findById(bookingId).populate({
                path: 'show',
                populate: { path: 'movie', model: 'Movie' }
            }).populate('user');

            if (!booking?.show?.movie) {
                return { sent: false, reason: 'Show or movie missing on booking' };
            }

            let recipientEmail = booking.user?.email;
            let recipientName = booking.user?.name;

            // Fallback to Clerk if user wasn't synced to MongoDB User collection yet
            if (!recipientEmail && rawBooking.user) {
                const clerkUser = await clerkClient.users.getUser(rawBooking.user);
                recipientEmail = clerkUser.emailAddresses?.[0]?.emailAddress || '';
                recipientName = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() || 'User';

                if (recipientEmail) {
                    await User.findByIdAndUpdate(
                        rawBooking.user,
                        { _id: rawBooking.user, email: recipientEmail, name: recipientName, image: clerkUser.imageUrl || '' },
                        { upsert: true }
                    );
                }
            }

            if (!recipientEmail) {
                return { sent: false, reason: `No email found for user ${rawBooking.user}` };
            }

            const showDate = new Date(booking.show.showDateTime).toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata' });
            const showTime = new Date(booking.show.showDateTime).toLocaleTimeString('en-US', {
                timeZone: 'Asia/Kolkata',
                hour: '2-digit',
                minute: '2-digit'
            });

            const emailInfo = await sendEmail({
                to: recipientEmail,
                subject: `Payment Confirmation: "${booking.show.movie.title}" booked!`,
                body: `<div style="font-family: arial, sans-serif; line-height: 1.5;">
                    <h2>Hi ${recipientName || 'User'},</h2>
                    <p>Your booking for <strong style="color:#F84565;">"${booking.show.movie.title}"</strong> is confirmed.</p>
                    <p>
                        <strong>Date:</strong> ${showDate}<br/>
                        <strong>Time:</strong> ${showTime}
                    </p>
                    <p>Enjoy the show! 🍿</p>
                    <p>Thanks for booking with us!<br/>- QuickShow Team</p>
                </div>`
            });

            return {
                sent: true,
                to: recipientEmail,
                messageId: emailInfo?.messageId,
                accepted: emailInfo?.accepted
            };
        });
    }
);

// Inngest Function to send reminders
const sendShowReminders = inngest.createFunction(
    { id: 'send-show-reminders', triggers: { cron: "0 */8 * * *" } }, // Every 8 hours
    async ({ step }) => {
        const now = new Date();
        const in8Hours = new Date(now.getTime() + 8 * 60 * 60 * 1000);

        // Prepare Reminder Tasks
        const reminderTasks = await step.run("prepare-reminder-tasks", async () => {
            const shows = await Show.find({
                showDateTime: { $gte: now, $lte: in8Hours },
            }).populate('movie');

            const tasks = [];

            for (const show of shows) {
                if (!show.movie || !show.occupiedSeats) continue;

                const userIds = [...new Set(Object.values(show.occupiedSeats))];
                if (userIds.length === 0) continue;

                const users = await User.find({ _id: { $in: userIds } }).select("name email");

                for (const user of users) {
                    if (!user.email) continue;
                    tasks.push({
                        userEmail: user.email,
                        userName: user.name || 'User',
                        movieTitle: show.movie.title,
                        showDateTime: show.showDateTime,
                    });
                }
            }
            return tasks;
        });

        if (reminderTasks.length === 0) {
            return { sent: 0, message: "No reminders to send." };
        }

        // Send reminder emails
        const results = await step.run('send-all-reminders', async () => {
            return await Promise.allSettled(
                reminderTasks.map(task => sendEmail({
                    to: task.userEmail,
                    subject: `Reminder: Your movie "${task.movieTitle}" starts soon!`,
                    body: `<div style="font-family: Arial, sans-serif; padding:20px;">
                        <h2>Hello ${task.userName},</h2>
                        <p>This is a quick reminder that your movie:</p>
                        <h3 style='color:#F84565;'>"${task.movieTitle}"</h3>
                        <p>
                            is scheduled for <strong>${new Date(task.showDateTime).toLocaleDateString('en-US', { timeZone: 'Asia/Kolkata' })}</strong> at
                            <strong>${new Date(task.showDateTime).toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })}</strong>.
                        </p>
                        <p>It starts within the next <strong>8 Hours</strong> — make sure you're ready!</p>
                        <br />
                        <p>Enjoy the show!<br />QuickShow Team</p>
                    </div>`
                }))
            );
        });

        const sent = results.filter(r => r.status === "fulfilled").length;
        const failed = results.length - sent;

        return {
            sent,
            failed,
            message: `Sent ${sent} reminder(s), ${failed} failed.`
        };
    }
);

// Inngest Function to send notifications when a new show is added
const sendNewShowNotifications = inngest.createFunction(
    { id: "send-new-show-notifications", triggers: { event: 'app/show.added' } },
    async ({ event, step }) => {
        const { movieTitle } = event.data;

        const results = await step.run('send-new-show-emails', async () => {
            const users = await User.find({}).select('name email');
            const recipients = users.filter(user => user.email);

            if (recipients.length === 0) return [];

            return await Promise.allSettled(
                recipients.map(user => {
                    const userName = user.name || 'User';
                    const subject = `New Show Added: ${movieTitle}`;
                    const body = `<div style="font-family: Arial, sans-serif; padding: 20px;">
                        <h2>Hi ${userName},</h2>
                        <p>We've just added a new show to our library:</p>
                        <h3 style="color: #F84565;">"${movieTitle}"</h3>
                        <p>Visit our website</p>
                        <br/>
                        <p>Thanks,<br/>QuickShow Team</p>
                    </div>`;

                    return sendEmail({
                        to: user.email,
                        subject,
                        body,
                    });
                })
            );
        });

        const sent = results.filter(r => r.status === 'fulfilled').length;
        return { message: `Notifications processed: ${sent}/${results.length} sent.` };
    }
);

export const functions = [
    syncUserCreation,
    syncUserDeletion,
    syncUserUpdation,
    releaseSeatsAndDeleteBooking,
    sendBookingConfirmationEmail,
    sendShowReminders,
    sendNewShowNotifications
];
