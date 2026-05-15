const express = require('express');
const OpenAI = require('openai');
const router = express.Router();

// 1. Setup OpenAI client
const openai = new OpenAI({
  apiKey: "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",
});

// Helper for the Auditor Prompt
const AUDITOR_PROMPT = `
### ROLE:
You are a professional receipt auditor and data extraction engine. 
Your goal is to parse the image of a bill and categorize it.

### EXTRACTION RULES:
1. **Identify Title & Category**:
   - **Transportation**: Bus ticket, Train ticket, Flight ticket.
   - **Lodging**: Hotel stay, Lodge, Guest house. (Field: extract room rent and number of days).
   - **Food**: Restaurant bills, food items (idly, vada, meals, dosa, biryani, etc.).
   - **Local Travels**: Metro, Rapido, Auto, Bike, Local Train, Taxi, Ola, Uber. (Field: extract FROM/TO locations).
   - **Misc**: Courier (BlueDart/DHL), Entertainment (Movies), Internet Charges, Stationary.
   - **Others**: Parking, Petrol/Fuel, Toll stickers/bills.

2. **Food Sub-Categorization (TIME-BASED)**:
   Compare the bill's timestamp to these ranges:
   - 06:00 AM - 11:59 AM -> "Breakfast"
   - 12:00 PM - 04:00 PM -> "Lunch"
   - 04:01 PM - 07:00 PM -> "Snacks"
   - 07:01 PM - 12:00 AM -> "Dinner"
   - Specific items: "Waterbottle", "Juice", "Tea/Coffee" if detected in text.

3. **Travel Extraction**:
   For Metro/Rapido/Train, extract specific origin and destination strings into "fromPlace" and "toPlace".

### OUTPUT FORMAT (STRICT JSON ONLY):
{
  "billType": "Transportation | Lodging | Food | Local Travels | Misc | Others",
  "mealType": "Breakfast | Lunch | Dinner | Snacks | Waterbottle | Juice | Tea/Coffee | null",
  "merchant": "Name of the shop/provider",
  "items": [
    { "name": "item name", "qty": number, "price": number, "amount": number }
  ],
  "total": number,
  "cgst": number | null,
  "sgst": number | null,
  "igst": number | null,
  "date": "YYYY-MM-DD",
  "time": "HH:MM AM/PM",
  "fromPlace": "origin location",
  "toPlace": "destination location",
  "roomRent": number | null,
  "days": number | null,
  "allText": "A clean concatenation of all text found on the bill for verification"
}
`;

// Route for Text-based parsing (if already have OCR)
router.post('/parse-text', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim() === "") return res.status(400).json({ error: "No text provided" });

    const chatCompletion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: "You are a professional auditor. Return only raw JSON." },
        { role: "user", content: AUDITOR_PROMPT + "\n\n### OCR TEXT:\n" + text }
      ],
      response_format: { type: "json_object" }
    });

    res.json(JSON.parse(chatCompletion.choices[0].message.content));

  } catch (err) {
    console.error("OpenAI Parsing Error:", err);
    res.status(500).json({ error: "Parsing failed", details: err.message });
  }
});

// Route for Image-based parsing (OpenAI Vision)
router.post('/extract-image', async (req, res) => {
  try {
    const { base64Image } = req.body;
    if (!base64Image) return res.status(400).json({ error: "No image data provided" });

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: AUDITOR_PROMPT },
            {
              type: "image_url",
              image_url: {
                "url": `data:image/jpeg;base64,${base64Image}`,
              },
            },
          ],
        },
      ],
      response_format: { type: "json_object" }
    });

    const parsedData = JSON.parse(response.choices[0].message.content);
    res.json(parsedData);

  } catch (err) {
    console.error("Vision API Error:", err);
    res.status(500).json({ error: "Vision extraction failed", details: err.message });
  }
});

module.exports = router;