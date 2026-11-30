import axios from 'axios'
import Movie from '../models/Movie.js';
import Show from '../models/Show.js';

// API to get now playing movies from TMDB API
export const getNowPlayingMovies = async (req, res) => {
    try {
        const { data } = await axios.get('https://api.tmdb.org/3/movie/now_playing', {
            headers: { Authorization: `Bearer ${process.env.TMDB_API_KEY?.trim()}` },
            timeout: 10000
        })

        const movies = data.results;
        res.json({ success: true, movies: movies })
    } catch (error) {
        console.error('Failed to fetch now-playing movies:', error.message);
        res.json({ success: false, message: error.message })
    }
}

// API to add a new show to the database
export const addShow = async (req, res) => {
    try {
        const { movieId, showsInput, showPrice } = req.body

        if (!movieId || !showsInput || !showPrice) {
            return res.json({ success: false, message: 'Missing required fields: movieId, showsInput, or showPrice' });
        }

        let movie = await Movie.findById(movieId)

        if (!movie) {
            // Fetch movie details and credits from TMDB API
            const [movieDetailsResponse, movieCreditsResponse] = await Promise.all([
                axios.get(`https://api.tmdb.org/3/movie/${movieId}`, {
                    headers: { Authorization: `Bearer ${process.env.TMDB_API_KEY?.trim()}` },
                    timeout: 10000
                }),

                axios.get(`https://api.tmdb.org/3/movie/${movieId}/credits`, {
                    headers: { Authorization: `Bearer ${process.env.TMDB_API_KEY?.trim()}` },
                    timeout: 10000
                })
            ]);

            const movieApiData = movieDetailsResponse.data;
            const movieCreditsData = movieCreditsResponse.data;

            const movieDetails = {
                _id: movieId,
                title: movieApiData.title,
                overview: movieApiData.overview,
                poster_path: movieApiData.poster_path,
                backdrop_path: movieApiData.backdrop_path,
                genres: movieApiData.genres,
                casts: movieCreditsData.cast || [],
                release_date: movieApiData.release_date,
                original_language: movieApiData.original_language,
                tagline: movieApiData.tagline || "",
                vote_average: movieApiData.vote_average,
                runtime: movieApiData.runtime,
            }

            // Add movie to the database
            movie = await Movie.create(movieDetails);
        }

        const showsToCreate = [];
        showsInput.forEach(show => {
            const showDate = show.date || show.data;
            const times = Array.isArray(show.time) ? show.time : (Array.isArray(show.times) ? show.times : [show.time || show.times]);

            times.forEach((time) => {
                if (time) {
                    const dateTimeString = `${showDate}T${time}`;
                    showsToCreate.push({
                        movie: movieId,
                        showDateTime: new Date(dateTimeString),
                        showPrice,
                        occupiedSeats: {}
                    })
                }
            })
        });

        if (showsToCreate.length > 0) {
            await Show.insertMany(showsToCreate);
        }

        res.json({ success: true, message: 'Show Added successfully.' })

    } catch (error) {
        console.error('Error adding show:', error);
        res.json({ success: false, message: error.message });
    }
}
