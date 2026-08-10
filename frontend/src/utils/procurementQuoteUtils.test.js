import { getDefaultQuoteEntryFromRequest } from './procurementQuoteUtils';

describe('getDefaultQuoteEntryFromRequest', () => {
  it('prefills the quote from the first supplier-origin PR item', () => {
    const request = {
      supplierName: 'Alpha Traders',
      items: [{
        unitPrice: 145.5,
        supplierName: 'Alpha Traders',
        itemDescription: 'Steel Rod'
      }]
    };

    expect(getDefaultQuoteEntryFromRequest(request)).toEqual({
      price: '145.5',
      supplierName: 'Alpha Traders',
      quote_remark: 'Purchase from supplier product',
      source: 'supplier-product'
    });
  });

  it('keeps the row blank when no supplier-origin details exist', () => {
    const request = {
      items: [{ unitPrice: 0, itemDescription: 'Generic item' }]
    };

    expect(getDefaultQuoteEntryFromRequest(request)).toEqual({
      price: '',
      supplierName: '',
      quote_remark: '',
      source: 'manual'
    });
  });
});
