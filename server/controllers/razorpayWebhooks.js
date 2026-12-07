import razorpay from 'razorpay'
import Booking from '../models/Booking.js'
import paymentLink from 'razorpay/dist/types/paymentLink';

export const razorpayWebhooks = async (request, response) => {
    const razorpayInstance = new razorpay(process.env.RAZORPAY_SECRET_KEY);
    const sig = request.headers['razorpay-signature'];

    let event;

    try {
        event = razorpayInstance.webhooks.constructEvent(request.body, sig, process.env.RAZORPAY_WEBHOOK_SECRET)
    } catch (error) {
        return response.status(400).send(`Webhook Error: ${error.message}`);
    }

    try {
        switch (event.type) {
            case "payment_intent.succeeded": {
                const paymentIntent = event.data.object;
                const sessionList = await razorpayInstance.checkout.sessions.list({
                    payment_intent: paymentIntent.id
                })

                const session = sessionList.data[0];
                const { bookingId } = session.metadata;

                await Booking.findByIdAndUpdate(bookingId, {
                    isPaid: true,
                    paymentLink: ''
                })

                break;
            }

            default:
                console.log('Unhandled event type:', event.type)
                break;
        }
        response.json
            ({ received: true })
    } catch (error) {
        console.error("Webhook processing error:", error);
        response.status(500).send('Internal Server Error');
    }
}