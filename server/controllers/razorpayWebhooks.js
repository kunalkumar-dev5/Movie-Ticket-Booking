import Razorpay from 'razorpay';
import Booking from '../models/Booking.js';

export const razorpayWebhooks = async (request, response) => {
    const sig = request.headers['x-razorpay-signature'];
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
        return response.status(400).send('Webhook Error: Missing signature or secret');
    }

    const rawBody = Buffer.isBuffer(request.body)
        ? request.body.toString('utf8')
        : JSON.stringify(request.body);

    let event;

    try {
        const isValid = Razorpay.validateWebhookSignature(rawBody, sig, webhookSecret);
        if (!isValid) {
            return response.status(400).send('Webhook Error: Invalid signature');
        }
        event = JSON.parse(rawBody);
    } catch (error) {
        return response.status(400).send(`Webhook Error: ${error.message}`);
    }

    try {
        switch (event.event) {
            case 'payment_link.paid':
            case 'payment.captured': {
                const bookingId =
                    event.payload?.payment_link?.entity?.notes?.bookingId ||
                    event.payload?.payment?.entity?.notes?.bookingId;

                if (bookingId) {
                    await Booking.findByIdAndUpdate(bookingId, {
                        isPaid: true,
                        paymentLink: ''
                    });
                }
                break;
            }

            default:
                console.log('Unhandled event type:', event.event);
                break;
        }

        response.json({ received: true });
    } catch (error) {
        console.error('Webhook processing error:', error);
        response.status(500).send('Internal Server Error');
    }
};
