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

        const model = genAI.getGenerativeModel({ model: "gemini-flash-latest" });
        
        const prompt = `
            Extract expense details from this document (image or PDF). 
            Return the data in STRICT JSON format with the following keys:
            - Category: (Transportation, Lodging, Food, Local Travel, Miscellaneous, Others)
            - Type: (Specific type, e.g., Air Travel, Train Travel, Bus Travel, Lunch, Dinner, Petrol, etc.)
            - Date: (YYYY-MM-DD format)
            - Time: (HH:MM AM/PM format)
            - Total Amount: (Number as string)
            - details: { ... dynamic fields based on rules below ... }
            - raw_text: [Array of strings containing all text lines found on the bill]

            STRICT EXTRACTION RULES BY CATEGORY:

            1. IF CATEGORY IS "Lodging":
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

        const result = await model.generateContent([prompt, imagePart]);
        const response = await result.response;
        const text = response.text();

        // Robust JSON extraction
        let extractedData;
        try {
            // Find JSON block in case Gemini wraps it in ```json ... ```
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (!jsonMatch) throw new Error('No JSON found');
            extractedData = JSON.parse(jsonMatch[0]);
        } catch (parseError) {
            logger.error('Gemini JSON Parse Error:', { text, error: parseError.message });
            return res.status(500).json({
                success: false,
                message: 'Failed to parse AI response',
                raw: text
            });
        }

        res.json({
            success: true,
            ...extractedData
        });

    } catch (error) {
        logger.error('Gemini Extraction Error:', {
            message: error.message,
            stack: error.stack,
            details: error.details || error.response?.data
        });
        res.status(500).json({
            success: false,
            message: 'AI Extraction failed',
            details: error.message
        });
    }
});

module.exports = router;
