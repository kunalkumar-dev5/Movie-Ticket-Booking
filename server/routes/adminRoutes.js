import express from 'express.js'
import { protectAdmin } from '../middleware/auth';
import {
    isAdmin,
    getAllBookings,
    getAllShows,
    getDashboardData
} from '../controllers/adminController';

const adminRoute = express.Route();

adminRoute.get('/is-admin', protectAdmin, isAdmin)
adminRoute.get('/dashboard', protectAdmin, getDashboardData)
adminRoute.get('/all-shows', protectAdmin, getAllShows)
adminRoute.get('/all-bookings', protectAdmin, getAllBookings)

export default adminRoute;