# Copyright (c) 2025, Zvomaita Technologies (Pvt) Ltd
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import flt, nowdate
from frappe import _

class FreightJob(Document):
    def validate(self):
        # Set base currency
        self.set_base_currency()
        
        # Validate at least one service is selected
        if not (self.freight_service or self.custom_clearing_service or self.trucking_service):
            frappe.throw(_("Please select at least one service type (Freight, Custom Clearing, or Trucking)"))
        
        # Auto-assign module based on direction and mode
        self.assign_module()
        
        # Validate consolidation
        self.validate_consolidation()
        
        # Calculate charges totals
        self.calculate_totals()
        
        # Validate customer and supplier
        self.validate_customer_and_supplier()
        
        # Update status
        if self.status == "Completed" and not self.completed_on:
            self.completed_on = nowdate()
    
    def assign_module(self):
        """Auto-assign module based on direction and shipment mode"""
        if not self.direction:
            return
        
        # Module assignment logic
        # Note: Module field in doctype is static, but we can use this for filtering in workspace
        module_map = {
            ("Export", "Sea"): "Export Sea Service",
            ("Export", "Air"): "Export Air Service",
            ("Import", "Sea"): "Import Sea Service",
            ("Import", "Air"): "Import Air Service",
            ("Domestic", None): "Domestic Service",
            ("Project", None): "Project Service"
        }
        
        # For Domestic and Project, mode can be any
        if self.direction in ["Domestic", "Project"]:
            module = module_map.get((self.direction, None))
        else:
            if self.shipment_mode:
                module = module_map.get((self.direction, self.shipment_mode))
            else:
                module = None
        
        # Store module info (can be used for filtering/reporting)
        # The actual module assignment in doctype JSON is static "FreightMas"
        # but workspace can filter by direction and mode
    
    def set_base_currency(self):
        """Ensure base_currency and conversion_rate are set"""
        if not self.base_currency and self.company:
            self.base_currency = frappe.db.get_value("Company", self.company, "default_currency")
        
        if not self.conversion_rate:
            try:
                from erpnext.setup.utils import get_exchange_rate
                if self.currency and self.base_currency and self.currency != self.base_currency:
                    self.conversion_rate = flt(get_exchange_rate(self.currency, self.base_currency)) or 1.0
                else:
                    self.conversion_rate = 1.0
            except Exception:
                self.conversion_rate = 1.0
    
    def calculate_totals(self):
        """Calculate total revenue, cost, and profit per service type"""
        total_revenue = 0
        total_cost = 0
        
        # Initialize service breakdown totals
        freight_revenue = 0
        freight_cost = 0
        custom_clearing_revenue = 0
        custom_clearing_cost = 0
        trucking_revenue = 0
        trucking_cost = 0
        
        for charge in self.get("job_charges", []):
            qty = flt(charge.qty) or 1
            sell_rate = flt(charge.sell_rate) or 0
            buy_rate = flt(charge.buy_rate) or 0
            
            charge.revenue_amount = qty * sell_rate
            charge.cost_amount = qty * buy_rate
            
            total_revenue += flt(charge.revenue_amount)
            total_cost += flt(charge.cost_amount)
            
            # Calculate per service type
            service_type = charge.service_type or ""
            if service_type == "Freight":
                freight_revenue += flt(charge.revenue_amount)
                freight_cost += flt(charge.cost_amount)
            elif service_type == "Custom Clearing":
                custom_clearing_revenue += flt(charge.revenue_amount)
                custom_clearing_cost += flt(charge.cost_amount)
            elif service_type == "Trucking":
                trucking_revenue += flt(charge.revenue_amount)
                trucking_cost += flt(charge.cost_amount)
        
        total_profit = total_revenue - total_cost
        freight_profit = freight_revenue - freight_cost
        custom_clearing_profit = custom_clearing_revenue - custom_clearing_cost
        trucking_profit = trucking_revenue - trucking_cost
        
        rate = flt(self.conversion_rate) or 1.0
        
        # Set total values
        self.total_estimated_revenue = total_revenue
        self.total_estimated_cost = total_cost
        self.total_estimated_profit = total_profit
        
        self.total_estimated_revenue_base = total_revenue * rate
        self.total_estimated_cost_base = total_cost * rate
        self.total_estimated_profit_base = total_profit * rate
        
        # Set service breakdown values
        self.freight_revenue = freight_revenue
        self.freight_cost = freight_cost
        self.freight_profit = freight_profit
        self.freight_revenue_base = freight_revenue * rate
        self.freight_cost_base = freight_cost * rate
        self.freight_profit_base = freight_profit * rate
        
        self.custom_clearing_revenue = custom_clearing_revenue
        self.custom_clearing_cost = custom_clearing_cost
        self.custom_clearing_profit = custom_clearing_profit
        self.custom_clearing_revenue_base = custom_clearing_revenue * rate
        self.custom_clearing_cost_base = custom_clearing_cost * rate
        self.custom_clearing_profit_base = custom_clearing_profit * rate
        
        self.trucking_revenue = trucking_revenue
        self.trucking_cost = trucking_cost
        self.trucking_profit = trucking_profit
        self.trucking_revenue_base = trucking_revenue * rate
        self.trucking_cost_base = trucking_cost * rate
        self.trucking_profit_base = trucking_profit * rate
    
    def validate_consolidation(self):
        """Validate consolidation fields"""
        if self.shipment_type == "LCL":
            # If this is a consolidation job, cannot link to another consolidation
            if self.is_consolidation and self.consolidation_job:
                frappe.throw(_("A consolidation master job cannot belong to another consolidation job"))
            
            # If linked to consolidation job, validate it exists and is a consolidation master
            if self.consolidation_job:
                consolidation_job = frappe.get_doc("Freight Job", self.consolidation_job)
                if not consolidation_job.is_consolidation:
                    frappe.throw(_("Selected Consolidation Job must be marked as 'Is Consolidation Job'"))
                if consolidation_job.shipment_type != "LCL":
                    frappe.throw(_("Consolidation Job must be of type LCL"))
    
    def validate_customer_and_supplier(self):
        """Validate that customer and supplier are filled if rates are set"""
        for charge in self.get("job_charges", []):
            if flt(charge.sell_rate) > 0 and not charge.customer:
                frappe.throw(_("Row {0}: Customer is required when Sell Rate is set").format(charge.idx))
            
            if flt(charge.buy_rate) > 0 and not charge.supplier:
                frappe.throw(_("Row {0}: Supplier is required when Buy Rate is set").format(charge.idx))


@frappe.whitelist()
def create_sales_invoice_with_rows(docname, row_names):
    """Create Sales Invoice from selected charge rows"""
    import json
    
    if isinstance(row_names, str):
        row_names = json.loads(row_names) or []
    
    job = frappe.get_doc("Freight Job", docname)
    
    selected_rows = [row for row in job.get("job_charges", []) if row.name in row_names]
    if not selected_rows:
        frappe.throw(_("No valid charge rows were selected."))
    
    # All rows must belong to same customer
    customers = {r.customer for r in selected_rows if r.customer}
    if len(customers) != 1:
        frappe.throw(_("Please select rows for a single Customer."))
    
    customer = list(customers)[0]
    si = frappe.new_doc("Sales Invoice")
    si.customer = customer
    si.company = job.company
    si.set_posting_time = 1
    si.posting_date = nowdate()
    
    if job.currency:
        si.currency = job.currency
    if job.conversion_rate:
        si.conversion_rate = job.conversion_rate
    
    # Set custom fields if available
    try:
        if si.meta.get_field("freight_job_reference"):
            si.freight_job_reference = job.name
    except Exception:
        pass
    
    try:
        if si.meta.get_field("direction"):
            si.direction = job.direction
    except Exception:
        pass
    
    # Add items
    for row in selected_rows:
        si.append("items", {
            "item_code": row.charge,
            "description": row.description or row.charge,
            "qty": row.qty or 1,
            "rate": row.sell_rate
        })
    
    # Set remarks
    cargo_desc = job.get("cargo_description") or "N/A"
    charge_list = ", ".join([row.charge for row in selected_rows if row.charge])
    si.remarks = f"Freight Job {job.name} (Cargo: {cargo_desc}): {charge_list}"
    
    si.insert()
    
    # Update charge rows
    for row in job.job_charges:
        if row.name in row_names:
            row.is_invoiced = 1
            row.sales_invoice_reference = si.name
    
    job.save()
    
    return si.name


@frappe.whitelist()
def create_purchase_invoice_with_rows(docname, row_names):
    """Create Purchase Invoice from selected charge rows"""
    import json
    
    if isinstance(row_names, str):
        row_names = json.loads(row_names) or []
    
    job = frappe.get_doc("Freight Job", docname)
    
    selected_rows = [row for row in job.get("job_charges", []) if row.name in row_names]
    if not selected_rows:
        frappe.throw(_("No valid charge rows were selected."))
    
    # All rows must belong to same supplier
    suppliers = {r.supplier for r in selected_rows if r.supplier}
    if len(suppliers) != 1:
        frappe.throw(_("Please select rows for a single Supplier."))
    
    supplier = list(suppliers)[0]
    pi = frappe.new_doc("Purchase Invoice")
    pi.supplier = supplier
    pi.company = job.company
    pi.set_posting_time = 1
    pi.posting_date = nowdate()
    
    if job.currency:
        pi.currency = job.currency
    if job.conversion_rate:
        pi.conversion_rate = job.conversion_rate
    
    # Set custom fields if available
    try:
        if pi.meta.get_field("freight_job_reference"):
            pi.freight_job_reference = job.name
    except Exception:
        pass
    
    try:
        if pi.meta.get_field("direction"):
            pi.direction = job.direction
    except Exception:
        pass
    
    # Add items
    for row in selected_rows:
        pi.append("items", {
            "item_code": row.charge,
            "description": row.description or row.charge,
            "qty": row.qty or 1,
            "rate": row.buy_rate
        })
    
    # Set remarks
    cargo_desc = job.get("cargo_description") or "N/A"
    charge_list = ", ".join([row.charge for row in selected_rows if row.charge])
    pi.remarks = f"Freight Job {job.name} (Cargo: {cargo_desc}): {charge_list}"
    
    pi.insert()
    
    # Update charge rows
    for row in job.job_charges:
        if row.name in row_names:
            row.is_purchased = 1
            row.purchase_invoice_reference = pi.name
    
    job.save()
    
    return pi.name

