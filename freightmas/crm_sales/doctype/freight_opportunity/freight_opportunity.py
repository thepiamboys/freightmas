# Copyright (c) 2025, Zvomaita Technologies (Pvt) Ltd
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import nowdate, flt

class FreightOpportunity(Document):
    def validate(self):
        if not self.date_created:
            self.date_created = nowdate()
        
        # Calculate estimated profit and margin
        self.calculate_profit()
    
    def calculate_profit(self):
        """Calculate estimated profit and profit margin"""
        revenue = flt(self.estimated_revenue) or 0
        cost = flt(self.estimated_cost) or 0
        self.estimated_profit = revenue - cost
        
        if revenue > 0:
            self.profit_margin = (self.estimated_profit / revenue) * 100
        else:
            self.profit_margin = 0
    
    def on_update(self):
        """Update status based on related quotations"""
        if self.status == "Won":
            # Can create job from won opportunity
            pass

