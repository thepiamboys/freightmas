frappe.ui.form.on('Freight Lead', {
    refresh: function(frm) {
        if (frm.doc.status === "Converted" && !frm.doc.customer_reference) {
            frm.add_custom_button(__('Convert to Customer'), function() {
                frappe.call({
                    method: "freightmas.crm_sales.doctype.freight_lead.freight_lead.convert_to_customer",
                    args: {
                        lead_name: frm.doc.name
                    },
                    callback: function(r) {
                        if (r.message) {
                            frappe.msgprint(__('Lead converted to Customer: {0}', [r.message]));
                            frm.reload_doc();
                        }
                    }
                });
            });
        }
        
        if (frm.doc.status !== "Converted") {
            frm.add_custom_button(__('Create Opportunity'), function() {
                frappe.new_doc('Freight Opportunity', {
                    lead_reference: frm.doc.name,
                    company: frm.doc.company,
                    opportunity_name: frm.doc.lead_name,
                    contact_person: frm.doc.contact_person,
                    email: frm.doc.email,
                    mobile_no: frm.doc.mobile_no
                });
            });
        }
    }
});

