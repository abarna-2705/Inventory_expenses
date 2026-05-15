const crypto = require('crypto');

// Payment Gateway Configuration
const PAYMENT_CONFIG = {
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_demo_key',
    keySecret: process.env.RAZORPAY_KEY_SECRET || 'rzp_test_demo_secret',
    enabled: process.env.RAZORPAY_ENABLED !== 'false'
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || 'sk_test_demo_key',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_demo_key',
    enabled: process.env.STRIPE_ENABLED !== 'false'
  },
  paypal: {
    clientId: process.env.PAYPAL_CLIENT_ID || 'paypal_demo_client_id',
    clientSecret: process.env.PAYPAL_CLIENT_SECRET || 'paypal_demo_secret',
    mode: process.env.PAYPAL_MODE || 'sandbox', // 'sandbox' or 'live'
    enabled: process.env.PAYPAL_ENABLED !== 'false'
  }
};

/**
 * Razorpay Payment Gateway Integration
 */
class RazorpayGateway {
  constructor() {
    this.keyId = PAYMENT_CONFIG.razorpay.keyId;
    this.keySecret = PAYMENT_CONFIG.razorpay.keySecret;
  }

  async createOrder(amount, currency, receipt, notes = {}, paymentMethod = null) {
    // In production, use Razorpay SDK
    // const Razorpay = require('razorpay');
    // const instance = new Razorpay({
    //   key_id: this.keyId,
    //   key_secret: this.keySecret
    // });
    // return await instance.orders.create({ amount, currency, receipt, notes });

    // Demo mode - simulate order creation
    const orderId = `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    return {
      id: orderId,
      entity: 'order',
      amount: amount,
      amount_paid: 0,
      amount_due: amount,
      currency: currency,
      receipt: receipt,
      status: 'created',
      attempts: 0,
      notes: notes,
      method: paymentMethod,
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  async processNetBanking(orderId, bankCode) {
    // In production, use Razorpay SDK with bank selection
    // Demo mode - simulate net banking payment
    return {
      id: `pay_${Date.now()}`,
      entity: 'payment',
      amount: 0,
      currency: 'INR',
      status: 'authorized',
      order_id: orderId,
      method: 'netbanking',
      bank: bankCode,
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  async processCardPayment(orderId, cardDetails) {
    // In production, use Razorpay SDK with card details
    // cardDetails: { number, expiry, cvv, name, cardType }
    // Demo mode - simulate card payment
    return {
      id: `pay_${Date.now()}`,
      entity: 'payment',
      amount: 0,
      currency: 'INR',
      status: 'authorized',
      order_id: orderId,
      method: 'card',
      card: {
        last4: cardDetails.number ? cardDetails.number.slice(-4) : '****',
        network: cardDetails.cardType || 'unknown',
        type: 'credit'
      },
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  async processUpiPayment(orderId, upiId) {
    // In production, use Razorpay SDK with UPI
    // Demo mode - simulate UPI payment
    return {
      id: `pay_${Date.now()}`,
      entity: 'payment',
      amount: 0,
      currency: 'INR',
      status: 'authorized',
      order_id: orderId,
      method: 'upi',
      vpa: upiId,
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  verifyPaymentSignature(orderId, paymentId, signature) {
    const body = orderId + '|' + paymentId;
    const expectedSignature = crypto
      .createHmac('sha256', this.keySecret)
      .update(body)
      .digest('hex');
    
    return expectedSignature === signature;
  }

  async capturePayment(paymentId, amount, currency) {
    // In production, use Razorpay SDK to capture payment
    // const Razorpay = require('razorpay');
    // const instance = new Razorpay({
    //   key_id: this.keyId,
    //   key_secret: this.keySecret
    // });
    // return await instance.payments.capture(paymentId, amount, currency);

    // Demo mode
    return {
      id: paymentId,
      entity: 'payment',
      amount: amount,
      currency: currency,
      status: 'captured',
      method: 'card',
      captured: true,
      created_at: Math.floor(Date.now() / 1000)
    };
  }

  async refundPayment(paymentId, amount) {
    // In production, use Razorpay SDK
    // Demo mode
    return {
      id: `rfnd_${Date.now()}`,
      entity: 'refund',
      amount: amount,
      payment_id: paymentId,
      status: 'processed',
      created_at: Math.floor(Date.now() / 1000)
    };
  }
}

/**
 * Stripe Payment Gateway Integration
 */
class StripeGateway {
  constructor() {
    this.secretKey = PAYMENT_CONFIG.stripe.secretKey;
    this.publishableKey = PAYMENT_CONFIG.stripe.publishableKey;
  }

  async createPaymentIntent(amount, currency, metadata = {}, paymentMethod = null) {
    // In production, use Stripe SDK
    // const stripe = require('stripe')(this.secretKey);
    // return await stripe.paymentIntents.create({
    //   amount,
    //   currency,
    //   metadata,
    //   payment_method_types: ['card']
    // });

    // Demo mode
    const intentId = `pi_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    return {
      id: intentId,
      object: 'payment_intent',
      amount: amount,
      currency: currency,
      status: 'requires_payment_method',
      client_secret: `${intentId}_secret_demo`,
      metadata: metadata,
      payment_method: paymentMethod,
      created: Math.floor(Date.now() / 1000)
    };
  }

  async processCardPayment(paymentIntentId, cardDetails) {
    // In production, use Stripe SDK
    // cardDetails: { number, exp_month, exp_year, cvc, cardType }
    // Demo mode - simulate card payment
    return {
      id: paymentIntentId,
      status: 'succeeded',
      amount_received: 0,
      payment_method: {
        card: {
          brand: cardDetails.cardType || 'visa',
          last4: cardDetails.number ? cardDetails.number.slice(-4) : '****',
          exp_month: cardDetails.exp_month,
          exp_year: cardDetails.exp_year
        }
      },
      charges: {
        data: [{
          id: `ch_${Date.now()}`,
          status: 'succeeded'
        }]
      }
    };
  }

  async confirmPayment(paymentIntentId, paymentMethodId) {
    // In production, use Stripe SDK
    // Demo mode
    return {
      id: paymentIntentId,
      status: 'succeeded',
      amount_received: 0,
      charges: {
        data: [{
          id: `ch_${Date.now()}`,
          status: 'succeeded'
        }]
      }
    };
  }

  async refundPayment(chargeId, amount) {
    // In production, use Stripe SDK
    // Demo mode
    return {
      id: `re_${Date.now()}`,
      object: 'refund',
      amount: amount,
      charge: chargeId,
      status: 'succeeded',
      created: Math.floor(Date.now() / 1000)
    };
  }
}

/**
 * PayPal Payment Gateway Integration
 */
class PayPalGateway {
  constructor() {
    this.clientId = PAYMENT_CONFIG.paypal.clientId;
    this.clientSecret = PAYMENT_CONFIG.paypal.clientSecret;
    this.mode = PAYMENT_CONFIG.paypal.mode;
  }

  async createOrder(amount, currency) {
    // In production, use PayPal SDK
    // Demo mode
    const orderId = `PAYPAL_${Date.now()}_${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    return {
      id: orderId,
      status: 'CREATED',
      links: [
        {
          href: `https://www.sandbox.paypal.com/checkoutnow?token=${orderId}`,
          rel: 'approve',
          method: 'GET'
        }
      ]
    };
  }

  async captureOrder(orderId) {
    // In production, use PayPal SDK
    // Demo mode
    return {
      id: orderId,
      status: 'COMPLETED',
      purchase_units: [{
        payments: {
          captures: [{
            id: `CAPTURE_${Date.now()}`,
            status: 'COMPLETED',
            amount: {
              currency_code: 'USD',
              value: '0.00'
            }
          }]
        }
      }]
    };
  }

  async refundCapture(captureId, amount, currency) {
    // In production, use PayPal SDK
    // Demo mode
    return {
      id: `REFUND_${Date.now()}`,
      status: 'COMPLETED',
      amount: {
        currency_code: currency,
        value: amount.toString()
      }
    };
  }
}

/**
 * Payment Gateway Factory
 */
class PaymentGatewayFactory {
  static getGateway(gatewayType) {
    switch (gatewayType) {
      case 'razorpay':
        return new RazorpayGateway();
      case 'stripe':
        return new StripeGateway();
      case 'paypal':
        return new PayPalGateway();
      default:
        throw new Error(`Unsupported payment gateway: ${gatewayType}`);
    }
  }

  static getAvailableGateways() {
    const gateways = [];
    
    if (PAYMENT_CONFIG.razorpay.enabled) {
      gateways.push({
        id: 'razorpay',
        name: 'Razorpay',
        description: 'Pay with Credit/Debit Card, NetBanking, UPI, Wallets',
        logo: '/images/razorpay-logo.png',
        methods: ['card', 'netbanking', 'upi', 'wallet'],
        subMethods: {
          card: ['credit_card', 'debit_card', 'amex_card'],
          netbanking: ['hdfc', 'icici', 'sbi', 'axis', 'kotak', 'other'],
          upi: ['upi_collect', 'upi_qr', 'upi_intent']
        }
      });
    }

    if (PAYMENT_CONFIG.stripe.enabled) {
      gateways.push({
        id: 'stripe',
        name: 'Stripe',
        description: 'Pay securely with Stripe',
        logo: '/images/stripe-logo.png',
        methods: ['card'],
        subMethods: {
          card: ['credit_card', 'debit_card', 'amex_card']
        }
      });
    }

    if (PAYMENT_CONFIG.paypal.enabled) {
      gateways.push({
        id: 'paypal',
        name: 'PayPal',
        description: 'Pay with your PayPal account',
        logo: '/images/paypal-logo.png',
        methods: ['paypal']
      });
    }

    // Always available offline methods
    gateways.push(
      {
        id: 'bank_transfer',
        name: 'Bank Transfer',
        description: 'Direct bank transfer/NEFT/RTGS',
        logo: '/images/bank-logo.png',
        methods: ['bank']
      },
      {
        id: 'cheque',
        name: 'Cheque',
        description: 'Payment by cheque',
        logo: '/images/cheque-logo.png',
        methods: ['cheque']
      },
      {
        id: 'cash',
        name: 'Cash',
        description: 'Cash payment',
        logo: '/images/cash-logo.png',
        methods: ['cash']
      }
    );

    return gateways;
  }
}

module.exports = {
  RazorpayGateway,
  StripeGateway,
  PayPalGateway,
  PaymentGatewayFactory,
  PAYMENT_CONFIG
};
