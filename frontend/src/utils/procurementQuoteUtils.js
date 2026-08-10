export const getDefaultQuoteEntryFromRequest = (request = {}) => {
  const items = Array.isArray(request?.items) ? request.items : [];

  const sourceItem = items.find((item) => {
    const supplierName = item?.supplierName || item?.supplier_name || item?.supplier || '';
    const hasSupplierPrice = Number(item?.unitPrice || item?.unit_price || 0) > 0;
    const hasSupplierRef = Boolean(supplierName || item?.supplierId || item?.productId || item?.product_id);
    return hasSupplierPrice && hasSupplierRef;
  }) || items.find((item) => Number(item?.unitPrice || item?.unit_price || 0) > 0);

  const supplierName = sourceItem?.supplierName || sourceItem?.supplier_name || sourceItem?.supplier || request?.supplierName || '';
  const unitPrice = Number(sourceItem?.unitPrice ?? sourceItem?.unit_price ?? 0) || '';

  if (!sourceItem || (!supplierName && !unitPrice)) {
    return {
      price: '',
      supplierName: '',
      quote_remark: '',
      source: 'manual'
    };
  }

  return {
    price: unitPrice === '' ? '' : String(unitPrice),
    supplierName,
    quote_remark: 'Purchase from supplier product',
    source: supplierName ? 'supplier-product' : 'manual'
  };
};
