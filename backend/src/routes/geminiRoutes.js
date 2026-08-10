const express = require('express');
const router = express.Router();
const multer = require('multer');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const { auth } = require('../middleware/auth');
const logger = require('../utils/logger');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 } // 15MB limit
});

// Configure Gemini
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const parseModelCandidates = () => {
    const envModels = String(process.env.GEMINI_MODELS || '')
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean);

    const defaults = [
        'gemini-2.5-flash',
        'gemini-2.0-flash',
        'gemini-flash-latest'
    ];

    return [...new Set([...envModels, ...defaults])];
};

const isRetryableGeminiError = (error) => {
    const msg = String(error?.message || '').toLowerCase();
    const status = error?.status || error?.response?.status || error?.code;

    if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
        return true;
    }

    return (
        msg.includes('503') ||
        msg.includes('service unavailable') ||
        msg.includes('high demand') ||
        msg.includes('try again later') ||
        msg.includes('rate limit') ||
        msg.includes('timeout')
    );
};

const isModelUnavailableError = (error) => {
    const msg = String(error?.message || '').toLowerCase();
    const status = error?.status || error?.response?.status || error?.code;

    return (
        status === 404 ||
        msg.includes('model') && msg.includes('not found') ||
        msg.includes('not supported for generatecontent')
    );
};

const extractJsonFromModelText = (text) => {
    const jsonMatch = String(text || '').match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON found');
    return JSON.parse(jsonMatch[0]);
};

const generateWithRetry = async ({ prompt, imagePart, fileName }) => {
    const modelCandidates = parseModelCandidates();
    const maxAttemptsPerModel = 3;
    const baseBackoffMs = 1200;
    let lastError;

    for (const modelName of modelCandidates) {
        const model = genAI.getGenerativeModel({ model: modelName });

        for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt += 1) {
            try {
                logger.info('Gemini extract attempt', { fileName, model: modelName, attempt });
                const result = await model.generateContent([prompt, imagePart]);
                const response = await result.response;
                const text = response.text();
                const extractedData = extractJsonFromModelText(text);
                return { extractedData, modelName, attempt };
            } catch (error) {
                lastError = error;
                const retryable = isRetryableGeminiError(error);
                const modelUnavailable = isModelUnavailableError(error);
                logger.warn('Gemini extract attempt failed', {
                    fileName,
                    model: modelName,
                    attempt,
                    retryable,
                    modelUnavailable,
                    message: error?.message
                });

                if (modelUnavailable) {
                    break;
                }

                if (!retryable) {
                    throw error;
                }

                if (attempt < maxAttemptsPerModel) {
                    const delay = baseBackoffMs * Math.pow(2, attempt - 1);
                    await sleep(delay);
                }
            }
        }
    }

    throw lastError || new Error('Gemini extraction failed after retries');
};

/**
 * @route POST /api/gemini/extract
 * @desc Extract expense details from receipt image or PDF using Google Gemini AI
 * @access Private
 */
router.post('/extract', auth, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: 'No file uploaded' });
        }

        logger.info(`Gemini Extraction Request: File=${req.file.originalname}, Mime=${req.file.mimetype}, Size=${req.file.size} bytes`);

        const prompt = `
            Extract expense details from this document (image or PDF). 
            Return the data in STRICT JSON format with the following keys:
            - Category: (Travel, Local Travel, Food, Refreshment, Accommodation, Entertainment, Gift, Others, Document Services)
            - Type: (Specific type matching the category, e.g., Air Travel/Bus/Train for Travel; Cab/Taxi/Auto/Metro/Local Train/Local Bus for Local Travel; Breakfast/Lunch/Dinner for Food; Juice/Tea-Coffee/Water Bottle/Snacks for Refreshment; Hotel Room for Accommodation; Petrol/Parking/Toll/Internet Charges/Other for Others; Printing/Stationery/Courier for Document Services)
            - Date: (YYYY-MM-DD format)
            - Time: (HH:MM AM/PM format)
            - Total Amount: (Number as string)
            - details: { ... dynamic fields based on rules below ... }
            - raw_text: [Array of strings containing all text lines found on the bill]

            STRICT EXTRACTION RULES BY CATEGORY:

            1. IF CATEGORY IS "Accommodation":
               Extract: Hotel Name (as merchant), Location, Check In Date, Check Out Date, Check In Time, Check Out Time, Number of Person, Rent Per Day, Room No, Total Amount, Description.

            2. IF CATEGORY IS "Transportation" AND TYPE IS "Air Travel":
               Extract: Booking Platform (as merchant), Date, Time, From, To, Arrival Time, Dept Time, Air Line, Flight Number, Terminal, Total Basic Fare, Other Charges, Discount, GST, IGST, SGST, CGST, Total Amount, Passengers (Names as a string).

            3. IF CATEGORY IS "Food":
               Extract: Merchant, Date, Time, Location, Qty, Total Amount, Items: (Format as a single multi-line string like "Qty x Item Name - Amount\\n...").

            4. IF CATEGORY IS "Transportation" AND TYPE IS "Train Travel":
               Extract: Merchant (e.g. Indian Railways), Date, Time, From, To, Arrived Time, Departure Time, Number of Persons, PNR, Train No, Class, Total Amount (USE ONLY "Total Amount", do not include "Total Fare" or "Ticket Fare" separately), GST, CGST Rate, SGST/UGST Rate.

            5. IF CATEGORY IS "Transportation" AND TYPE IS "Bus Travel":
               Extract: Merchant, Date, Time, From, To, No. of Seats (or Persons), GST, Discount, Total Amount.

            GENERAL RULES:
            - Do not repeat columns. If "Total Amount" is provided, do not provide "Total Fare" or "Ticket Fare".
            - For Food, "Items" MUST be a single formatted string, not an object/array.
            - If a field is not found, do not include it in the details object.
            - Return ONLY the JSON object. No markdown formatting.
        `;

        const imagePart = {
            inlineData: {
                data: req.file.buffer.toString('base64'),
                mimeType: req.file.mimetype
            }
        };

        const { extractedData, modelName, attempt } = await generateWithRetry({
            prompt,
            imagePart,
            fileName: req.file.originalname
        });

        res.json({
            success: true,
            modelUsed: modelName,
            attempt,
            ...extractedData
        });

    } catch (error) {
        logger.error('Gemini Extraction Error:', {
            message: error.message,
            stack: error.stack,
            details: error.details || error.response?.data
        });
        const transient = isRetryableGeminiError(error);
        res.status(transient ? 503 : 500).json({
            success: false,
            message: 'AI Extraction failed',
            details: error.message,
            retryable: transient
        });
    }
});

module.exports = router;
