import { useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { assets, dummyDateTimeData, dummyShowsData } from "../assets/assets"
import Loading from "../components/Loading"
import { ArrowRightIcon, ClockIcon } from "lucide-react"
import isoTimeFormat from "../lib/isoTimeFormat"
import BlurCircle from "../components/BlurCircle"
import toast from "react-hot-toast"

const SeatLayout = () => {

    const groupRows = [["A", "B"], ["C", "D"], ["E", "F"], ["G", "H"], ["I", "J"]]

    const { id, date } = useParams()
    const [selectedSeats, setSelectedSeats] = useState([])
    const [selectedTime, setSelectedTime] = useState(null)
    const [show, setShow] = useState(null)

    const navigate = useNavigate()

    const getShow = async () => {
        const show = dummyShowsData.find(show => show._id === id || String(show.id) === id)
        if (show) {
            setShow({
                movie: show,
                dateTime: dummyDateTimeData
            })
        }
    }

    const handleSeatClick = (seatId) => {
        if (!selectedTime) {
            return toast("Please select time first")
        }
        if (!selectedSeats.includes(seatId) && selectedSeats.length > 4) {
            return toast("You can only select 5 seats")
        }
        setSelectedSeats(prev => prev.includes(seatId) ? prev.filter(seat => seat !== seatId) : [...prev, seatId])
    }

    const renderSeats = (row, count = 9) => (
        <div key={row} className='flex gap-2 mt-2'>
            <div className="flex flex-nowrap items-center justify-center gap-1.5 sm:gap-2 w-max">
                {Array.from({ length: count }, (_, i) => {
                    const seatId = `${row}${i + 1}`;
                    return (
                        <button
                            key={seatId}
                            type="button"
                            onClick={() => handleSeatClick(seatId)}
                            className={`h-7 w-7 sm:h-8 sm:w-8 text-[11px] sm:text-xs shrink-0 rounded border border-primary/60 cursor-pointer transition ${selectedSeats.includes(seatId) ? "bg-primary text-white" : "hover:bg-primary/30"}`}
                        >
                            {seatId}
                        </button>
                    )
                })}
            </div>
        </div>
    )

    useEffect(() => {
        getShow()
    }, [id])

    return show ? (
        <div className="flex flex-col md:flex-row gap-8 md:gap-10 px-4 sm:px-6 md:px-16 lg:px-28 xl:px-40 py-28 md:pt-44 overflow-x-clip">
            {/* Available Timing */}
            <div className="w-full md:w-60 shrink-0 bg-primary/10 border border-primary/20 rounded-lg py-6 md:py-10 h-max md:sticky md:top-30">
                <p className="text-lg font-semibold px-6">Available Timings</p>
                <div className="mt-4 md:mt-5 flex flex-wrap md:flex-col gap-2 md:gap-1 px-4 md:px-0">
                    {show.dateTime[date] && show.dateTime[date].length > 0 ? (
                        show.dateTime[date].map((item) => (
                            <div
                                key={item.showId || item.time}
                                onClick={() => setSelectedTime(item)}
                                className={`flex items-center gap-2 px-4 md:px-6 py-2 w-max rounded-md md:rounded-r-md md:rounded-l-none cursor-pointer transition ${selectedTime?.time === item.time ? "bg-primary text-white" : "hover:bg-primary/20"}`}
                            >
                                <ClockIcon className="w-4 h-4" />
                                <p className="text-sm">{isoTimeFormat(item.time)}</p>
                            </div>
                        ))
                    ) : (
                        <p className="text-sm text-gray-400 px-2 md:px-6 py-2">No timings available</p>
                    )}
                </div>
            </div>

            {/* Seats layout */}
            <div className="relative flex-1 min-w-0 w-full flex flex-col items-center max-md:mt-6">
                <BlurCircle top="-100px" left="-100px" />
                <BlurCircle bottom="0" right="0" />
                <h1 className="text-2xl font-semibold mb-4">Select your seat</h1>
                <img src={assets.screenImage} alt="screen" className="max-w-full" />
                <p className="text-gray-400 text-sm mb-6">SCREEN SIDE</p>

                <div className="w-full overflow-x-auto no-scrollbar pb-2">
                    <div className="flex flex-col items-center w-max mx-auto mt-6 md:mt-10 text-xs text-gray-300 px-2">
                        <div className="grid grid-cols-[repeat(2,max-content)] md:grid-cols-1 gap-6 md:gap-2 mb-6">
                            {groupRows[0].map(row => renderSeats(row))}
                        </div>

                        <div className="grid grid-cols-[repeat(2,max-content)] gap-6 md:gap-11">
                            {groupRows.slice(1).map((group, idx) => (
                                <div key={idx}>
                                    {group.map(row => renderSeats(row))}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <button onClick={() => navigate('/my-bookings')} className="flex items-center gap-1 mt-16 md:mt-20 px-10 py-3 text-sm bg-primary
                hover:bg-primary-dull transition rounded-full font-medium cursor-pointer active:scale-95">
                    Proceed to Checkout
                    <ArrowRightIcon strokeWidth={3} className="w-4 h-4" />
                </button>
            </div>

        </div>
    ) : (
        <Loading />
    )
}

export default SeatLayout
