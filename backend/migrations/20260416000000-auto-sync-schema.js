'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('purchase_orders', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      poNumber: {"type":"VARCHAR(50)","allowNull":false,"field":"po_number"},
      extraTableId: {"type":"INTEGER","allowNull":true,"field":"extra_table_id"},
      rfqId: {"type":"INTEGER","allowNull":true,"field":"rfq_id"},
      prId: {"type":"INTEGER","allowNull":true,"field":"pr_id"},
      orderById: {"type":"INTEGER","allowNull":true,"field":"order_by_id"},
      orderToId: {"type":"INTEGER","allowNull":true,"field":"order_to_id"},
      status: {"type":"VARCHAR(255)","field":"status"},
      orderDate: {"type":"DATE","field":"order_date"},
      expectedDeliveryDate: {"type":"DATE","field":"expected_delivery_date"},
      totalInWords: {"type":"JSON","allowNull":true,"field":"total_in_words"},
      actualDeliveryDate: {"type":"DATE","field":"actual_delivery_date"},
      totalAmount: {"type":"DECIMAL(15,2)","field":"total_amount"},
      taxAmount: {"type":"DECIMAL(15,2)","field":"tax_amount"},
      discountAmount: {"type":"DECIMAL(15,2)","field":"discount_amount"},
      netAmount: {"type":"DECIMAL(15,2)","field":"net_amount"},
      paymentTerms: {"type":"VARCHAR(200)","field":"payment_terms"},
      pdfPath: {"type":"VARCHAR(255)","allowNull":true,"field":"pdfPath"},
      createdBy: {"type":"INTEGER","allowNull":true,"field":"created_by"},
      approvedBy: {"type":"INTEGER","field":"approved_by"},
      approvedAt: {"type":"DATETIME","field":"approved_at"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('purchase_orders_extra', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      purchaseOrderId: {"type":"INTEGER","allowNull":false,"field":"purchase_order_id"},
      currency: {"type":"JSON","field":"currency"},
      signature: {"type":"JSON","field":"signature"},
      notes: {"type":"JSON","field":"notes"},
      attachment: {"type":"JSON","field":"attachment"},
      additionalInfo: {"type":"JSON","field":"additional_info"},
      termsAndConditions: {"type":"JSON","field":"terms_and_conditions"},
      paymentTerms: {"type":"JSON","field":"payment_terms"},
      advancedOptions: {"type":"JSON","field":"advanced_options"},
      createdAt: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updatedAt: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
      poId: {"type":"INTEGER","allowNull":true,"field":"po_id"},
    });

    await queryInterface.createTable('purchase_requests', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prNumber: {"type":"VARCHAR(50)","allowNull":false,"field":"pr_number"},
      department: {"type":"VARCHAR(100)","allowNull":false,"field":"department"},
      requestedBy: {"type":"INTEGER","allowNull":false,"field":"requested_by"},
      priority: {"type":"TEXT","field":"priority"},
      status: {"type":"TEXT","field":"status"},
      selectedApproverId: {"type":"INTEGER","allowNull":true,"field":"selected_approver_id"},
      totalAmount: {"type":"DECIMAL(15,2)","field":"total_amount"},
      justification: {"type":"TEXT","field":"justification"},
      requiredDate: {"type":"DATE","field":"required_date"},
      approvedBy: {"type":"INTEGER","allowNull":true,"field":"approved_by"},
      approvedAt: {"type":"DATETIME","allowNull":true,"field":"approved_at"},
      rejectionReason: {"type":"TEXT","field":"rejection_reason"},
      quote_remark: {"type":"TEXT","allowNull":true,"field":"quote_remark"},
      quotePrice: {"type":"DECIMAL(15,2)","allowNull":true,"field":"quote_price"},
      quoteDocument: {"type":"TEXT","allowNull":true,"field":"quote_document"},
      adminSelectedQuoteIndex: {"type":"INTEGER","allowNull":true,"field":"admin_selected_quote_index"},
      managerNegotiatedAmount: {"type":"DECIMAL(15,2)","allowNull":true,"field":"manager_negotiated_amount"},
      approverNegotiatedAmount: {"type":"DECIMAL(15,2)","allowNull":true,"field":"approver_negotiated_amount"},
      accountsNegotiatedAmount: {"type":"DECIMAL(15,2)","allowNull":true,"field":"accounts_negotiated_amount"},
      finalApprovedAmount: {"type":"DECIMAL(15,2)","allowNull":true,"field":"final_approved_amount"},
      quoteUploadedBy: {"type":"INTEGER","allowNull":true,"field":"quote_uploaded_by"},
      quoteUploadedAt: {"type":"DATETIME","allowNull":true,"field":"quote_uploaded_at"},
      quoteDeletedBy: {"type":"INTEGER","allowNull":true,"field":"quote_deleted_by"},
      quoteDeletedAt: {"type":"DATETIME","allowNull":true,"field":"quote_deleted_at"},
      deletedAt: {"type":"DATETIME","allowNull":true,"field":"deleted_at"},
      deletedBy: {"type":"INTEGER","allowNull":true,"field":"deleted_by"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('orders_by', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      businessName: {"type":"VARCHAR(255)","allowNull":false,"field":"business_name"},
      address: {"type":"VARCHAR(255)","allowNull":false,"field":"address"},
      city: {"type":"VARCHAR(255)","allowNull":false,"field":"city"},
      state: {"type":"VARCHAR(255)","allowNull":false,"field":"state"},
      pincode: {"type":"VARCHAR(255)","allowNull":false,"field":"pincode"},
      country: {"type":"VARCHAR(255)","allowNull":false,"field":"country"},
      phone: {"type":"VARCHAR(20)","allowNull":false,"field":"phone"},
      email: {"type":"VARCHAR(255)","allowNull":false,"field":"email"},
      logoFile: {"type":"VARCHAR(255)","allowNull":true,"field":"logo_file"},
      gstin: {"type":"VARCHAR(20)","field":"gstin"},
      pan: {"type":"VARCHAR(15)","field":"pan"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('supplierCategories', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      name: {"type":"VARCHAR(255)","allowNull":false,"field":"name"},
      description: {"type":"TEXT","allowNull":true,"field":"description"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('supplierDepartment', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      dept_name: {"type":"VARCHAR(255)","allowNull":false,"field":"dept_name"},
      code: {"type":"VARCHAR(255)","allowNull":false,"field":"code"},
      description: {"type":"TEXT","allowNull":true,"field":"description"},
      isActive: {"type":"TINYINT(1)","allowNull":false,"field":"is_active"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('ho_assets_details', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      assets_type: {"type":"VARCHAR(100)","allowNull":false,"field":"assets_type"},
      assigned_to: {"type":"INTEGER","allowNull":true,"field":"assigned_to"},
      department: {"type":"INTEGER","allowNull":false,"field":"department"},
      categoryId: {"type":"INTEGER","allowNull":false,"field":"category_id"},
      location: {"type":"VARCHAR(200)","field":"location"},
      assets_code: {"type":"VARCHAR(200)","allowNull":false,"field":"assets_code"},
      model: {"type":"VARCHAR(200)","allowNull":true,"field":"model"},
      mobile_number: {"type":"VARCHAR(200)","allowNull":true,"field":"mobile_number"},
      sim_name: {"type":"VARCHAR(200)","allowNull":true,"field":"sim_name"},
      plan_type: {"type":"VARCHAR(500)","allowNull":true,"field":"plan_type"},
      plan_amount: {"type":"VARCHAR(500)","allowNull":true,"field":"plan_amount"},
      validity_days: {"type":"VARCHAR(500)","allowNull":true,"field":"validity_days"},
      assets_document: {"type":"VARCHAR(255)","allowNull":true,"field":"assets_document"},
      billing_document: {"type":"VARCHAR(255)","allowNull":true,"field":"billing_document"},
      warranty_document: {"type":"VARCHAR(255)","allowNull":true,"field":"warranty_document"},
      brand: {"type":"VARCHAR(200)","allowNull":true,"field":"brand"},
      status: {"type":"VARCHAR(200)","allowNull":false,"field":"status"},
      assigned_by: {"type":"VARCHAR(200)","allowNull":true,"field":"assigned_by"},
      purchase_date: {"type":"DATETIME","allowNull":false,"field":"purchase_date"},
      purchased_by: {"type":"VARCHAR(200)","allowNull":true,"field":"purchased_by"},
      purchase_cost: {"type":"VARCHAR(200)","allowNull":false,"field":"purchase_cost"},
      vendor_supplier: {"type":"VARCHAR(200)","allowNull":true,"field":"vendor_supplier"},
      warranty_details: {"type":"VARCHAR(200)","allowNull":false,"field":"warranty_details"},
      warranty_end_date: {"type":"DATETIME","allowNull":true,"field":"warranty_end_date"},
      warranty_start_date: {"type":"DATETIME","allowNull":true,"field":"warranty_start_date"},
      daysDifference: {"type":"VARCHAR(200)","allowNull":true,"field":"daysDifference"},
      createdBy: {"type":"INTEGER","allowNull":true,"field":"created_by"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
      category_id: {"type":"INTEGER","allowNull":true,"field":"category_id"},
    });

    await queryInterface.createTable('new_users', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      username: {"type":"VARCHAR(50)","allowNull":false,"field":"username"},
      email: {"type":"VARCHAR(100)","allowNull":false,"field":"email"},
      passwordHash: {"type":"VARCHAR(255)","allowNull":false,"field":"password_hash"},
      firstName: {"type":"VARCHAR(50)","allowNull":false,"field":"first_name"},
      lastName: {"type":"VARCHAR(50)","allowNull":false,"field":"last_name"},
      role: {"type":"TEXT","allowNull":false,"field":"role"},
      department: {"type":"VARCHAR(100)","allowNull":true,"field":"department"},
      location: {"type":"VARCHAR(100)","allowNull":true,"field":"location"},
      managerType: {"type":"TEXT","allowNull":true,"field":"manager_type"},
      managerId: {"type":"INTEGER","allowNull":true,"field":"manager_id"},
      phone: {"type":"VARCHAR(20)","allowNull":true,"field":"phone"},
      profileImage: {"type":"TEXT","allowNull":true,"field":"profile_image"},
      isActive: {"type":"TINYINT(1)","field":"is_active"},
      isApproved: {"type":"TINYINT(1)","field":"is_approved"},
      approvedBy: {"type":"INTEGER","allowNull":true,"field":"approved_by"},
      approvedAt: {"type":"DATETIME","allowNull":true,"field":"approved_at"},
      rejectionReason: {"type":"TEXT","allowNull":true,"field":"rejection_reason"},
      lastLogin: {"type":"DATETIME","allowNull":true,"field":"last_login"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('chat_rooms', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prId: {"type":"INTEGER","allowNull":false,"field":"pr_id"},
      createdAt: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updatedAt: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('chat_messages', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      roomId: {"type":"INTEGER","allowNull":false,"field":"room_id"},
      senderId: {"type":"INTEGER","allowNull":false,"field":"sender_id"},
      message: {"type":"TEXT","allowNull":false,"field":"message"},
      createdAt: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updatedAt: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('products', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prdNumber: {"type":"VARCHAR(50)","allowNull":false,"field":"prd_number"},
      pr_id: {"type":"INTEGER","allowNull":false,"field":"pr_id"},
      po_id: {"type":"INTEGER","allowNull":false,"field":"po_id"},
      po_item_id: {"type":"INTEGER","allowNull":true,"field":"po_item_id"},
      received_qty: {"type":"INTEGER","allowNull":false,"field":"received_qty"},
      status: {"type":"TEXT","field":"status"},
      product_image: {"type":"VARCHAR(255)","allowNull":true,"field":"product_image"},
      delivered_by: {"type":"INTEGER","allowNull":true,"field":"delivered_by"},
      delivered_at: {"type":"DATETIME","allowNull":true,"field":"delivered_at"},
      rejected_by: {"type":"INTEGER","allowNull":true,"field":"rejected_by"},
      rejected_at: {"type":"DATETIME","allowNull":true,"field":"rejected_at"},
      rejected_reason: {"type":"VARCHAR(255)","allowNull":true,"field":"rejected_reason"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
      poId: {"type":"INTEGER","allowNull":true,"field":"po_id"},
    });

    await queryInterface.createTable('purchase_order_items', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      poId: {"type":"INTEGER","allowNull":false,"field":"po_id"},
      itemId: {"type":"INTEGER","field":"item_id"},
      itemDescription: {"type":"VARCHAR(500)","field":"item_description"},
      quantity: {"type":"DECIMAL(10,2)","allowNull":false,"field":"quantity"},
      unitPrice: {"type":"DECIMAL(10,2)","field":"unit_price"},
      dynamicFields: {"type":"JSON","allowNull":true,"field":"dynamic_fields"},
      itemImage: {"type":"VARCHAR(500)","field":"item_image"},
      amount: {"type":"DECIMAL(15,2)","field":"amount"},
      gstRate: {"type":"DECIMAL(5,2)","field":"gst_rate"},
      cgstAmount: {"type":"DECIMAL(15,2)","field":"cgst"},
      sgstAmount: {"type":"DECIMAL(15,2)","field":"sgst"},
      igstAmount: {"type":"DECIMAL(15,2)","field":"igst"},
      discountAmount: {"type":"DECIMAL(15,2)","field":"discount_amount"},
      taxDiscountAmount: {"type":"DECIMAL(15,2)","field":"tax_discount_amount"},
      totalAmount: {"type":"DECIMAL(15,2)","field":"total_price"},
      remarks: {"type":"TEXT","field":"remarks"},
      purchaseImage: {"type":"VARCHAR(550)","allowNull":true,"field":"purchase_image"},
      imgUrl: {"type":"VARCHAR(500)","allowNull":true,"field":"img_url"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
    });

    await queryInterface.createTable('poDesign', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      poId: {"type":"VARCHAR(255)","allowNull":true,"field":"po_id"},
      primaryColor: {"type":"VARCHAR(255)","allowNull":true,"field":"primary_color"},
      secondaryColor: {"type":"VARCHAR(255)","allowNull":true,"field":"secondary_color"},
      headingColor: {"type":"VARCHAR(255)","allowNull":true,"field":"heading_color"},
      fontFamily: {"type":"VARCHAR(255)","allowNull":true,"field":"font_family"},
      selectedTemplate: {"type":"VARCHAR(255)","allowNull":true,"field":"selected_template"},
      isActive: {"type":"TINYINT(1)","field":"is_active"},
      createdAt: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updatedAt: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('renewalPlans', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      device_type: {"type":"VARCHAR(100)","allowNull":false,"field":"device_type"},
      asset_id: {"type":"INTEGER","allowNull":true,"field":"asset_id"},
      ho_asset_id: {"type":"INTEGER","allowNull":true,"field":"ho_asset_id"},
      asset_source: {"type":"TEXT","allowNull":true,"field":"asset_source"},
      phone_no: {"type":"VARCHAR(100)","allowNull":true,"field":"phone_no"},
      category: {"type":"VARCHAR(50)","allowNull":false,"field":"category"},
      plan_name: {"type":"VARCHAR(100)","allowNull":true,"field":"plan_name"},
      plan_type: {"type":"VARCHAR(100)","allowNull":true,"field":"plan_type"},
      plan_amount: {"type":"DECIMAL(10,2)","allowNull":true,"field":"plan_amount"},
      plan_duration: {"type":"VARCHAR(100)","allowNull":true,"field":"plan_duration"},
      plan_description: {"type":"TEXT","allowNull":true,"field":"plan_description"},
      custom_field: {"type":"TEXT","allowNull":true,"field":"custom_field"},
      custom_field_label: {"type":"VARCHAR(200)","allowNull":true,"field":"custom_field_label"},
      expire_date: {"type":"DATE","allowNull":true,"field":"expire_date"},
      sim_name: {"type":"VARCHAR(100)","allowNull":true,"field":"sim_name"},
      router_name: {"type":"VARCHAR(100)","allowNull":true,"field":"router_name"},
      router_id: {"type":"VARCHAR(100)","allowNull":true,"field":"router_id"},
      networking_company: {"type":"VARCHAR(100)","allowNull":true,"field":"networking_company"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('server_plans', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      hosting_server_name: {"type":"VARCHAR(255)","allowNull":false,"field":"hosting_server_name"},
      server_plan: {"type":"VARCHAR(255)","allowNull":false,"field":"server_plan"},
      expire_date: {"type":"DATE","allowNull":false,"field":"expire_date"},
      plan_type: {"type":"VARCHAR(100)","allowNull":false,"field":"plan_type"},
      plan_amount: {"type":"DECIMAL(10,2)","allowNull":false,"field":"plan_amount"},
      hosting_username: {"type":"VARCHAR(255)","allowNull":false,"field":"hosting_username"},
      hosting_password: {"type":"VARCHAR(255)","allowNull":false,"field":"hosting_password"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('purchase_request_items', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prId: {"type":"INTEGER","allowNull":false,"field":"pr_id"},
      itemId: {"type":"INTEGER","field":"item_id"},
      itemDescription: {"type":"VARCHAR(500)","allowNull":false,"field":"item_description"},
      quantity: {"type":"DECIMAL(10,2)","allowNull":false,"field":"quantity"},
      unitPrice: {"type":"DECIMAL(10,2)","field":"unit_price"},
      gstRate: {"type":"DECIMAL(10,2)","field":"gst_rate"},
      totalPrice: {"type":"DECIMAL(15,2)","field":"total_price"},
      purchaseImage: {"type":"VARCHAR(255)","allowNull":true,"field":"purchase_image"},
      imgUrl: {"type":"VARCHAR(255)","allowNull":true,"field":"img_url"},
      remarks: {"type":"TEXT","field":"remarks"},
      finalQuotePrice: {"type":"DECIMAL(15,2)","allowNull":true,"field":"final_quote_price"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
    });

    await queryInterface.createTable('purchase_request_approvals', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prId: {"type":"INTEGER","allowNull":false,"field":"pr_id"},
      approverId: {"type":"INTEGER","allowNull":false,"field":"approver_id"},
      approvalLevel: {"type":"INTEGER","allowNull":true,"field":"approval_level"},
      status: {"type":"TEXT","field":"status"},
      remark: {"type":"TEXT","allowNull":true,"field":"remark"},
      decidedAt: {"type":"DATETIME","allowNull":true,"field":"decided_at"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('purchase_order_approvals', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      poId: {"type":"INTEGER","allowNull":false,"field":"po_id"},
      approverId: {"type":"INTEGER","allowNull":false,"field":"approver_id"},
      status: {"type":"TEXT","field":"status"},
      remark: {"type":"TEXT","allowNull":true,"field":"remark"},
      decidedAt: {"type":"DATETIME","allowNull":true,"field":"decided_at"},
      rejectedAt: {"type":"DATETIME","allowNull":true,"field":"rejected_at"},
      rejectedBy: {"type":"INTEGER","allowNull":true,"field":"rejected_by"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('supplier_pr_quotes', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prId: {"type":"INTEGER","allowNull":false,"field":"pr_id"},
      prItemId: {"type":"INTEGER","allowNull":false,"field":"pr_item_id"},
      supplierId: {"type":"INTEGER","allowNull":false,"field":"supplier_id"},
      quotePrice: {"type":"DECIMAL(15,2)","allowNull":false,"field":"quote_price"},
      gst: {"type":"DECIMAL(15,2)","allowNull":false,"field":"gst"},
      totalAmount: {"type":"DECIMAL(15,2)","allowNull":false,"field":"total_amount"},
      validUntil: {"type":"DATETIME","allowNull":false,"field":"valid_until"},
      description: {"type":"TEXT","allowNull":true,"field":"description"},
      document: {"type":"VARCHAR(255)","allowNull":true,"field":"document"},
      status: {"type":"TEXT","field":"status"},
      createdAt: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updatedAt: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('quote_negotiation_history', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      quoteId: {"type":"INTEGER","allowNull":false,"field":"quote_id"},
      oldPrice: {"type":"DECIMAL(15,2)","allowNull":false,"field":"old_price"},
      newPrice: {"type":"DECIMAL(15,2)","allowNull":false,"field":"new_price"},
      updatedBy: {"type":"INTEGER","allowNull":false,"field":"updated_by"},
      updatedByRole: {"type":"VARCHAR(50)","allowNull":false,"field":"updated_by_role"},
      remarks: {"type":"TEXT","allowNull":true,"field":"remarks"},
      createdAt: {"type":"DATETIME","allowNull":false,"field":"created_at"},
    });

    await queryInterface.createTable('purchase_request_suppliers', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      prId: {"type":"INTEGER","allowNull":false,"field":"pr_id"},
      supplierId: {"type":"INTEGER","allowNull":false,"field":"supplier_id"},
      invitedAt: {"type":"DATETIME","field":"invited_at"},
    });

    await queryInterface.createTable('supplier_catalog', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      supplierId: {"type":"INTEGER","allowNull":false,"field":"supplier_id"},
      productName: {"type":"VARCHAR(300)","allowNull":false,"field":"product_name"},
      category: {"type":"VARCHAR(200)","allowNull":true,"field":"category"},
      description: {"type":"TEXT","allowNull":true,"field":"description"},
      sku: {"type":"VARCHAR(100)","allowNull":true,"field":"sku"},
      price: {"type":"DECIMAL(12,2)","allowNull":false,"field":"price"},
      mrpPrice: {"type":"DECIMAL(12,2)","allowNull":true,"field":"mrp_price"},
      offerPrice: {"type":"DECIMAL(12,2)","allowNull":true,"field":"offer_price"},
      offerType: {"type":"TEXT","allowNull":false,"field":"offer_type"},
      totalPrice: {"type":"DECIMAL(12,2)","allowNull":true,"field":"total_price"},
      unit: {"type":"VARCHAR(50)","allowNull":true,"field":"unit"},
      minOrderQty: {"type":"INTEGER","allowNull":true,"field":"min_order_qty"},
      images: {"type":"TEXT","allowNull":true,"field":"images"},
      isAvailable: {"type":"TINYINT(1)","allowNull":false,"field":"is_available"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('extracted_expenses', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      createdBy: {"type":"INTEGER","allowNull":false,"field":"created_by"},
      category: {"type":"VARCHAR(100)","allowNull":true,"field":"category"},
      merchant: {"type":"VARCHAR(255)","allowNull":true,"field":"merchant"},
      date: {"type":"VARCHAR(100)","allowNull":true,"field":"date"},
      totalAmount: {"type":"DECIMAL(12,2)","allowNull":true,"field":"total_amount"},
      batchId: {"type":"VARCHAR(100)","allowNull":true,"field":"batch_id"},
      totalClaim: {"type":"DECIMAL(12,2)","allowNull":true,"field":"total_claim"},
      advancePaid: {"type":"DECIMAL(12,2)","allowNull":true,"field":"advance_paid"},
      netAmount: {"type":"DECIMAL(12,2)","allowNull":true,"field":"net_amount"},
      tripPurpose: {"type":"VARCHAR(255)","allowNull":true,"field":"trip_purpose"},
      cityLocation: {"type":"VARCHAR(255)","allowNull":true,"field":"city_location"},
      startDate: {"type":"VARCHAR(100)","allowNull":true,"field":"start_date"},
      endDate: {"type":"VARCHAR(100)","allowNull":true,"field":"end_date"},
      extractedData: {"type":"JSON","allowNull":true,"field":"extracted_data"},
      renewal_data: {"type":"JSON","allowNull":true,"field":"renewal_data"},
      wifi_plan: {"type":"JSON","allowNull":true,"field":"wifi_plan"},
      imagePath: {"type":"VARCHAR(500)","allowNull":true,"field":"image_path"},
      status: {"type":"TEXT","field":"status"},
      approvedBy: {"type":"INTEGER","allowNull":true,"field":"approved_by"},
      approvalDate: {"type":"DATETIME","allowNull":true,"field":"approval_date"},
      approvalComments: {"type":"TEXT","allowNull":true,"field":"approval_comments"},
      managerApproval: {"type":"JSON","allowNull":true,"field":"manager_approval"},
      financeApproval: {"type":"JSON","allowNull":true,"field":"finance_approval"},
      ceoApproval: {"type":"JSON","allowNull":true,"field":"ceo_approval"},
      paymentCleared: {"type":"JSON","allowNull":true,"field":"payment_cleared"},
      billSent: {"type":"VARCHAR(20)","allowNull":false,"field":"bill_sent"},
      returnComments: {"type":"TEXT","allowNull":true,"field":"return_comments"},
      returnedBy: {"type":"INTEGER","allowNull":true,"field":"returned_by"},
      returnedAt: {"type":"DATETIME","allowNull":true,"field":"returned_at"},
      notes: {"type":"TEXT","allowNull":true,"field":"notes"},
      isDeleted: {"type":"TINYINT(1)","field":"is_deleted"},
      deletedBy: {"type":"INTEGER","allowNull":true,"field":"deleted_by"},
      deletedAt: {"type":"DATETIME","allowNull":true,"field":"deleted_at"},
      deletedReason: {"type":"TEXT","allowNull":true,"field":"deleted_reason"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.createTable('cart_items', {
      id: {"type":"INTEGER","field":"id","autoIncrement":true},
      userId: {"type":"INTEGER","allowNull":false,"field":"user_id"},
      productId: {"type":"INTEGER","allowNull":false,"field":"product_id"},
      quantity: {"type":"INTEGER","allowNull":false,"field":"quantity"},
      created_at: {"type":"DATETIME","allowNull":false,"field":"created_at"},
      updated_at: {"type":"DATETIME","allowNull":false,"field":"updated_at"},
    });

    await queryInterface.addColumn('suppliers', 'ownerName', {"type":"VARCHAR(500)","allowNull":false,"field":"owner_name"});

    await queryInterface.addColumn('suppliers', 'password', {"type":"VARCHAR(255)","allowNull":false,"field":"password"});

    await queryInterface.addColumn('suppliers', 'profileImage', {"type":"VARCHAR(500)","allowNull":true,"field":"profile_image"});

    await queryInterface.addColumn('suppliers', 'alternateContactPerson', {"type":"VARCHAR(100)","field":"alternate_contact_person"});

    await queryInterface.addColumn('suppliers', 'temporaryPhone', {"type":"VARCHAR(20)","allowNull":true,"field":"temporary_phone"});

    await queryInterface.addColumn('suppliers', 'approvedAt', {"type":"DATETIME","allowNull":true,"field":"approved_at"});

    await queryInterface.addColumn('suppliers', 'rejectedAt', {"type":"DATETIME","allowNull":true,"field":"rejected_at"});

    await queryInterface.addColumn('Invoice', 'poId', {"type":"INTEGER","allowNull":true,"field":"po_id"});

    await queryInterface.addColumn('Invoice', 'supplier_id', {"type":"INTEGER","allowNull":true,"field":"supplier_id"});

    await queryInterface.addColumn('Invoice', 'gstRate', {"type":"JSON","allowNull":true,"field":"gst_rate"});

    await queryInterface.addColumn('Invoice', 'invoiceDate', {"type":"DATETIME","allowNull":true,"field":"invoice_date"});

    await queryInterface.addColumn('Invoice', 'invoiceDescription', {"type":"VARCHAR(255)","allowNull":true,"field":"invoice_description"});

    await queryInterface.addColumn('assets', 'categoryId', {"type":"INTEGER","allowNull":false,"field":"category_id"});

    await queryInterface.addColumn('assets', 'mobile_number', {"type":"VARCHAR(200)","allowNull":true,"field":"mobile_number"});

    await queryInterface.addColumn('assets', 'sim_name', {"type":"VARCHAR(200)","allowNull":true,"field":"sim_name"});

    await queryInterface.addColumn('assets', 'billing_document', {"type":"VARCHAR(255)","allowNull":true,"field":"billing_document"});

    await queryInterface.addColumn('assets', 'warranty_document', {"type":"VARCHAR(255)","allowNull":true,"field":"warranty_document"});

    await queryInterface.addColumn('assets', 'department', {"type":"INTEGER","allowNull":false,"field":"department"});

    await queryInterface.addColumn('assets', 'location', {"type":"VARCHAR(200)","allowNull":false,"field":"location"});

    await queryInterface.addColumn('assets', 'purchased_by', {"type":"VARCHAR(200)","allowNull":true,"field":"purchased_by"});

    await queryInterface.addColumn('assets', 'category_id', {"type":"INTEGER","allowNull":true,"field":"category_id"});
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('assets', 'category_id');

    await queryInterface.removeColumn('assets', 'purchased_by');

    await queryInterface.removeColumn('assets', 'location');

    await queryInterface.removeColumn('assets', 'department');

    await queryInterface.removeColumn('assets', 'warranty_document');

    await queryInterface.removeColumn('assets', 'billing_document');

    await queryInterface.removeColumn('assets', 'sim_name');

    await queryInterface.removeColumn('assets', 'mobile_number');

    await queryInterface.removeColumn('assets', 'categoryId');

    await queryInterface.removeColumn('Invoice', 'invoiceDescription');

    await queryInterface.removeColumn('Invoice', 'invoiceDate');

    await queryInterface.removeColumn('Invoice', 'gstRate');

    await queryInterface.removeColumn('Invoice', 'supplier_id');

    await queryInterface.removeColumn('Invoice', 'poId');

    await queryInterface.removeColumn('suppliers', 'rejectedAt');

    await queryInterface.removeColumn('suppliers', 'approvedAt');

    await queryInterface.removeColumn('suppliers', 'temporaryPhone');

    await queryInterface.removeColumn('suppliers', 'alternateContactPerson');

    await queryInterface.removeColumn('suppliers', 'profileImage');

    await queryInterface.removeColumn('suppliers', 'password');

    await queryInterface.removeColumn('suppliers', 'ownerName');

    await queryInterface.dropTable('cart_items');

    await queryInterface.dropTable('extracted_expenses');

    await queryInterface.dropTable('supplier_catalog');

    await queryInterface.dropTable('purchase_request_suppliers');

    await queryInterface.dropTable('quote_negotiation_history');

    await queryInterface.dropTable('supplier_pr_quotes');

    await queryInterface.dropTable('purchase_order_approvals');

    await queryInterface.dropTable('purchase_request_approvals');

    await queryInterface.dropTable('purchase_request_items');

    await queryInterface.dropTable('server_plans');

    await queryInterface.dropTable('renewalPlans');

    await queryInterface.dropTable('poDesign');

    await queryInterface.dropTable('purchase_order_items');

    await queryInterface.dropTable('products');

    await queryInterface.dropTable('chat_messages');

    await queryInterface.dropTable('chat_rooms');

    await queryInterface.dropTable('new_users');

    await queryInterface.dropTable('ho_assets_details');

    await queryInterface.dropTable('supplierDepartment');

    await queryInterface.dropTable('supplierCategories');

    await queryInterface.dropTable('orders_by');

    await queryInterface.dropTable('purchase_requests');

    await queryInterface.dropTable('purchase_orders_extra');

    await queryInterface.dropTable('purchase_orders');
  }
};
