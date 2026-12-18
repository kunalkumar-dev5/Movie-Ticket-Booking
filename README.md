# QuickShow — Full-Stack Movie Ticket Booking Platform

A full-stack MERN cinema ticket booking web application featuring live TMDB movie catalogs, interactive real-time seat selection, Clerk role-based authentication & Admin Dashboard, Razorpay Payment Link checkout with HMAC-SHA256 webhook verification, and event-driven background jobs & email automation powered by Inngest and Nodemailer.

## Live Demo

[https://movie-ticket-booking-oqa8.vercel.app/](https://movie-ticket-booking-oqa8.vercel.app/)

---

## Features

### User Experience
- **Movie Discovery & Trailers**: Browse "Now Showing" movies fetched from MongoDB & TMDB API, view ratings, genres, runtime, cast carousels, and watch featured trailers.
- **Interactive Seat Selection**: Choose show dates and timings, view real-time occupied seats, and select up to 5 seats across rows `A–J`.
- **Secure Checkout & Bookings**: Generates Razorpay Payment Links with automatic seat/booking rollback if checkout initialization fails, plus a **My Bookings** page tracking tickets, seats, and payment status.
- **Favorites Management**: Save and manage favorite movies per user via Clerk `privateMetadata`.

### Admin Dashboard (`/admin`)
- **Role-Based Access Control (RBAC)**: Protected via Clerk (`privateMetadata.role === "admin"`).
- **Analytics Overview**: Live metrics for Total Bookings, Total Revenue, Active Shows, and Total Users.
- **Show Scheduling**: Pull now-playing movies directly from TMDB API and publish multi-date, multi-time shows with custom pricing.
- **Operations Management**: View all upcoming shows with occupancy/earnings and inspect all customer bookings.

### Background Jobs & Automation (Inngest + Brevo SMTP)
- **Clerk User Sync**: Automatically creates, updates, and deletes `User` records in MongoDB on `clerk/user.*` events.
- **10-Minute Seat Auto-Release**: Automatically cancels unpaid bookings and releases locked seats if payment is not completed within 10 minutes (`app/checkpayment`).
- **Booking Confirmation Emails**: Sends HTML confirmation emails after verified Razorpay webhook payments (`app/show.booked`).
- **Scheduled Show Reminders**: Cron job (`0 */8 * * *`) emailing ticket holders whose shows start within the next 8 hours.
- **New Show Notifications**: Notifies registered users when a new movie show is added (`app/show.added`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router DOM v7, Axios, Clerk React, Lucide React, React Hot Toast, React Player |
| **Backend** | Node.js, Express 5, MongoDB, Mongoose, Clerk Express, Razorpay SDK, Inngest v4, Nodemailer (Brevo SMTP), TMDB API |
| **Deployment** | Vercel (Frontend SPA + Serverless Node API), MongoDB Atlas |

---

## Project Structure

```text
Movie Ticket Booking/
├── client/                         # React + Vite frontend
│   ├── src/
│   │   ├── assets/                 # Static icons, images, and fallback assets
│   │   ├── components/             # Reusable UI & admin components
│   │   ├── context/                # AppContext (Auth, Shows, Favorites, Axios config)
│   │   ├── lib/                    # Date, time, and number formatting helpers
│   │   ├── pages/                  # Home, Movies, MovieDetails, SeatLayout, MyBooking, Favorite, admin/*
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vercel.json                 # SPA route rewrites
│   └── package.json
└── server/                         # Express + MongoDB backend
    ├── configs/                    # MongoDB connection & Brevo Nodemailer setup
    ├── controllers/                # Show, Booking, Admin, User, Razorpay webhook handlers
    ├── inngest/                    # Inngest client, sync, seat release, reminders & email jobs
    ├── middleware/                 # Clerk admin role guard (protectAdmin)
    ├── models/                     # Mongoose schemas (User, Movie, Show, Booking)
    ├── routes/                     # Express routers
    ├── server.js
    ├── vercel.json                 # Vercel serverless routing
    └── package.json
```

---

## API Endpoints

### Public & Show Routes (`/api/show`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/show/all` | Public | Get all upcoming movies with active shows |
| `GET` | `/api/show/:movieId` | Public | Get movie details and upcoming show timings |
| `GET` | `/api/show/now-playing` | Admin | Fetch now-playing movies from TMDB API |
| `POST` | `/api/show/add` | Admin | Add a new movie (from TMDB) and show timings |

### Booking & Payment Routes (`/api/booking`, `/api/razorpay`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/booking/create` | Auth User | Lock seats, create booking & Razorpay Payment Link |
| `GET` | `/api/booking/seats/:showId` | Public | Get occupied seat IDs for a show |
| `POST` | `/api/razorpay` | Webhook | Verify `x-razorpay-signature` and mark booking paid |

### User Routes (`/api/user`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/user/bookings` | Auth User | Get logged-in user's bookings |
| `GET` | `/api/user/favorites` | Auth User | Get user's favorite movies |
| `POST` | `/api/user/update-favorites` | Auth User | Add/remove a movie from favorites |

### Admin & Inngest Routes (`/api/admin`, `/api/inngest`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/is-admin` | Admin | Verify Clerk admin role |
| `GET` | `/api/admin/dashboard` | Admin | Fetch bookings, revenue, active shows & user counts |
| `GET` | `/api/admin/all-shows` | Admin | List all upcoming shows |
| `GET` | `/api/admin/all-bookings` | Admin | List all bookings with user & movie details |
| `POST/GET/PUT` | `/api/inngest` | Inngest | Serve Inngest background functions and cron jobs |

---

## Environment Variables

### 1. Frontend (`client/.env`)
```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_clerk_publishable_key
VITE_CURRENCY=$
VITE_BASE_URL=http://localhost:3000
VITE_TMDB_IMAGE_BASE_URL=https://image.tmdb.org/t/p/original
```

### 2. Backend (`server/.env`)
```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net
CLERK_PUBLISHABLE_KEY=pk_test_your_clerk_publishable_key
CLERK_SECRET_KEY=sk_test_your_clerk_secret_key
INNGEST_EVENT_KEY=your_inngest_event_key
INNGEST_SIGNING_KEY=your_inngest_signing_key
TMDB_API_KEY=your_tmdb_bearer_token
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret
CURRENCY=INR
SENDER_EMAIL=your_verified_sender_email
SMTP_USER=your_brevo_smtp_user
SMTP_PASS=your_brevo_smtp_password
```

---

## Local Setup & Running

### 1. Clone the repository
```bash
git clone <your-repository-url>
cd "Movie Ticket Booking"
```

### 2. Start the Backend (`http://localhost:3000`)
```bash
cd server
npm install
npm run server
```
*(Or run `npm start` for production mode with `node server.js`.)*

### 3. Start the Frontend (`http://localhost:5173`)
```bash
cd client
npm install
npm run dev
```

---

## Author

- **GitHub:** [kunalkumar-dev5](https://github.com/kunalkumar-dev5)

