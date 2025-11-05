// Freight Job - Unified Job Document for Multi-Service, Multi-Mode

frappe.ui.form.on('Freight Job', {
    refresh: function(frm) {
        // Add button to create Sales Invoice
        if (frm.doc.status !== "Cancelled") {
            frm.add_custom_button(__('Create Sales Invoice'), function() {
                create_invoice_from_charges(frm, 'sales');
            });
            
            frm.add_custom_button(__('Create Purchase Invoice'), function() {
                create_invoice_from_charges(frm, 'purchase');
            });
        }
        
        // Add button to view consolidated shipments if this is a consolidation master
        if (frm.doc.is_consolidation && frm.doc.shipment_type === "LCL") {
            frm.add_custom_button(__('View Consolidated Shipments'), function() {
                frappe.set_route("List", "Freight Job", {
                    consolidation_job: frm.doc.name
                });
            });
        }
        
        // Show link to consolidation master if this is a consolidated shipment
        if (frm.doc.consolidation_job && !frm.doc.is_consolidation) {
            frm.add_custom_button(__('View Consolidation Master'), function() {
                frappe.set_route("Form", "Freight Job", frm.doc.consolidation_job);
            });
        }
        
        // Auto-update module based on direction and mode
        update_module_info(frm);
        
        // Add filter buttons for service type in charges table
        if (frm.doc.job_charges && frm.doc.job_charges.length > 0) {
            add_service_type_filters(frm);
        }
    },
    
    direction: function(frm) {
        update_module_info(frm);
    },
    
    shipment_mode: function(frm) {
        update_module_info(frm);
        update_shipment_type_options(frm);
    },
    
    shipment_type: function(frm) {
        // Show/hide consolidation fields based on shipment type
        if (frm.doc.shipment_type === "LCL") {
            frm.refresh_field("is_consolidation");
            frm.refresh_field("consolidation_job");
            frm.refresh_field("consolidation_master_bl");
            frm.refresh_field("consolidation_notes");
        }
    },
    
    is_consolidation: function(frm) {
        // If this is a consolidation job, clear consolidation_job field
        if (frm.doc.is_consolidation) {
            frm.set_value("consolidation_job", "");
        }
    },
    
    consolidation_job: function(frm) {
        // If consolidation job is selected, this cannot be a consolidation master
        if (frm.doc.consolidation_job) {
            frm.set_value("is_consolidation", 0);
            // Fetch master BL number from consolidation job
            if (frm.doc.consolidation_job) {
                frappe.db.get_value("Freight Job", frm.doc.consolidation_job, "consolidation_master_bl", function(r) {
                    if (r && r.consolidation_master_bl) {
                        // Show info but don't auto-fill
                    }
                });
            }
        }
    },
    
    freight_service: function(frm) {
        validate_service_selection(frm);
    },
    
    custom_clearing_service: function(frm) {
        validate_service_selection(frm);
        // Show/hide custom clearing fields
        frm.refresh();
    },
    
    trucking_service: function(frm) {
        validate_service_selection(frm);
    }
});

function update_module_info(frm) {
    // Update module display based on direction and mode
    let direction = frm.doc.direction;
    let mode = frm.doc.shipment_mode;
    
    if (direction && mode) {
        let module_name = "";
        if (direction === "Export" && mode === "Sea") {
            module_name = "Export Sea Service";
        } else if (direction === "Export" && mode === "Air") {
            module_name = "Export Air Service";
        } else if (direction === "Import" && mode === "Sea") {
            module_name = "Import Sea Service";
        } else if (direction === "Import" && mode === "Air") {
            module_name = "Import Air Service";
        } else if (direction === "Domestic") {
            module_name = "Domestic Service";
        } else if (direction === "Project") {
            module_name = "Project Service";
        }
        
        // This is just for display - actual module assignment is done in Python
    }
}

function validate_service_selection(frm) {
    let has_service = frm.doc.freight_service || 
                     frm.doc.custom_clearing_service || 
                     frm.doc.trucking_service;
    
    if (!has_service) {
        frappe.msgprint(__("Please select at least one service type"));
    }
}

function add_service_type_filters(frm) {
    // Add quick filter buttons for service type
    if (frm.get_field('job_charges').df.in_list_view) {
        // Add filter buttons in the charges section
        // This will be handled by the table's built-in filter if needed
    }
}

function update_shipment_type_options(frm) {
    // Update shipment type options based on shipment mode
    let mode = frm.doc.shipment_mode;
    let options = "";
    
    if (mode === "Sea") {
        options = "FCL\nLCL\nBulk\nBreakbulk\nGeneral Cargo";
    } else if (mode === "Air") {
        options = "Express\nAir Freight\nGeneral Cargo";
    } else if (mode === "Road") {
        options = "Road Freight\nGeneral Cargo\nBulk\nLoose";
    } else if (mode === "Rail") {
        options = "Rail Freight\nGeneral Cargo\nBulk";
    } else {
        options = "FCL\nLCL\nBulk\nBreakbulk\nGeneral Cargo\nExpress\nAir Freight\nRoad Freight\nRail Freight";
    }
    
    if (options) {
        frm.set_df_property("shipment_type", "options", options);
        // Clear shipment_type if current value is not in new options
        if (frm.doc.shipment_type) {
            let valid_options = options.split("\n");
            if (valid_options.indexOf(frm.doc.shipment_type) === -1) {
                frm.set_value("shipment_type", "");
            }
        }
    }
}

function create_invoice_from_charges(frm, invoice_type) {
    let charge_type = invoice_type === 'sales' ? 'revenue' : 'cost';
    let available_rows = [];
    
    if (invoice_type === 'sales') {
        available_rows = frm.doc.job_charges.filter(row => 
            row.sell_rate && row.customer && !row.is_invoiced && !row.sales_invoice_reference
        );
    } else {
        available_rows = frm.doc.job_charges.filter(row => 
            row.buy_rate && row.supplier && !row.is_purchased && !row.purchase_invoice_reference
        );
    }
    
    if (available_rows.length === 0) {
        frappe.msgprint(__("No available charges to invoice"));
        return;
    }
    
    let fields = [
        {
            fieldtype: 'HTML',
            options: `<div class="alert alert-info">
                <p>Select charges to create ${invoice_type === 'sales' ? 'Sales' : 'Purchase'} Invoice:</p>
            </div>`
        },
        {
            fieldtype: 'Table',
            fieldname: 'charges',
            label: 'Charges',
            fields: [
                {
                    fieldtype: 'Check',
                    fieldname: 'select',
                    label: 'Select'
                },
                {
                    fieldtype: 'Data',
                    fieldname: 'charge',
                    label: 'Charge',
                    read_only: 1
                },
                {
                    fieldtype: 'Data',
                    fieldname: 'description',
                    label: 'Description',
                    read_only: 1
                },
                {
                    fieldtype: 'Currency',
                    fieldname: invoice_type === 'sales' ? 'sell_rate' : 'buy_rate',
                    label: invoice_type === 'sales' ? 'Sell Rate' : 'Buy Rate',
                    read_only: 1
                },
                {
                    fieldtype: 'Link',
                    fieldname: invoice_type === 'sales' ? 'customer' : 'supplier',
                    label: invoice_type === 'sales' ? 'Customer' : 'Supplier',
                    read_only: 1
                }
            ],
            data: available_rows.map(row => ({
                select: 0,
                charge: row.charge,
                description: row.description,
                [invoice_type === 'sales' ? 'sell_rate' : 'buy_rate']: invoice_type === 'sales' ? row.sell_rate : row.buy_rate,
                [invoice_type === 'sales' ? 'customer' : 'supplier']: invoice_type === 'sales' ? row.customer : row.supplier,
                row_name: row.name
            }))
        }
    ];
    
    let d = new frappe.ui.Dialog({
        title: __('Select Charges for {0} Invoice', [invoice_type === 'sales' ? 'Sales' : 'Purchase']),
        fields: fields,
        primary_action_label: __('Create Invoice'),
        primary_action: function() {
            let selected = d.fields_dict.charges.datamanager.getCheckedRows();
            if (selected.length === 0) {
                frappe.msgprint(__("Please select at least one charge"));
                return;
            }
            
            let row_names = selected.map(row => row.row_name);
            
            let method = invoice_type === 'sales' 
                ? "freightmas.unified_job_service.doctype.freight_job.freight_job.create_sales_invoice_with_rows"
                : "freightmas.unified_job_service.doctype.freight_job.freight_job.create_purchase_invoice_with_rows";
            
            frappe.call({
                method: method,
                args: {
                    docname: frm.doc.name,
                    row_names: row_names
                },
                callback: function(r) {
                    if (r.message) {
                        frappe.msgprint({
                            title: __('Invoice Created'),
                            message: __('{0} Invoice {1} has been created successfully', 
                                [invoice_type === 'sales' ? 'Sales' : 'Purchase', r.message]),
                            indicator: 'green'
                        });
                        frm.reload_doc();
                        frappe.set_route("Form", invoice_type === 'sales' ? "Sales Invoice" : "Purchase Invoice", r.message);
                    }
                }
            });
            
            d.hide();
        }
    });
    
    d.show();
}

// Calculate charge amounts
frappe.ui.form.on('Freight Job Charges', {
    qty: function(frm, cdt, cdn) {
        calculate_charge_amounts(frm, cdt, cdn);
    },
    sell_rate: function(frm, cdt, cdn) {
        calculate_charge_amounts(frm, cdt, cdn);
    },
    buy_rate: function(frm, cdt, cdn) {
        calculate_charge_amounts(frm, cdt, cdn);
    },
    service_type: function(frm, cdt, cdn) {
        // Recalculate totals when service type changes
        calculate_totals(frm);
    },
    job_charges_remove: function(frm) {
        calculate_totals(frm);
    }
});

function calculate_charge_amounts(frm, cdt, cdn) {
    let row = locals[cdt][cdn];
    let qty = flt(row.qty) || 1;
    let sell_rate = flt(row.sell_rate) || 0;
    let buy_rate = flt(row.buy_rate) || 0;
    
    row.revenue_amount = qty * sell_rate;
    row.cost_amount = qty * buy_rate;
    
    refresh_field('revenue_amount', cdn, 'job_charges');
    refresh_field('cost_amount', cdn, 'job_charges');
    
    calculate_totals(frm);
}

function calculate_totals(frm) {
    let total_revenue = 0;
    let total_cost = 0;
    
    // Initialize service breakdown totals
    let freight_revenue = 0;
    let freight_cost = 0;
    let custom_clearing_revenue = 0;
    let custom_clearing_cost = 0;
    let trucking_revenue = 0;
    let trucking_cost = 0;
    
    $.each(frm.doc.job_charges || [], function(i, row) {
        let revenue = flt(row.revenue_amount);
        let cost = flt(row.cost_amount);
        
        total_revenue += revenue;
        total_cost += cost;
        
        // Calculate per service type
        let service_type = row.service_type || "";
        if (service_type === "Freight") {
            freight_revenue += revenue;
            freight_cost += cost;
        } else if (service_type === "Custom Clearing") {
            custom_clearing_revenue += revenue;
            custom_clearing_cost += cost;
        } else if (service_type === "Trucking") {
            trucking_revenue += revenue;
            trucking_cost += cost;
        }
    });
    
    let total_profit = total_revenue - total_cost;
    let freight_profit = freight_revenue - freight_cost;
    let custom_clearing_profit = custom_clearing_revenue - custom_clearing_cost;
    let trucking_profit = trucking_revenue - trucking_cost;
    
    let rate = flt(frm.doc.conversion_rate) || 1.0;
    
    // Set total values
    frm.set_value('total_estimated_revenue', total_revenue);
    frm.set_value('total_estimated_cost', total_cost);
    frm.set_value('total_estimated_profit', total_profit);
    
    frm.set_value('total_estimated_revenue_base', total_revenue * rate);
    frm.set_value('total_estimated_cost_base', total_cost * rate);
    frm.set_value('total_estimated_profit_base', total_profit * rate);
    
    // Set service breakdown values
    frm.set_value('freight_revenue', freight_revenue);
    frm.set_value('freight_cost', freight_cost);
    frm.set_value('freight_profit', freight_profit);
    frm.set_value('freight_revenue_base', freight_revenue * rate);
    frm.set_value('freight_cost_base', freight_cost * rate);
    frm.set_value('freight_profit_base', freight_profit * rate);
    
    frm.set_value('custom_clearing_revenue', custom_clearing_revenue);
    frm.set_value('custom_clearing_cost', custom_clearing_cost);
    frm.set_value('custom_clearing_profit', custom_clearing_profit);
    frm.set_value('custom_clearing_revenue_base', custom_clearing_revenue * rate);
    frm.set_value('custom_clearing_cost_base', custom_clearing_cost * rate);
    frm.set_value('custom_clearing_profit_base', custom_clearing_profit * rate);
    
    frm.set_value('trucking_revenue', trucking_revenue);
    frm.set_value('trucking_cost', trucking_cost);
    frm.set_value('trucking_profit', trucking_profit);
    frm.set_value('trucking_revenue_base', trucking_revenue * rate);
    frm.set_value('trucking_cost_base', trucking_cost * rate);
    frm.set_value('trucking_profit_base', trucking_profit * rate);
    
    frm.refresh_fields();
}

