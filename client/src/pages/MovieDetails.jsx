import { Heart, PlayCircle, StarIcon } from "lucide-react"
import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import BlurCircle from "../components/BlurCircle"
import MovieCard from "../components/MovieCard"
import timeFormat from "../lib/timeFormat"
import DateSelect from "../components/DateSelect"
import Loading from "../components/Loading"
import { useAppContext } from "../context/AppContext"
import toast from "react-hot-toast"

const MovieDetails = () => {
  const navigate = useNavigate()
  const { id } = useParams()
  const [show, setShow] = useState(null)
  const [loading, setLoading] = useState(true)

  const { shows, axios, getToken, user, favoriteMovies, fetchFavoriteMovies, image_base_url } = useAppContext()

  const getShow = async () => {
    try {
      setLoading(true)
      const { data } = await axios.get(`/api/show/${id}`)
      if (data.success && data.movie) {
        setShow(data)
      } else {
        setShow(null)
      }
    } catch (error) {
      console.log(error)
      toast.error("Unable to load movie details")
    } finally {
      setLoading(false)
    }
  }

  const handleAddToFavorite = async () => {
    try {
      if (!user) return toast.error("Please login to add to favorites")

      const { data } = await axios.post(`/api/user/update-favorites`, { movieId: id }, {
        headers: {
          Authorization: `Bearer ${await getToken()}`
        }
      })

      if (data.success) {
        toast.success(data.message)
        fetchFavoriteMovies()
      } else {
        toast.error(data.message)
      }
    } catch (error) {
      console.log(error)
      toast.error("Something went wrong")
    }
  }

  useEffect(() => {
    getShow()
  }, [id])

  if (loading) return <Loading />

  if (!show?.movie) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] px-6 text-center">
        <h1 className="text-2xl font-semibold text-white">Movie not found</h1>
        <button onClick={() => navigate('/movies')} className="mt-6 px-6 py-2.5 text-sm bg-primary hover:bg-primary-dull rounded-full cursor-pointer">
          Browse Movies
        </button>
      </div>
    )
  }

  const posterSrc = show.movie.poster_path?.startsWith('http')
    ? show.movie.poster_path
    : image_base_url + (show.movie.poster_path || '')

  return (
    <div className="px-6 md:px-16 lg:px-40 pt-30 md:pt-50">
      <div className="flex flex-col md:flex-row gap-8 max-w-6xl mx-auto">
        <img src={posterSrc} alt={show.movie.title} className="max-md:mx-auto
        rounded-xl h-104 max-w-70 object-cover"/>

        <div className="relative flex flex-col gap-3">
          <BlurCircle top="100px" left="100px" />
          <p className="text-primary uppercase">{show.movie.original_language || "EN"}</p>
          <h1 className="text-4xl font-medium max-w-96 text-balance">{show.movie.title}</h1>
          <div className="flex items-center gap-2 text-gray-300">
            <StarIcon className="w-5 h-5 text-primary fill-primary" />
            {show.movie.vote_average?.toFixed(1)} User Rating
          </div>

          <p className="text-gray-400 mt-2 text-sm leading-tight max-w-xl">{show.movie.overview}</p>

          <p>
            {timeFormat(show.movie.runtime)} • {show.movie.genres?.map(genre => genre.name).join(", ")} • {show.movie.release_date?.split("-")[0]}
          </p>

          <div className="flex items-center flex-wrap gap-4 mt-4">
            <button className="flex items-center gap-2 px-7 py-3 text-sm bg-gray-800 hover:bg-gray-900 transition rounded-md font-medium cursor-pointer active:scale-95">
              <PlayCircle className="w-5 h-5" />
              Watch Trailer
            </button>
            <a href="#dateSelect" className="px-10 py-3 text-sm bg-primary hover:bg-primary-dull transition rounded-md font-medium cursor-pointer active:scale-95">Buy Tickets</a>
            <button onClick={handleAddToFavorite} className="bg-gray-700 p-2.5 rounded-full transition cursor-pointer active:scale-95">
              <Heart className={`w-5 h-5 ${favoriteMovies?.find(movie => movie._id === id || String(movie.id) === id) ? 'fill-primary text-primary' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      <p className="text-lg font-medium mt-20">Your Favorite Cast</p>
      <div className="overflow-x-auto no-scrollbar mt-8 pb-4">
        <div className="flex items-center gap-4 w-max px-4">
          {show.movie.casts?.slice(0, 12).map((cast, index) => {
            const castSrc = cast.profile_path
              ? (cast.profile_path.startsWith('http') ? cast.profile_path : image_base_url + cast.profile_path)
              : ''
            return (
              <div key={index} className="flex flex-col items-center text-center">
                {castSrc ? (
                  <img src={castSrc} alt={cast.name} className="rounded-full h-20 md:h-20 aspect-square object-cover" />
                ) : (
                  <div className="rounded-full h-20 w-20 bg-gray-800 flex items-center justify-center text-sm font-medium text-gray-400">
                    {cast.name?.[0] || '?'}
                  </div>
                )}
                <p className="font-medium text-xs mt-3">{cast.name}</p>
              </div>
            )
          })}
        </div>
      </div>

      <DateSelect dateTime={show.dateTime} id={id} />

      <p className="text-lg font-medium mt-20 mb-8">You May Also Like</p>
      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-8 max-w-6xl mx-auto'>
        {shows.slice(0, 4).map((movie) => (
          <MovieCard key={movie._id} movie={movie} />
        ))}
      </div>
      <div className="flex justify-center mt-20">
        <button onClick={() => { navigate('/movies'); scroll(0, 0) }} className="px-10 py-3 text-sm bg-primary hover:bg-primary-dull transition rounded-md font-medium cursor-pointer">Show more</button>
      </div>
    </div>
  )
}

export default MovieDetails
