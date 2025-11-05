frappe.ui.form.on('Freight Opportunity', {
    refresh: function(frm) {
        if (frm.doc.status !== "Won" && frm.doc.status !== "Lost") {
            frm.add_custom_button(__('Create Quotation'), function() {
                frappe.new_doc('Quotation', {
                    opportunity_reference: frm.doc.name,
                    party_name: frm.doc.customer || frm.doc.lead_reference,
                    company: frm.doc.company,
                    is_freight_quote: 1,
                    job_type: frm.doc.job_type,
                    valid_till: frappe.datetime.add_days(frappe.datetime.get_today(), frm.doc.validity_period || 30)
                });
            });
        }
        
        if (frm.doc.status === "Won") {
            frm.add_custom_button(__('Create Job'), function() {
                let job_type_map = {
                    'Clearing': 'Clearing Job',
                    'Forwarding': 'Forwarding Job',
                    'Road Freight': 'Road Freight Job',
                    'Trucking': 'Trip'
                };
                
                let job_type = job_type_map[frm.doc.service_type] || 'Forwarding Job';
                frappe.new_doc(job_type, {
                    company: frm.doc.company,
                    customer: frm.doc.customer,
                    direction: frm.doc.direction,
                    opportunity_reference: frm.doc.name
                });
            });
        }
        
        frm.add_custom_button(__('Create Follow Up'), function() {
            frappe.new_doc('Sales Follow Up', {
                opportunity_reference: frm.doc.name,
                company: frm.doc.company,
                customer: frm.doc.customer,
                contact_person: frm.doc.contact_person
            });
        });
    },
    
    estimated_revenue: function(frm) {
        calculate_profit(frm);
    },
    
    estimated_cost: function(frm) {
        calculate_profit(frm);
    }
});

function calculate_profit(frm) {
    let revenue = flt(frm.doc.estimated_revenue) || 0;
    let cost = flt(frm.doc.estimated_cost) || 0;
    let profit = revenue - cost;
    let margin = revenue > 0 ? (profit / revenue * 100) : 0;
    
    frm.set_value('estimated_profit', profit);
    frm.set_value('profit_margin', margin);
}

