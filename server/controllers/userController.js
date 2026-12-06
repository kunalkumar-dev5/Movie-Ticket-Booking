import { clerkClient } from '@clerk/express';
import Booking from '../models/Booking.js';
import Movie from '../models/Movie.js';

// API controller function to get user bookings
export const getUserBookings = async (req, res) => {
    try {
        const user = req.auth()?.userId;
        if (!user) {
            return res.status(401).json({ success: false, message: 'Not authorized' });
        }

        const bookings = await Booking.find({ user }).populate({
            path: 'show',
            populate: { path: 'movie' }
        }).sort({ createdAt: -1 });

        res.json({ success: true, bookings });

    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
};

// API controller function to update Favorite Movie in Clerk User Metadata
export const updateFavorite = async (req, res) => {
    try {
        const { movieId } = req.body;
        const userId = req.auth()?.userId;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'Not authorized' });
        }

        const user = await clerkClient.users.getUser(userId);
        const favorites = user.privateMetadata?.favorites || [];

        const updatedFavorites = favorites.includes(movieId)
            ? favorites.filter(item => item !== movieId)
            : [...favorites, movieId];

        await clerkClient.users.updateUserMetadata(userId, {
            privateMetadata: {
                ...user.privateMetadata,
                favorites: updatedFavorites
            }
        });
        res.json({ success: true, message: 'Favorite movie updated successfully.' });

    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
};

// API controller function to get Favorite Movies from Clerk User Metadata
export const getFavorites = async (req, res) => {
    try {
        const userId = req.auth()?.userId;
        if (!userId) {
            return res.status(401).json({ success: false, message: 'Not authorized' });
        }

        const user = await clerkClient.users.getUser(userId);
        const favorites = user.privateMetadata?.favorites || [];

        // Getting movies from database
        const movies = await Movie.find({ _id: { $in: favorites } });

        res.json({ success: true, movies });

    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
};
