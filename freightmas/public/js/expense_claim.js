// Expense Claim Custom Script for Advance Cash Settlement and Billing

frappe.ui.form.on('Expense Claim', {
    refresh: function(frm) {
        // Show button to create Sales Invoice if billable
        if (frm.doc.is_billable_to_customer && 
            frm.doc.customer_to_bill && 
            !frm.doc.sales_invoice_reference &&
            frm.doc.docstatus === 1) {
            
            frm.add_custom_button(__('Create Sales Invoice'), function() {
                frappe.confirm(
                    __('Create Sales Invoice for {0}?', [frm.doc.customer_to_bill]),
                    function() {
                        frappe.call({
                            method: "freightmas.utils.expense_claim_billing.create_sales_invoice_from_expense_claim",
                            args: {
                                expense_claim_name: frm.doc.name
                            },
                            callback: function(r) {
                                if (r.message) {
                                    frappe.msgprint({
                                        title: __('Sales Invoice Created'),
                                        message: __('Sales Invoice {0} has been created successfully', [r.message]),
                                        indicator: 'green'
                                    });
                                    frm.reload_doc();
                                    
                                    // Open Sales Invoice
                                    frappe.set_route("Form", "Sales Invoice", r.message);
                                }
                            }
                        });
                    }
                );
            });
        }
        
        // Show link to Sales Invoice if exists
        if (frm.doc.sales_invoice_reference) {
            frm.add_custom_button(__('View Sales Invoice'), function() {
                frappe.set_route("Form", "Sales Invoice", frm.doc.sales_invoice_reference);
            });
        }
        
        // Auto-fetch customer from job reference if available
        if (!frm.doc.customer_to_bill && !frm.doc.is_billable_to_customer) {
            if (frm.doc.clearing_job_reference) {
                frappe.db.get_value("Clearing Job", frm.doc.clearing_job_reference, "customer", function(r) {
                    if (r && r.customer) {
                        frm.set_value("customer_to_bill", r.customer);
                    }
                });
            } else if (frm.doc.forwarding_job_reference) {
                frappe.db.get_value("Forwarding Job", frm.doc.forwarding_job_reference, "customer", function(r) {
                    if (r && r.customer) {
                        frm.set_value("customer_to_bill", r.customer);
                    }
                });
            } else if (frm.doc.road_freight_job_reference) {
                frappe.db.get_value("Road Freight Job", frm.doc.road_freight_job_reference, "customer", function(r) {
                    if (r && r.customer) {
                        frm.set_value("customer_to_bill", r.customer);
                    }
                });
            }
        }
    },
    
    is_billable_to_customer: function(frm) {
        if (frm.doc.is_billable_to_customer) {
            // Auto-fetch customer from job if not set
            if (!frm.doc.customer_to_bill) {
                if (frm.doc.clearing_job_reference) {
                    frappe.db.get_value("Clearing Job", frm.doc.clearing_job_reference, "customer", function(r) {
                        if (r && r.customer) {
                            frm.set_value("customer_to_bill", r.customer);
                        }
                    });
                } else if (frm.doc.forwarding_job_reference) {
                    frappe.db.get_value("Forwarding Job", frm.doc.forwarding_job_reference, "customer", function(r) {
                        if (r && r.customer) {
                            frm.set_value("customer_to_bill", r.customer);
                        }
                    });
                } else if (frm.doc.road_freight_job_reference) {
                    frappe.db.get_value("Road Freight Job", frm.doc.road_freight_job_reference, "customer", function(r) {
                        if (r && r.customer) {
                            frm.set_value("customer_to_bill", r.customer);
                        }
                    });
                }
            }
        } else {
            // Clear customer if not billable
            frm.set_value("customer_to_bill", "");
        }
    },
    
    after_submit: function(frm) {
        // Auto-update settlement status after submission
        if (!frm.doc.settlement_status || frm.doc.settlement_status === "Pending") {
            if (frm.doc.is_billable_to_customer) {
                frm.set_value("settlement_status", "Pending");
            } else {
                frm.set_value("settlement_status", "Settled");
            }
            frm.save();
        }
    }
});

