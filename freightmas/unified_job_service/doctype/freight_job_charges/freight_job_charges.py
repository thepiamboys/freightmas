# Copyright (c) 2025, Zvomaita Technologies (Pvt) Ltd
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import flt

class FreightJobCharges(Document):
    def validate(self):
        # Calculate amounts
        qty = flt(self.qty) or 1
        sell_rate = flt(self.sell_rate) or 0
        buy_rate = flt(self.buy_rate) or 0
        
        self.revenue_amount = qty * sell_rate
        self.cost_amount = qty * buy_rate
        
        # Prevent editing if invoiced
        if self.is_invoiced or self.sales_invoice_reference:
            if self.has_value_changed("charge") or self.has_value_changed("qty") or self.has_value_changed("sell_rate") or self.has_value_changed("customer"):
                frappe.throw(f"Cannot modify charge '{self.charge}' because it has been invoiced. Sales Invoice: {self.sales_invoice_reference or 'N/A'}")
        
        if self.is_purchased or self.purchase_invoice_reference:
            if self.has_value_changed("charge") or self.has_value_changed("qty") or self.has_value_changed("buy_rate") or self.has_value_changed("supplier"):
                frappe.throw(f"Cannot modify charge '{self.charge}' because it has been purchased. Purchase Invoice: {self.purchase_invoice_reference or 'N/A'}")

