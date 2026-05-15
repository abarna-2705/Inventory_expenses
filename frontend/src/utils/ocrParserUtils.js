/**
 * ocrParserUtils.js
 * Specialized regex and keyword logic for Metro Rail tickets.
 */

export const parseOCRText = (text) => {
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    const fullTextLower = text.toLowerCase();
    
    // Initialize result object
    const result = {
        merchant: "Metro Rail Limited",
        date: "",
        time: "",
        ticketFare: "",
        billType: "Local Travels",
        fromPlace: "",
        toPlace: "",
        allText: text
    };

    // 0. METRO RAIL LIMITED DETECTION & PARSING
    // Find the line that looks like the merchant title and clean it
    const merchantLine = lines.find(l => l.toUpperCase().includes("METRO RAIL LIMITED"));
    if (merchantLine) {
        result.merchant = merchantLine.replace(/^[«&,\s]+|[«&,\s]+$/g, '').trim();
    } else if (lines.length > 0) {
        result.merchant = lines[0].replace(/^[«&,\s]+|[«&,\s]+$/g, '').trim();
    }

    // Improved Strategy for Origin & Destination
    const originIdx = lines.findIndex(l => l.toLowerCase().includes("origin"));
    const destIdx = lines.findIndex(l => l.toLowerCase().includes("destination"));

    if (originIdx !== -1) {
        let line = lines[originIdx];
        let match = line.match(/Origin\s*[:\-_]?\s*(.+)/i);
        if (match && match[1].trim().length > 1) {
            result.fromPlace = match[1].trim();
        } else if (lines[originIdx + 1] && !lines[originIdx + 1].toLowerCase().includes("destination")) {
            result.fromPlace = lines[originIdx + 1].trim();
        }
    }

    if (destIdx !== -1) {
        let line = lines[destIdx];
        let match = line.match(/Destination\s*[:\-_]?\s*(.+)/i);
        if (match && match[1].trim().length > 1) {
            result.toPlace = match[1].trim();
        } else if (lines[destIdx + 1] && !lines[destIdx + 1].toLowerCase().includes("fare")) {
            result.toPlace = lines[destIdx + 1].trim();
        }
    }

    // POST-PROCESSING: Handle merges and Label Removal
    const mergedOriginDest = (result.fromPlace + " " + result.toPlace).trim();
    const splitters = [" _S ", " — ", " to ", " - ", " -> ", " _ "];
    
    for (let split of splitters) {
        if (mergedOriginDest.includes(split)) {
            const parts = mergedOriginDest.split(split);
            if (parts.length >= 2) {
                result.fromPlace = parts[0].trim();
                result.toPlace = parts[1].trim();
                break;
            }
        }
    }

    // Ticket fare -> amount
    const fareRegex = /fare\s*[:\-_\s]*([^\d]*(\d+(?:[.,]\d{2})))/i;
    const fareMatch = text.match(fareRegex);
    if (fareMatch) {
        result.ticketFare = fareMatch[2].replace(',', '.');
    } else {
        const fareLine = lines.find(l => l.toLowerCase().includes("fare"));
        if (fareLine) {
            const numAtEnd = fareLine.match(/(\d+[.,]\d{2})/);
            if (numAtEnd) result.ticketFare = numAtEnd[1].replace(',', '.');
        }
    }

    // Booking Date & Time
    const bookingFullRegex = /(?:Booking\s*Date\s*.*?\s*Time\s*)[:\-_\s]*(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s*.*?\s*(\d{1,2}:\d{2}(?::\d{2})?(\s*(?:AM|PM|am|pm))?)/i;
    const bookingMatch = text.match(bookingFullRegex);
    
    if (bookingMatch) {
        result.date = bookingMatch[1];
        result.time = bookingMatch[2];
    } else {
        const datePattern = /(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/;
        const timePattern = /(\d{1,2}:\d{2}(?::\d{2})?(\s*(?:AM|PM|am|pm))?)/i;
        const dMatch = text.match(datePattern);
        const tMatch = text.match(timePattern);
        if (dMatch) result.date = dMatch[0];
        if (tMatch) result.time = tMatch[0];
    }

    // Final Clean: Remove noisy characters AND the labels from the values themselves
    const cleanValue = (val) => {
        if (!val) return "";
        return val
            .replace(/^[:\-_«&,\s]+|[:\-_«&,\s]+$/g, '')
            .replace(/Origin/gi, '')
            .replace(/Destination/gi, '')
            .trim();
    };

    result.fromPlace = cleanValue(result.fromPlace);
    result.toPlace = cleanValue(result.toPlace);
    result.merchant = cleanValue(result.merchant);

    return result;
};
